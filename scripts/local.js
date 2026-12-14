// Keep demo credentials and sample data isolated from any production URI in .env.
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { createServer } from 'vite';

const dev = process.argv.includes('--dev');
const folder = resolve('.data');
await mkdir(folder, { recursive: true });

process.env.NODE_ENV = 'development';
process.env.PORT = process.env.KERE_DEMO_PORT || '4000';
process.env.DEMO_MODE = 'true';
console.log('Preparing local MongoDB. The first start may take a few minutes.');
const database = await MongoMemoryServer.create({
  binary: { version: '8.0.19' },
  instance: { dbPath: folder, storageEngine: 'wiredTiger', ip: '127.0.0.1' }
});
process.env.MONGODB_URI = database.getUri('kerewatch_demo');

let service, vite;
let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  await vite?.close();
  await service?.close();
  await database.stop({ doCleanup: false });
}

try {
  const { startServer } = await import('../server/index.js');
  service = await startServer();
  if (dev) {
    vite = await createServer();
    await vite.listen();
    vite.printUrls();
  } else {
    console.log('Open http://127.0.0.1:' + process.env.PORT + ' to try KereWatch.');
  }
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, shutdown);
} catch (err) {
  console.error('Local startup failed:', err.message);
  await shutdown();
  process.exitCode = 1;
}
