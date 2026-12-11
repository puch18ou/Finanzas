/**
 * tests/helpers/real-db.ts — SQLite REAL en memoria para tests.
 *
 * Los tests e2e de sync usan un motor en memoria (mem-sync-store) que no sabe
 * nada de claves ajenas, asi que no ven los fallos de FK que si da SQLite
 * (papelera v0.1.26, sync v0.1.27). Este helper monta:
 *
 *   @libsql/client (":memory:")             SQLite de verdad
 *     -> envoltorio con la API del plugin   execute() / select(), igual que
 *        tauri-plugin-sql                   @tauri-apps/plugin-sql
 *     -> createDrizzleClient()              el proxy-driver de PRODUCCION
 *     -> applyMigrations()                  las migraciones reales de drizzle/
 *     -> createRepositories()               repos y servicios reales
 *
 * con PRAGMA foreign_keys = ON, como en client.ts.
 */
import { createClient, type Client, type InValue } from "@libsql/client";
import type Database from "@tauri-apps/plugin-sql";
import { createDrizzleClient, type DrizzleDb } from "@/lib/db/proxy-driver";
import { applyMigrations } from "@/lib/db/migrate";
import { createRepositories, type Repositories } from "@/lib/repositories";

export type RealDb = {
  client: Client;
  /** Misma forma que el plugin SQL de Tauri (lo que ve el proxy-driver). */
  raw: TauriLikeDb;
  db: DrizzleDb;
  repos: Repositories;
  close: () => void;
};

export type TauriLikeDb = {
  execute(query: string, bindValues?: unknown[]): Promise<{ rowsAffected: number }>;
  select<T>(query: string, bindValues?: unknown[]): Promise<T>;
};

function toArgs(bind?: unknown[]): InValue[] {
  return (bind ?? []).map((v) => {
    if (v === undefined) return null;
    if (typeof v === "boolean") return v ? 1 : 0;
    if (v instanceof Date) return v.getTime();
    return v as InValue;
  });
}

function wrap(client: Client): TauriLikeDb {
  return {
    async execute(query, bindValues) {
      const rs = await client.execute({ sql: query, args: toArgs(bindValues) });
      return { rowsAffected: rs.rowsAffected };
    },
    async select<T>(query: string, bindValues?: unknown[]) {
      const rs = await client.execute({ sql: query, args: toArgs(bindValues) });
      // El plugin devuelve un array de OBJETOS por fila (columna -> valor).
      const rows = rs.rows.map((r) => {
        const o: Record<string, unknown> = {};
        rs.columns.forEach((c, i) => {
          o[c] = r[i];
        });
        return o;
      });
      return rows as T;
    },
  };
}

/** Silencia los console.log/warn de las migraciones durante el montaje. */
async function quiet<T>(fn: () => Promise<T>): Promise<T> {
  const log = console.log;
  const warn = console.warn;
  console.log = () => {};
  console.warn = () => {};
  try {
    return await fn();
  } finally {
    console.log = log;
    console.warn = warn;
  }
}

/**
 * Crea una BD SQLite en memoria con TODAS las migraciones aplicadas, FK
 * activadas y los repositorios reales. Sin datos de seed salvo la moneda
 * EUR (casi todas las tablas tienen FK a currencies).
 */
export async function createRealDb(): Promise<RealDb> {
  const client = createClient({ url: ":memory:" });
  await client.execute("PRAGMA foreign_keys = ON");
  const raw = wrap(client);

  await quiet(() => applyMigrations(raw));

  const db = createDrizzleClient(raw as unknown as Database);
  const repos = createRepositories(db);
  return { client, raw, db, repos, close: () => client.close() };
}

/** Lista de violaciones de FK (PRAGMA foreign_key_check). Vacia = sano. */
export async function foreignKeyViolations(
  raw: TauriLikeDb,
): Promise<Array<{ table: string; rowid: number; parent: string }>> {
  return raw.select("PRAGMA foreign_key_check");
}
