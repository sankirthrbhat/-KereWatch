import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { MongoClient, ObjectId } from 'mongodb'
import { MongoMemoryServer } from 'mongodb-memory-server-core'
import sharp from 'sharp'
import request from 'supertest'
import { createApp } from '../server/app.js'
import { seedDemo } from '../server/seed.js'

// Always use a disposable mongod, even if a deployment URI is in the environment.
let mongo, client, db, app
let citizen, neighbour, officer, secondOfficer, admin
const password = 'LakeDemo!2026'
const observation = {
  lake: 'Ulsoor Lake',
  category: 'Waste dumping',
  title: 'Plastic bottles blocking the drain',
  landmark: 'Beside the north walking track',
  description: 'Several bottles and bags are blocking the grate at the inlet.'
}

function write(agent, method, path, data) {
  return agent[method]('/api/' + path).set('X-KereWatch', '1').send(data)
}

async function signIn(account) {
  const agent = request.agent(app)
  const email = account + '@kere.test'
  const { body } = await write(agent, 'post', 'login', { email, password }).expect(200)
  return { agent, user: body.user }
}

async function submit(extra = {}) {
  const result = await write(citizen.agent, 'post', 'reports', { ...observation, ...extra }).expect(201)
  return result.body.report
}

function assign(id, assignee = officer) {
  return write(admin.agent, 'patch', 'reports/' + id + '/assign', { officerId: assignee.user.id })
}

function update(actor, id, status, note) {
  return write(actor.agent, 'patch', 'reports/' + id + '/status', { status, note })
}

function support(actor, id, supported) {
  return write(actor.agent, 'put', 'reports/' + id + '/support', { supported })
}

before(async () => {
  mongo = await MongoMemoryServer.create({ binary: { version: '8.0.19' } })
  client = await MongoClient.connect(mongo.getUri())
  db = client.db('kerewatch_test')
  app = await createApp(db, { demo: true, production: false })
  await seedDemo(db)
  citizen = await signIn('citizen')
  officer = await signIn('officer')
  secondOfficer = await signIn('neha')
  admin = await signIn('admin')
  neighbour = { agent: request.agent(app) }
  const newUser = { name: 'Ravi Kumar', email: 'ravi@example.com', password }
  await write(neighbour.agent, 'post', 'register', newUser).expect(201)
})

after(async () => {
  await client?.close()
  await mongo?.stop()
})

test('Health and session endpoints work before sign-in', async () => {
  await request(app).get('/api/health').expect(200, { ok: true })
  await request(app).get('/api/session').expect(200, { user: null, demo: true })
})

test('Seeding twice preserves one set of sample cases with all four states', async () => {
  const read = async () => (await request(app).get('/api/reports').expect(200)).body.reports
  const original = await read()
  await seedDemo(db)
  const again = await read()
  assert.deepEqual(again.map(r => r.id), original.map(r => r.id))
  assert.deepEqual(new Set(again.map(r => r.status)), new Set(['open', 'assigned', 'in_progress', 'resolved']))
  assert.ok(again.every((r, i) => i === 0 || r.createdAt <= again[i - 1].createdAt))
})

test('Registration rejects role injection, weak passwords and duplicate addresses', async () => {
  const user = { name: 'Deepa Rao', email: 'deepa@example.com', password }
  const register = data => write(request(app), 'post', 'register', data)
  await register({ ...user, role: 'admin' }).expect(400)
  await register({ ...user, password: 'too-short' }).expect(400)
  const { body } = await register(user).expect(201)
  assert.equal(body.user.role, 'citizen')
  assert.deepEqual(Object.keys(body.user).sort(), ['email', 'id', 'name', 'role'])
  await register({ ...user, email: user.email.toUpperCase() }).expect(409)
})

test('Failed login gives no session and logout revokes the original cookie', async () => {
  const agent = request.agent(app)
  const email = 'citizen@kere.test'
  await write(agent, 'post', 'login', { email, password: 'Incorrect-password' }).expect(401)
  assert.equal((await agent.get('/api/session')).body.user, null)
  const login = await write(agent, 'post', 'login', { email, password }).expect(200)
  const cookie = login.headers['set-cookie'][0]
  assert.match(cookie, /HttpOnly/i)
  assert.match(cookie, /SameSite=(Strict|Lax)/i)
  assert.deepEqual((await agent.get('/api/session')).body.user, citizen.user)
  await write(agent, 'post', 'logout', {}).expect(200, { ok: true })
  const replay = await request(app).get('/api/session').set('Cookie', cookie.split(';')[0])
  assert.equal(replay.body.user, null)
})

