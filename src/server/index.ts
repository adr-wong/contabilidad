import { openDatabase } from '../db/database';
import { createSecurityRepository } from '../db/security-repository';
import { createAuthService } from '../core/auth';
import { createCatalogService } from '../core/catalog';
import { createCatalogRepository } from '../db/catalog-repository';
import { createApp } from './app';
import { assets } from './assets';
import { parseArgs } from './cli';

const { dbPath, port } = parseArgs(process.argv.slice(2));
const db = openDatabase(dbPath);
try {
  const auth = createAuthService(createSecurityRepository(db));
  const catalog = createCatalogService(createCatalogRepository(db), auth);
  const app = createApp({ get port() { return server.port!; }, schemaVersion: db.schemaVersion, assets, auth, catalog, ...(process.env.ALTAMIRA_DEV_ORIGIN === 'http://127.0.0.1:5173' ? { developmentOrigin: 'http://127.0.0.1:5173' } : {}) });
  const server: ReturnType<typeof Bun.serve> = Bun.serve({ hostname: '127.0.0.1', port, fetch: (request, instance) => app(request, instance.requestIP(request)?.address ?? '127.0.0.1') });
  console.log(`http://127.0.0.1:${server.port}`);
  const stop = () => { server.stop(true); db.close(); process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
} catch (error) { db.close(); throw error; }
