/**
 * ============================================================================
 *  src/lib/db/encryption-probe.ts — PRUEBA de cifrado en reposo (rama aparte)
 * ============================================================================
 *
 *  SOLO en la rama prueba/cifrado-libsql. Comprueba si tauri-plugin-libsql
 *  (SQLite cifrado AES-256) puede sustituir a tauri-plugin-sql SIN tocar las
 *  bases reales: trabaja sobre un fichero nuevo, prueba_cifrado.db.
 *
 *  Pasos (cada uno queda en el informe):
 *   1. Crear la BD cifrada con una clave de PRUEBA fija.
 *   2. Activar FK y aplicar TODAS las migraciones reales (drizzle/).
 *   3. Usar los repositorios reales via el proxy-driver de produccion
 *      (insertar moneda, cuenta y movimiento; detector de anomalias; backup).
 *   4. Cerrar y reabrir con la clave: los datos siguen ahi.
 *   5. Abrir SIN clave: debe fallar.
 *   6. La cabecera del fichero NO es "SQLite format 3" (no es texto claro).
 *
 *  El resultado se guarda en prueba_cifrado_informe.json (carpeta de config
 *  de la app) y sale por consola.
 * ============================================================================
 */

import { Database } from "tauri-plugin-libsql-api";
import type PluginSqlDatabase from "@tauri-apps/plugin-sql";
import { BaseDirectory, exists, readFile, remove, writeTextFile } from "@tauri-apps/plugin-fs";
import { applyMigrations } from "./migrate";
import { createDrizzleClient } from "./proxy-driver";
import { createRepositories } from "@/lib/repositories";
import { currencies } from "./schema";

const FICHERO = "prueba_cifrado.db";
const RUTA = `sqlite:${FICHERO}`;
const INFORME = "prueba_cifrado_informe.json";
const FS = { baseDir: BaseDirectory.AppConfig } as const;

/** Clave de PRUEBA (32 bytes). En una version real vendria del PIN/llavero. */
const CLAVE = Array.from({ length: 32 }, (_, i) => (i * 7 + 3) % 256);

type Paso = { paso: string; ok: boolean; detalle?: string; ms: number };

export type InformeCifrado = {
  plataforma: string;
  fecha: string;
  ok: boolean;
  pasos: Paso[];
};

function msg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export async function runEncryptionProbe(): Promise<InformeCifrado> {
  const pasos: Paso[] = [];
  const paso = async (nombre: string, fn: () => Promise<string | void>) => {
    const t0 = performance.now();
    try {
      const detalle = (await fn()) ?? undefined;
      pasos.push({ paso: nombre, ok: true, detalle, ms: Math.round(performance.now() - t0) });
      return true;
    } catch (e) {
      pasos.push({ paso: nombre, ok: false, detalle: msg(e), ms: Math.round(performance.now() - t0) });
      return false;
    }
  };

  let db: Database | null = null;

  await paso("0. Borrar restos de una prueba anterior", async () => {
    for (const f of [FICHERO, `${FICHERO}-wal`, `${FICHERO}-shm`]) {
      if (await exists(f, FS)) await remove(f, FS);
    }
  });

  const abierta = await paso("1. Crear BD cifrada (AES-256-CBC)", async () => {
    db = await Database.load({ path: RUTA, encryption: { cipher: "aes256cbc", key: CLAVE } });
  });

  if (abierta && db) {
    const d = db as Database;
    await paso("2. FK + todas las migraciones", async () => {
      await d.execute("PRAGMA foreign_keys = ON");
      const nuevas = await applyMigrations(d);
      const fk = await d.select<Array<{ foreign_keys: number }>>("PRAGMA foreign_keys");
      return `${nuevas.length} migraciones aplicadas; foreign_keys=${fk[0]?.foreign_keys}`;
    });

    await paso("3. Repositorios reales (Drizzle + proxy-driver)", async () => {
      const drz = createDrizzleClient(d as unknown as PluginSqlDatabase);
      const repos = createRepositories(drz);
      const now = new Date();
      await drz.insert(currencies).values({
        code: "EUR", nombre: "Euro", simbolo: "€", tipoCambioVista: 1, createdAt: now, updatedAt: now,
      });
      const cuenta = await repos.accounts.create({
        entidad: "Banco prueba", tipo: "Corriente", alias: "Cifrada", moneda: "EUR", saldoInicial: 100,
      } as never);
      await repos.movements.create({
        tipo: "gasto", fecha: now, concepto: "Prueba cifrado", importe: 12.5, moneda: "EUR",
        cuentaOrigenId: cuenta.id, mes: now.getUTCMonth() + 1, anio: now.getUTCFullYear(),
      } as never);
      const avisos = await repos.anomalies.detect();
      const backup = await repos.backup.exportAll();
      return `cuenta+movimiento creados; anomalias=${avisos.length}; backup con ${backup.data.movements.length} movimiento(s)`;
    });

    await paso("4. Cerrar y reabrir CON la clave", async () => {
      await d.close();
      const otra = await Database.load({ path: RUTA, encryption: { cipher: "aes256cbc", key: CLAVE } });
      const r = await otra.select<Array<{ n: number }>>("SELECT count(*) AS n FROM movements");
      await otra.close();
      if (r[0]?.n !== 1) throw new Error(`esperaba 1 movimiento, hay ${r[0]?.n}`);
      return "los datos siguen ahi";
    });

    await paso("5. Abrir SIN clave debe fallar", async () => {
      let leida = false;
      try {
        const sin = await Database.load(RUTA);
        await sin.select("SELECT count(*) AS n FROM movements");
        leida = true;
        await sin.close();
      } catch (e) {
        return `falla como debe: ${msg(e).slice(0, 120)}`;
      }
      if (leida) throw new Error("se ha podido leer SIN clave: NO esta cifrada");
    });
  }

  await paso("6. El fichero no es SQLite en claro", async () => {
    const bytes = await readFile(FICHERO, FS);
    const cabecera = new TextDecoder().decode(bytes.slice(0, 15));
    if (cabecera === "SQLite format 3") throw new Error("cabecera 'SQLite format 3': fichero en claro");
    return `${bytes.length} bytes; cabecera ilegible (cifrada)`;
  });

  const informe: InformeCifrado = {
    plataforma: navigator.userAgent,
    fecha: new Date().toISOString(),
    ok: pasos.every((p) => p.ok),
    pasos,
  };
  try {
    await writeTextFile(INFORME, JSON.stringify(informe, null, 2), FS);
  } catch (e) {
    console.error("[cifrado] no se pudo escribir el informe", e);
  }
  console.log("[cifrado] INFORME", JSON.stringify(informe));
  return informe;
}