test('Production cookies are sent with the Secure attribute', async () => {
  const live = await createApp(client.db('prod_cookie_test'), { production: true })
  const result = await write(request(live), 'post', 'register', {
    name: 'Cookie Tester', email: 'tester@example.com', password
  }).expect(201)
  assert.match(result.headers['set-cookie'][0], /; Secure/i)
})

test('Production rejects both demo mode and a database with sample accounts', async () => {
  const empty = client.db('prod_guard_test')
  await assert.rejects(createApp(empty, { production: true, demo: true }), /demo/i)
  await assert.rejects(createApp(db, { production: true, demo: false }), /demo/i)
  const local = await createApp(db, { demo: false })
  await write(request(local), 'post', 'login', { email: 'officer@kere.test', password }).expect(401)
})

test('Stored passwords and session tokens are hashed and expired sessions are refused', async () => {
  const isolated = client.db('expiry_test')
  const agent = request.agent(await createApp(isolated))
  const { headers } = await write(agent, 'post', 'register', {
    name: 'Meera R', email: 'meera@example.com', password
  }).expect(201)
  const account = await isolated.collection('users').findOne()
  assert.ok(account.passwordHash && !JSON.stringify(account).includes(password))
  const token = headers['set-cookie'][0].split(';')[0].split('=')[1]
  const sessions = isolated.collection('sessions')
  assert.ok(token && !JSON.stringify(await sessions.findOne()).includes(token))
  assert.ok((await agent.get('/api/session')).body.user)
  await sessions.updateOne({}, { $set: { expiresAt: new Date(0) } })
  assert.equal((await agent.get('/api/session')).body.user, null)
})

test('Repeated invalid sign-ins trigger a temporary rate limit', async () => {
  const isolated = await createApp(client.db('rate_test'))
  const invalid = () => write(request(isolated), 'post', 'login', {})
  for (let i = 0; i < 12; i++) await invalid().expect(400)
  const blocked = await invalid().expect(429)
  assert.ok(Number(blocked.headers['retry-after']) > 0)
})

test('Writes require the app header, authentication and the correct role', async () => {
  await citizen.agent.post('/api/reports').send(observation).expect(403)
  await citizen.agent.post('/api/reports').set('X-KereWatch', '1').type('form').send(observation).expect(400)
  await write(request(app), 'post', 'reports', observation).expect(401)
  await write(officer.agent, 'post', 'reports', observation).expect(403)
  await write(admin.agent, 'post', 'reports', observation).expect(403)
  await request(app).get('/api/officers').expect(401)
  await citizen.agent.get('/api/officers').expect(403)
  await officer.agent.get('/api/officers').expect(403)
  const { body } = await admin.agent.get('/api/officers').expect(200)
  assert.ok(body.officers.some(o => o.id === officer.user.id))
  assert.ok(body.officers.every(o => o.name && o.id && !o.email))
})

test('Report validation rejects unsupported choices, malformed input and forged fields', async () => {
  for (const invalid of [
    { lake: 'Not in the directory' }, { category: 'Traffic' }, { title: ' ' },
    { description: 'x'.repeat(1201) }, { landmark: { x: 1 } }, { status: 'resolved' }
  ]) {
    const response = await write(citizen.agent, 'post', 'reports', { ...observation, ...invalid }).expect(400)
    assert.equal(typeof response.body.error, 'string')
  }
})

test('Public feed omits owner identity and shows viewer-specific ownership', async () => {
  const report = await submit()
  assert.equal(report.mine, true)
  assert.equal(report.assignedTo, null)
  assert.equal(report.status, 'open')
  const { body } = await request(app).get('/api/reports').expect(200)
  const published = body.reports.find(r => r.id === report.id)
  assert.equal(published.mine, false)
  assert.equal(published.supported, false)
  const json = JSON.stringify(published)
  for (const privateValue of [citizen.user.email, citizen.user.name, citizen.user.id]) {
    assert.ok(!json.includes(privateValue))
  }
})

