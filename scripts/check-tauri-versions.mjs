#!/usr/bin/env node
/**
 * scripts/check-tauri-versions.mjs — Comprueba que los paquetes npm de Tauri
 * (@tauri-apps/api, @tauri-apps/plugin-*) estan en la MISMA version
 * mayor.menor que sus crates de Rust (src-tauri/Cargo.lock).
 *
 * `tauri build` lo trata como ERROR ("Found version mismatched Tauri
 * packages") y no compila; pero el CI de comprobacion no compila la app, asi
 * que sin esto el fallo saldria en mitad de una release. Paso en check.yml.
 */
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lock = readFileSync(path.join(ROOT, "src-tauri/Cargo.lock"), "utf8");

/** version del crate `name` en Cargo.lock, o null. */
function crateVersion(name) {
  const re = new RegExp(`\\[\\[package\\]\\]\\r?\\nname = "${name}"\\r?\\nversion = "([^"]+)"`);
  return lock.match(re)?.[1] ?? null;
}

function npmVersion(pkg) {
  const f = path.join(ROOT, "node_modules", pkg, "package.json");
  return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")).version : null;
}

const mm = (v) => v.split(".").slice(0, 2).join(".");

const deps = Object.keys(JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")).dependencies ?? {});
const pares = deps
  .filter((d) => d === "@tauri-apps/api" || d.startsWith("@tauri-apps/plugin-"))
  .map((d) => [d, d === "@tauri-apps/api" ? "tauri" : `tauri-${d.slice("@tauri-apps/".length)}`]);

let mal = 0;
for (const [pkg, crate] of pares) {
  const vn = npmVersion(pkg);
  const vc = crateVersion(crate);
  if (!vn || !vc) {
    console.log(`?  ${pkg} (${vn ?? "no instalado"}) / ${crate} (${vc ?? "no en Cargo.lock"})`);
    continue;
  }
  const ok = mm(vn) === mm(vc);
  if (!ok) mal++;
  console.log(`${ok ? "OK" : "MAL"} ${pkg} ${vn}  <->  ${crate} ${vc}`);
}

if (mal > 0) {
  console.error(
    `\n${mal} paquete(s) de Tauri con version distinta entre npm y Rust: tauri build fallaria.\n` +
      "Iguala mayor.menor (p. ej. npm i @tauri-apps/plugin-x@~X.Y.Z o cargo update -p tauri-plugin-x).",
  );
  process.exit(1);
}
