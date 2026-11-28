import fs from "node:fs";
import { config } from "./config";
import { SCHEMA_SQL } from "./schema";

/**
 * Minimal SQL adapter shared by the web app, the render worker and tests.
 * - DATABASE_URL set  -> node-postgres Pool (production)
 * - otherwise         -> embedded PGlite (local dev / QA, single process)
 */
export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  tx<T>(fn: (q: Db["query"]) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

type G = typeof globalThis & { __jbcDb?: Promise<Db> };
const g = globalThis as G;

async function createPg(url: string): Promise<Db> {
  const { Pool } = await import("pg");
  const pool = new Pool({
    connectionString: url,
    max: Number(process.env.PG_POOL_MAX || 5),
    // TLS for public hosted endpoints; Railway's private network (*.railway.internal) is plain TCP.
    ssl:
      process.env.PGSSL === "0" || /\.railway\.internal|localhost|127\.0\.0\.1/.test(url)
        ? undefined
        : process.env.PGSSL === "1" || /sslmode=require|neon|supabase|render\.com|rlwy\.net|railway\.app/.test(url)
          ? { rejectUnauthorized: false }
          : undefined,
  });
  const query: Db["query"] = async (sql, params = []) => (await pool.query(sql, params as unknown[])).rows;
  return {
    query,
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const r = await fn(async (sql, params = []) => (await client.query(sql, params as unknown[])).rows);
        await client.query("commit");
        return r;
      } catch (e) {
        await client.query("rollback").catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

async function createPglite(dir: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const target = dir === ":memory:" ? undefined : dir;
  if (target) fs.mkdirSync(target, { recursive: true });
  const pg = new PGlite(target);
  await pg.waitReady;
  // PGlite is single-connection: serialise transactions so concurrent requests never interleave.
  let chain: Promise<unknown> = Promise.resolve();
  const serial = <T,>(fn: () => Promise<T>) => {
    const run = chain.then(fn, fn);
    chain = run.catch(() => {});
    return run;
  };
  const raw: Db["query"] = async (sql, params = []) =>
    (await pg.query(sql, params as unknown[])).rows as never;
  return {
    query: (sql, params) => serial(() => raw(sql, params)),
    tx: (fn) =>
      serial(() =>
        pg.transaction(async (t) => fn(async (sql, params = []) => (await t.query(sql, params as unknown[])).rows as never)),
      ),
    close: () => pg.close(),
  };
}

async function init(): Promise<Db> {
  const db = config.databaseUrl ? await createPg(config.databaseUrl) : await createPglite(config.pgliteDir);
  // Parameterised protocol takes one statement at a time, so apply the schema statement by statement.
  for (const stmt of splitSql(SCHEMA_SQL)) await db.query(stmt);
  return db;
}

export function splitSql(sql: string) {
  return sql
    .split(/;\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getDb(): Promise<Db> {
  if (!g.__jbcDb) g.__jbcDb = init().catch((e) => { g.__jbcDb = undefined; throw e; });
  return g.__jbcDb;
}

/** For tests: swap in a fresh database. */
export function setDbForTests(db: Promise<Db> | undefined) {
  g.__jbcDb = db;
}
export const _internal = { createPglite, init };

export async function q<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
  return (await getDb()).query<T>(sql, params);
}
export async function one<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
  return (await q<T>(sql, params))[0] as T | undefined;
}
export async function tx<T>(fn: (query: Db["query"]) => Promise<T>) {
  return (await getDb()).tx(fn);
}
