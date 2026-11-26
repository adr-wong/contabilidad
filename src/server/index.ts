import { openDatabase } from '../db/database';
import { seedAltamira } from '../db/altamira-seed';
import { createSecurityRepository } from '../db/security-repository';
import { createAuthService } from '../core/auth';
import { createCatalogService } from '../core/catalog';
import { createCatalogRepository } from '../db/catalog-repository';
import { createApp } from './app';
import { assets } from './assets';
import { parseArgs } from './cli';
import { createPeriodRepository } from '../db/period-repository';
import { createJournalRepository } from '../db/journal-repository';
import { createLedgerRepository } from '../db/ledger-repository';
import { createBooksService } from '../core/books';

const { dbPath, port, command } = parseArgs(process.argv.slice(2));
const db = openDatabase(dbPath);
if (command === 'seed-altamira') {
  try { seedAltamira(db); console.log('Catálogo Altamira cargado/verificado.'); }
  finally { db.close(); }
} else {
try {
  const auth = createAuthService(createSecurityRepository(db));
  const catalog = createCatalogService(createCatalogRepository(db), auth);
  const books = createBooksService(createPeriodRepository(db), createJournalRepository(db), createLedgerRepository(db), auth);
  const app = createApp({ get port() { return server.port!; }, schemaVersion: db.schemaVersion, assets, auth, catalog, books, ...(process.env.ALTAMIRA_DEV_ORIGIN === 'http://127.0.0.1:5173' ? { developmentOrigin: 'http://127.0.0.1:5173' } : {}) });
  const server: ReturnType<typeof Bun.serve> = Bun.serve({ hostname: '127.0.0.1', port, fetch: (request, instance) => app(request, instance.requestIP(request)?.address ?? '127.0.0.1') });
  console.log(`http://127.0.0.1:${server.port}`);
  const stop = () => { server.stop(true); db.close(); process.exit(0); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
} catch (error) { db.close(); throw error; }
}
