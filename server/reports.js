import { ObjectId } from 'mongodb'
import { z } from 'zod'
import { requireRole } from './auth.js'
import { ApiError } from './errors.js'
import { preparePhoto } from './photos.js'

const reportFields = z.object({
  lake: z.enum([
    'Bellandur Lake', 'Ulsoor Lake', 'Jakkur Lake', 'Agara Lake', 'Kaikondrahalli Lake',
    'Varthur Lake', 'Sankey Tank', 'Puttenahalli Lake',
  ]),
  category: z.enum(['Waste dumping', 'Sewage', 'Algal bloom', 'Foam', 'Damaged path', 'Other']),
  title: z.string().trim().min(5).max(100),
  landmark: z.string().trim().min(3).max(100),
  description: z.string().trim().min(10).max(1200),
  photo: z.string().optional(),
}).strict()
const assignment = z.object({ officerId: z.string() }).strict()
const update = z.object({
  status: z.enum(['open', 'assigned', 'in_progress', 'resolved']),
  note: z.string().trim().min(5).max(500),
}).strict()
const support = z.object({ supported: z.boolean() }).strict()

function objectId(value) {
  if (!ObjectId.isValid(value)) throw new ApiError(400, 'Invalid identifier.')
  return new ObjectId(value)
}

// Explicit response fields keep the reporter, supporters and image bytes private.
function present(doc, user) {
  return {
    id: doc._id.toString(),
    title: doc.title, lake: doc.lake, category: doc.category,
    landmark: doc.landmark, description: doc.description, status: doc.status,
    createdAt: doc.createdAt, updatedAt: doc.updatedAt, hasPhoto: doc.hasPhoto,
    sample: doc.sampleKey !== undefined,
    supportCount: doc.supporters.length,
    supported: doc.supporters.some(id => id.equals(user?._id)),
    mine: doc.authorId.equals(user?._id),
    assignedTo: doc.assignedTo,
    history: doc.history,
  }
}

export function addReports(api, db) {
  const reports = db.collection('reports')
  const users = db.collection('users')
  const withoutImage = { projection: { photo: 0 } }

  async function loadReport(req, res, next) {
    req.report = await reports.findOne({ _id: objectId(req.params.id) }, withoutImage)
    if (!req.report) throw new ApiError(404, 'Report not found.')
    next()
  }

  api.get('/reports', async (req, res) => {
    const docs = await reports.find({}, withoutImage).sort({ createdAt: -1, _id: -1 }).toArray()
    res.json({ reports: docs.map(doc => present(doc, req.user)) })
  })

  api.get('/reports/:id/photo', async (req, res) => {
    const doc = await reports.findOne({ _id: objectId(req.params.id) }, { projection: { photo: 1 } })
    if (!doc?.photo) throw new ApiError(404, 'Photo not found.')
    const bytes = Buffer.isBuffer(doc.photo) ? doc.photo : Buffer.from(doc.photo.buffer)
    res.type('image/jpeg').send(bytes)
  })

  api.post('/reports', requireRole('citizen'), async (req, res) => {
    const { photo, ...fields } = reportFields.parse(req.body)
    const now = new Date()
    const doc = {
      _id: new ObjectId(), ...fields, authorId: req.user._id, supporters: [],
      status: 'open', assignedTo: null, revision: 0, createdAt: now, updatedAt: now,
      history: [{ status: 'open', note: 'Report submitted.', at: now, role: 'citizen' }],
      hasPhoto: photo !== undefined,
    }
    if (doc.hasPhoto) doc.photo = await preparePhoto(photo)
    await reports.insertOne(doc)
    res.status(201).json({ report: present(doc, req.user) })
  })

  api.get('/officers', requireRole('admin'), async (req, res) => {
    const docs = await users.find({ role: 'officer' }, { projection: { name: 1 } }).sort({ name: 1 }).toArray()
    res.json({ officers: docs.map(doc => ({ id: doc._id.toString(), name: doc.name })) })
  })

  // Compare the workflow revision before writing. A simultaneous reassignment
  // cannot leave a stale officer's note on a different officer's job.
  async function transition(req, res, status, note, assignedTo) {
    const now = new Date()
    const doc = await reports.findOneAndUpdate(
      { _id: req.report._id, revision: req.report.revision },
      {
        $set: { status, assignedTo, updatedAt: now },
        $inc: { revision: 1 },
        $push: { history: { status, note, at: now, role: req.user.role } },
      },
      { ...withoutImage, returnDocument: 'after' },
    )
    if (!doc) throw new ApiError(409, 'This report just changed. Refresh and try again.')
    res.json({ report: present(doc, req.user) })
  }

  api.patch('/reports/:id/assign', requireRole('admin'), loadReport, async (req, res) => {
    const { officerId } = assignment.parse(req.body)
    const { status, assignedTo } = req.report
    if (!['open', 'assigned'].includes(status)) throw new ApiError(409, 'This report cannot be reassigned.')
    const officer = await users.findOne({ _id: objectId(officerId), role: 'officer' })
    if (!officer) throw new ApiError(400, 'Select a valid officer.')
    if (assignedTo?.id.equals(officer._id)) throw new ApiError(409, 'Already assigned to this officer.')
    const verb = assignedTo ? 'Reassigned' : 'Assigned'
    await transition(req, res, 'assigned', `${verb} to ${officer.name}.`, { id: officer._id, name: officer.name })
  })

  api.patch('/reports/:id/status', requireRole('officer', 'citizen'), loadReport, async (req, res) => {
    const { status, note } = update.parse(req.body)
    const doc = req.report
    if (req.user.role === 'citizen') {
      if (!doc.authorId.equals(req.user._id)) throw new ApiError(403, 'Only the reporter can reopen this issue.')
      if (doc.status !== 'resolved' || status !== 'open') {
        throw new ApiError(409, 'You can only reopen a resolved report.')
      }
      return transition(req, res, 'open', note, null)
    }
    if (!doc.assignedTo?.id.equals(req.user._id)) throw new ApiError(403, 'This report is not assigned to you.')
    const nextStatus = { assigned: 'in_progress', in_progress: 'resolved' }
    if (nextStatus[doc.status] !== status) throw new ApiError(409, 'This status change is not allowed.')
    await transition(req, res, status, note, doc.assignedTo)
  })

  api.put('/reports/:id/support', requireRole('citizen'), loadReport, async (req, res) => {
    const { supported } = support.parse(req.body)
    if (req.report.authorId.equals(req.user._id)) throw new ApiError(403, 'You cannot support your own report.')
    const operation = supported ? '$addToSet' : '$pull'
    const doc = await reports.findOneAndUpdate(
      { _id: req.report._id, status: { $ne: 'resolved' } },
      { [operation]: { supporters: req.user._id } },
      { ...withoutImage, returnDocument: 'after' },
    )
    if (!doc) throw new ApiError(409, 'Support is closed on resolved reports.')
    res.json({ report: present(doc, req.user) })
  })
}
