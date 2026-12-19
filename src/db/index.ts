import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _drizzleDb: NodePgDatabase<typeof schema> | undefined;
}

export function isPostgresConfigured(): boolean {
  return Boolean(
    process.env.SQL_HOST &&
      process.env.SQL_USER &&
      process.env.SQL_DB_NAME
  );
}

export const createPool = (): Pool => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      idleTimeoutMillis: 15000,
      connectionTimeoutMillis: 45000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      allowExitOnIdle: true,
    });

    global._postgresPool.on('error', (err: NodeJS.ErrnoException & { code?: string }) => {
      const msg = err?.message || '';
      const code = err?.code || '';
      // Cloud SQL scale-to-zero and network proxies routinely close idle TCP connections.
      // pg.Pool automatically evicts the dead client and opens a fresh one on the next query.
      const isTransientIdleDisconnect =
        msg.includes('Connection terminated unexpectedly') ||
        msg.includes('Connection terminated due to connection timeout') ||
        msg.includes('server closed the connection unexpectedly') ||
        code === 'ECONNRESET' ||
        code === 'ETIMEDOUT' ||
        code === 'EPIPE' ||
        code === '57P01';
      if (isTransientIdleDisconnect) {
        return;
      }
      console.warn('SQL pool idle client warning:', code || 'UNKNOWN', msg);
    });
  }
  return global._postgresPool;
};

export const getDb = (): NodePgDatabase<typeof schema> => {
  if (!global._drizzleDb) {
    global._drizzleDb = drizzle(createPool(), { schema });
  }
  return global._drizzleDb;
};

// Lazy proxy so importing `db` never opens a pg.Pool to 127.0.0.1:5432 when Cloud SQL env vars are absent.
export const db: NodePgDatabase<typeof schema> = new Proxy(
  {} as NodePgDatabase<typeof schema>,
  {
    get(_target, prop, receiver) {
      const instance = getDb();
      const value = Reflect.get(instance, prop, receiver);
      return typeof value === 'function' ? value.bind(instance) : value;
    },
  }
);
