import './env.js'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { MongoClient } from 'mongodb'
import { credentials } from './auth.js'
import { hashPassword } from './passwords.js'

// Operators run this from a trusted terminal with database access. There is
// deliberately no public web route for making an officer or administrator.
async function readStaff() {
  const { STAFF_NAME: name, STAFF_EMAIL: email, STAFF_PASSWORD: password } = process.env
  if (name && email && password) return { name, email, password }
  if (!process.stdin.isTTY) throw new Error('Provide STAFF_NAME, STAFF_EMAIL and STAFF_PASSWORD or use a terminal.')

  let hidden = false
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!hidden) process.stdout.write(chunk)
      done()
    },
  })
  const terminal = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 })
  try {
    const fullName = await terminal.question('Full name (visible to the community): ')
    const address = await terminal.question('Email: ')
    process.stdout.write('Password (10–128 characters, hidden): ')
    hidden = true
    const secret = await terminal.question('')
    process.stdout.write('\nRepeat password: ')
    const repeat = await terminal.question('')
    process.stdout.write('\n')
    if (secret !== repeat) throw new Error('Passwords do not match.')
    return { name: fullName, email: address, password: secret }
  } finally {
    terminal.close()
  }
}

async function main() {
  const role = process.argv[2]
  if (!['officer', 'admin'].includes(role)) throw new Error('Use npm run staff -- officer or npm run staff -- admin.')
  if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI with the target database name first.')
  const parsed = credentials.safeParse(await readStaff())
  if (!parsed.success) throw new Error('Check the name (2–60 characters), email and password (10–128 characters).')
  const { name, email, password } = parsed.data
  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
  try {
    await client.connect()
    const users = client.db().collection('users')
    await users.createIndex({ email: 1 }, { unique: true })
    await users.insertOne({ name, email, role, passwordHash: await hashPassword(password), createdAt: new Date() })
    console.log(`Created ${role} account for ${email}.`)
  } finally {
    await client.close()
  }
}

try {
  await main()
} catch (error) {
  if (error.code === 11000) console.error('That email is already in use. No account was changed.')
  else if (error.name.startsWith('Mongo')) console.error('Check database connectivity and permissions.')
  else console.error(error.message)
  process.exitCode = 1
}
