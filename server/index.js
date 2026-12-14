import './env.js'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { once } from 'node:events'
import { MongoClient } from 'mongodb'
import { createApp } from './app.js'
import { seedDemo } from './seed.js'

export async function startServer() {
  const production = process.env.NODE_ENV === 'production'
  const demo = process.env.DEMO_MODE === 'true'
  const port = Number(process.env.PORT ?? 4000)
  const host = production ? '0.0.0.0' : '127.0.0.1'
  if (!process.env.MONGODB_URI) {
    throw new Error('Set MONGODB_URI with a database name or use the local demo command.')
  }
  if (demo && production) {
    throw new Error('Disable DEMO_MODE before deploying.')
  }
  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
  try {
    await client.connect()
    const db = client.db()
    const app = await createApp(db, { demo, production })
    if (demo) await seedDemo(db)
    const server = app.listen(port, host)
    await once(server, 'listening')
    console.log(`KereWatch listening on http://${host}:${server.address().port}`)
    const close = async () => {
      await new Promise(resolve => server.close(resolve))
      await client.close()
    }
    return { server, client, close }
  } catch (error) {
    await client.close()
    throw error
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { close } = await startServer()
    const stop = () => close().catch(() => { process.exitCode = 1 })
    process.once('SIGTERM', stop)
    process.once('SIGINT', stop)
  } catch (error) {
    // Never print connection strings or stack traces containing credentials.
    const message = error.name.startsWith('Mongo')
      ? 'Cannot connect to MongoDB. Check the URI, database permissions and network access.'
      : error.message
    console.error('KereWatch failed to start.', message)
    process.exitCode = 1
  }
}
