import { hashPassword } from './passwords.js'
import { samples } from './samples.js'

const actions = {
  'Waste dumping': ['Checking the extent of the litter.', 'Litter collected and surrounding area swept.'],
  'Foam': ['Inspecting the inlet with the maintenance crew.', 'Inlet cleared. No foam visible during the follow-up visit.'],
  'Algal bloom': ['Surveying the affected stretch.', 'Surface growth cleared. A follow-up inspection is scheduled.'],
  'Damaged path': ['Maintenance crew is assessing the damage.', 'Path repaired and checked by the field team.'],
  'Sewage': ['Checking the reported flow with the drainage team.', 'Drainage team repaired the leak and checked the flow again.'],
  'Other': ['Field team is inspecting the site.', 'Maintenance completed and checked on site.'],
}

function timeline(createdAt, status, officer, category) {
  const [start, finish] = actions[category]
  const elapsed = Date.now() - createdAt.getTime()
  const at = fraction => new Date(createdAt.getTime() + elapsed * fraction)
  const steps = [
    { role: 'citizen', status: 'open', note: 'Report submitted.', at: createdAt },
    { role: 'admin', status: 'assigned', note: `Assigned to ${officer.name}.`, at: at(0.15) },
    { role: 'officer', status: 'in_progress', note: start, at: at(0.32) },
    { role: 'officer', status: 'resolved', note: finish, at: at(0.7) },
  ]
  return steps.slice(0, steps.findIndex(step => step.status === status) + 1)
}

export async function seedDemo(db) {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo data cannot be installed in production.')
  const users = db.collection('users')
  const reports = db.collection('reports')
  await users.createIndex({ email: 1 }, { unique: true })
  await reports.createIndex({ sampleKey: 1 }, { unique: true, sparse: true })

  async function sampleUser(account, name, role, canLogin = true) {
    const email = `${account}@kere.test`
    const existing = await users.findOne({ email, demo: true })
    if (existing) return existing
    const user = { email, name, role, demo: true, createdAt: new Date() }
    if (canLogin) user.passwordHash = await hashPassword('LakeDemo!2026')
    return users.findOneAndUpdate(
      { email, demo: true }, { $setOnInsert: user }, { upsert: true, returnDocument: 'after' },
    )
  }

  const [citizen, officer, secondOfficer] = await Promise.all([
    sampleUser('citizen', 'Ananya Rao', 'citizen'),
    sampleUser('officer', 'Arjun Kumar', 'officer'),
    sampleUser('neha', 'Neha Prasad', 'officer'),
    sampleUser('admin', 'Vikram Shah', 'admin'),
  ])
  // Synthetic residents give the support counts real, distinct database IDs.
  // They have no password and cannot log in.
  const neighbours = await Promise.all(Array.from({ length: 24 }, (_, i) =>
    sampleUser('neighbour' + i, 'Resident ' + (i + 1), 'citizen', false),
  ))
  for (const [i, row] of samples.entries()) {
    const [lake, category, minutes, status, title, landmark, description, count] = row
    const createdAt = new Date(Date.now() - minutes * 60_000)
    const authorId = (i % 4 === 0 || i === 3) ? citizen._id : neighbours[i % neighbours.length]._id
    const supporters = neighbours.map(u => u._id).filter(id => !id.equals(authorId)).slice(0, count)
    const assigned = i % 3 === 2 ? secondOfficer : officer
    const assignedTo = status === 'open' ? null : { id: assigned._id, name: assigned.name }
    const history = timeline(createdAt, status, assigned, category)
    // On restart retain any changes students made to a sample case.
    await reports.updateOne({ sampleKey: i }, {
      $setOnInsert: {
        lake, category, title, landmark, description, authorId, supporters, hasPhoto: false,
        createdAt, updatedAt: history.at(-1).at, status, assignedTo, history, revision: history.length - 1,
      },
    }, { upsert: true })
  }
}