test('Repeating a support request never counts a citizen twice', async () => {
  const { id } = await submit()
  await support(citizen, id, true).expect(403)
  await support(officer, id, true).expect(403)
  await support(neighbour, id, 'yes').expect(400)
  const responses = await Promise.all([support(neighbour, id, true), support(neighbour, id, true)])
  for (const result of responses) {
    assert.equal(result.status, 200)
    assert.equal(result.body.report.supportCount, 1)
    assert.equal(result.body.report.supported, true)
  }
  const publicList = await request(app).get('/api/reports').expect(200)
  const published = publicList.body.reports.find(r => r.id === id)
  assert.equal(published.supportCount, 1)
  assert.equal(published.supported, false)
  const removed = await support(neighbour, id, false).expect(200)
  assert.equal(removed.body.report.supportCount, 0)
  assert.equal(removed.body.report.supported, false)
})

test('Only admins can assign a valid officer and reassign before work starts', async () => {
  const { id } = await submit()
  await write(citizen.agent, 'patch', 'reports/' + id + '/assign', { officerId: officer.user.id }).expect(403)
  await assign(id, citizen).expect(400)
  await assign(id, secondOfficer).expect(200)
  const changed = await assign(id).expect(200)
  assert.equal(changed.body.report.assignedTo.id, officer.user.id)
  await update(secondOfficer, id, 'in_progress', 'Heading to the inlet').expect(403)
  await update(officer, id, 'in_progress', 'Heading to the inlet').expect(200)
  await assign(id, secondOfficer).expect(409)
})

test('Assigned officer resolves a case and only its author can reopen it with a reason', async () => {
  const { id } = await submit()
  const assigned = await assign(id).expect(200)
  assert.equal(assigned.body.report.status, 'assigned')
  await update(officer, id, 'resolved', 'Skipping field work').expect(409)
  await update(officer, id, 'in_progress', 'Inspecting the inlet').expect(200)
  await update(officer, id, 'resolved', 'Cleared the inlet').expect(200)
  await support(neighbour, id, true).expect(409)
  await update(neighbour, id, 'open', 'The drain is blocked').expect(403)
  await update(citizen, id, 'open', ' ').expect(400)
  const note = 'Plastic remains below the grate'
  const { body: { report } } = await update(citizen, id, 'open', note).expect(200)
  assert.equal(report.status, 'open')
  assert.equal(report.assignedTo, null)
  assert.deepEqual(report.history.map(h => h.status), ['open', 'assigned', 'in_progress', 'resolved', 'open'])
  assert.equal(report.history.at(-1).note, note)
  assert.equal(report.history.at(-1).role, 'citizen')
})

test('Simultaneous status updates produce one transition and one conflict', async () => {
  const { id } = await submit()
  await assign(id).expect(200)
  const start = () => update(officer, id, 'in_progress', 'Inspecting the north gate')
  const responses = await Promise.all([start(), start()])
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 409])
  const { body } = await request(app).get('/api/reports').expect(200)
  assert.equal(body.reports.find(r => r.id === id).history.length, 3)
})

test('Photo uploads are served separately as JPEGs without source EXIF metadata', async () => {
  const png = await sharp({ create: { width: 120, height: 80, channels: 3, background: '#318989' } })
    .withMetadata().png().toBuffer()
  assert.ok((await sharp(png).metadata()).exif)
  const data = png.toString('base64')
  const report = await submit({ photo: 'data:image/png;base64,' + data })
  assert.equal(report.hasPhoto, true)
  const feed = await request(app).get('/api/reports').expect(200)
  assert.ok(!feed.text.includes(data))
  assert.ok(!('photo' in feed.body.reports.find(r => r.id === report.id)))
  const res = await request(app).get('/api/reports/' + report.id + '/photo').expect(200)
  assert.match(res.headers['content-type'], /^image\/jpeg/)
  const metadata = await sharp(res.body).metadata()
  assert.equal(metadata.format, 'jpeg')
  assert.equal(metadata.exif, undefined)
})

test('Invalid and oversized photos are rejected without creating a report', async () => {
  const count = async () => (await request(app).get('/api/reports').expect(200)).body.reports.length
  const beforeCount = await count()
  for (const photo of [
    'data:text/plain;base64,SGVsbG8=',
    'data:image/jpeg;base64,SGVsbG8=',
    'data:image/png;base64,' + Buffer.alloc(2 * 1024 * 1024 + 1).toString('base64')
  ]) {
    await write(citizen.agent, 'post', 'reports', { ...observation, photo }).expect(400)
  }
  assert.equal(await count(), beforeCount)
})

test('Malformed IDs, missing reports and reports without photos return useful errors', async () => {
  const { id } = await submit()
  await request(app).get('/api/reports/invalid/photo').expect(400)
  await request(app).get('/api/reports/' + id + '/photo').expect(404)
  await assign(new ObjectId().toString()).expect(404)
})
