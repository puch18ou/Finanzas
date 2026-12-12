#!/usr/bin/env node
/**
 * scripts/release.mjs — Publica una version nueva con un solo comando.
 *
 * Uso (normalmente via release.cmd):
 *   node scripts/release.mjs 0.1.35            publica (pide confirmacion)
 *   node scripts/release.mjs 0.1.35 --dry      solo muestra lo que haria
 *   node scripts/release.mjs 0.1.35 "texto"    usa "v0.1.35: texto" como mensaje de commit
 *
 * Pasos:
 *   1. Comprueba: version X.Y.Z mayor que la actual, rama main, al dia con
 *      origin, tag libre (en local y en el servidor), sin ficheros nuevos sin
 *      seguimiento, y que changelog.ts tiene ARRIBA la entrada X.Y.Z.
 *   2. Versiones de Tauri (npm = Rust) + typecheck + tests + lint.
 *   3. Pide confirmacion.
 *   4. Sube la version en package.json, package-lock.json, tauri.conf.json,
 *      Cargo.toml y Cargo.lock.
 *   5. Commit de los cambios de ficheros versionados (menos
 *      .claude/settings.json), tag vX.Y.Z y push ATOMICO de main + tag -> el
 *      CI compila, firma y publica PC + Android.
 */
import { execSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(ROOT);

const EXCLUIDO = ".claude/settings.json"; // cambios locales de Pedro, nunca se suben

// ---------------------------------------------------------------- argumentos
const args = process.argv.slice(2);
const dry = args.includes("--dry");
const resto = args.filter((a) => a !== "--dry");
const version = (resto[0] ?? "").replace(/^v/, "");
const textoCommit = resto.slice(1).join(" ").trim();

function fallo(msg) {
  console.error(`\n[release] ERROR: ${msg}`);
  process.exit(1);
}
function info(msg) {
  console.log(`[release] ${msg}`);
}
function git(cmd) {
  return execSync(`git ${cmd}`, { encoding: "utf8" }).trim();
}

if (!/^\d+\.\d+\.\d+$/.test(version)) {
  fallo("indica la version como X.Y.Z, por ejemplo:  release.cmd 0.1.35");
}

// ---------------------------------------------------------------- ficheros
const F = {
  pkg: "package.json",
  lock: "package-lock.json",
  tauri: "src-tauri/tauri.conf.json",
  cargo: "src-tauri/Cargo.toml",
  cargoLock: "src-tauri/Cargo.lock",
  changelog: "src/lib/help/changelog.ts",
};
const leer = (f) => readFileSync(f, "utf8");

const actual = JSON.parse(leer(F.pkg)).version;

function cmpVersion(a, b) {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

/** Devuelve [ficheroNuevo, descripcion] para cada fichero que cambia. */
function calcularCambios() {
  const out = [];

  const pkg = leer(F.pkg);
  out.push([F.pkg, pkg.replace(/("version":\s*")[^"]+(")/, `$1${version}$2`)]);

  // package-lock: la version raiz y la de packages[""]
  const lock = JSON.parse(leer(F.lock));
  lock.version = version;
  if (lock.packages?.[""]) lock.packages[""].version = version;
  const lockEol = leer(F.lock).includes("\r\n") ? "\r\n" : "\n";
  out.push([F.lock, JSON.stringify(lock, null, 2).replace(/\n/g, lockEol) + lockEol]);

  const tauri = leer(F.tauri);
  out.push([F.tauri, tauri.replace(/("version":\s*")[^"]+(")/, `$1${version}$2`)]);

  const cargo = leer(F.cargo);
  out.push([F.cargo, cargo.replace(/^(version\s*=\s*")[^"]+(")/m, `$1${version}$2`)]);

  const cargoLock = leer(F.cargoLock);
  out.push([
    F.cargoLock,
    cargoLock.replace(
      /(\[\[package\]\]\r?\nname = "finanzas"\r?\nversion = ")[^"]+(")/,
      `$1${version}$2`,
    ),
  ]);

  return out.filter(([f, nuevo]) => nuevo !== leer(f));
}

function versionEn(f, contenido) {
  if (f === F.cargoLock) {
    return contenido.match(/\[\[package\]\]\r?\nname = "finanzas"\r?\nversion = "([^"]+)"/)?.[1];
  }
  if (f === F.cargo) return contenido.match(/^version\s*=\s*"([^"]+)"/m)?.[1];
  return contenido.match(/"version":\s*"([^"]+)"/)?.[1];
}

// ---------------------------------------------------------------- comprobaciones
const problemas = [];

if (cmpVersion(version, actual) <= 0) {
  problemas.push(`la version ${version} no es mayor que la actual (${actual})`);
}

// Las 3 versiones "oficiales" deben coincidir antes de subir
for (const f of [F.tauri, F.cargo]) {
  const v = versionEn(f, leer(f));
  if (v !== actual) problemas.push(`${f} tiene ${v}, pero package.json tiene ${actual}`);
}

// changelog: la PRIMERA entrada debe ser la version nueva
const chl = leer(F.changelog);
const desde = chl.indexOf("export const CHANGELOG");
const primera = chl.slice(desde).match(/version:\s*"([^"]+)"/)?.[1];
const bloque = chl.slice(desde).match(/cambios:\s*\[\s*"((?:[^"\\]|\\.)*)"/);
if (primera !== version) {
  problemas.push(
    `changelog.ts empieza por la ${primera}; anade ARRIBA la entrada de la ${version} (version, fecha y cambios)`,
  );
}

const rama = git("rev-parse --abbrev-ref HEAD");
if (rama !== "main") problemas.push(`estas en la rama '${rama}', no en main`);

try {
  execSync("git fetch --quiet origin main --tags", { stdio: "ignore" });
  const detras = Number(git("rev-list --count HEAD..origin/main"));
  if (detras > 0) problemas.push(`main va ${detras} commit(s) por detras de origin: haz git pull antes`);
  // El tag se mira DESPUES del fetch, y tambien directamente en el servidor
  // (un tag que solo existe en origin no se veria en local).
  const enServidor = git(`ls-remote --tags origin refs/tags/v${version}`);
  if (git(`tag -l v${version}`) || enServidor) problemas.push(`el tag v${version} ya existe`);
} catch {
  problemas.push("no se ha podido consultar origin (sin red?)");
}

// Ficheros que entrarian en el commit
const estado = git("status --porcelain")
  .split(/\r?\n/)
  .filter(Boolean)
  .filter((l) => !l.endsWith(EXCLUIDO));

// Ficheros NUEVOS sin seguimiento: no entran solos en el commit de la version
// (asi se colaron restos como errors.txt). Si deben ir, hay que hacer git add
// antes; si no, borrarlos o ignorarlos.
const sinSeguimiento = estado.filter((l) => l.startsWith("??"));
if (sinSeguimiento.length > 0) {
  problemas.push(
    `hay ${sinSeguimiento.length} fichero(s) nuevo(s) sin seguimiento (??): haz git add de los que deban ir en la version, o borralos`,
  );
}

const cambios = calcularCambios();
const resumen = (bloque?.[1] ?? "").replace(/\\(.)/g, "$1");
const mensaje = `v${version}: ${textoCommit || recortar(resumen, 70)}`;

function recortar(s, n) {
  const limpio = s.replace(/\s+/g, " ").trim();
  return limpio.length <= n ? limpio : limpio.slice(0, n - 1).trimEnd() + "…";
}

// ---------------------------------------------------------------- resumen
console.log("");
info(`Version: ${actual}  ->  ${version}${dry ? "   (MODO PRUEBA --dry: no se cambia nada)" : ""}`);
console.log("");
info("Ficheros de version que se actualizaran:");
for (const [f] of cambios) console.log(`    ${f}   ${versionEn(f, leer(f))} -> ${version}`);
console.log("");
info(`Cambios tuyos que entraran en el commit (${estado.length}):`);
if (estado.length === 0) console.log("    (ninguno: solo el cambio de version)");
for (const l of estado) console.log(`    ${l}`);
console.log("");
info(`Mensaje del commit: ${mensaje}`);
info(`Tag: v${version}  ->  push de main y del tag a origin`);

if (problemas.length) {
  console.log("");
  for (const p of problemas) console.error(`[release] PROBLEMA: ${p}`);
  fallo(dry ? "arregla lo de arriba antes de publicar." : "no se publica nada.");
}

if (dry) {
  console.log("");
  info("Prueba OK. Para publicar de verdad, quita --dry.");
  process.exit(0);
}

// ---------------------------------------------------------------- typecheck + tests + lint
{
  console.log("");
  info("Versiones de Tauri (npm = Rust)...");
  const r = spawnSync("node", ["scripts/check-tauri-versions.mjs"], { stdio: "inherit" });
  if (r.status !== 0) fallo("versiones de Tauri desiguales: tauri build fallaria en el CI.");
}
for (const [nombre, script] of [
  ["Typecheck", "typecheck"],
  ["Tests", "test"],
  ["Lint", "lint"],
]) {
  console.log("");
  info(`${nombre}...`);
  const r = spawnSync("npm", ["run", script], { stdio: "inherit", shell: true });
  if (r.status !== 0) fallo(`${nombre} ha fallado. No se publica nada.`);
}

// ---------------------------------------------------------------- confirmacion
console.log("");
const rl = createInterface({ input: process.stdin, output: process.stdout });
const resp = (await rl.question(`[release] Publicar v${version}? Escribe "si" para seguir: `)).trim().toLowerCase();
rl.close();
if (resp !== "si" && resp !== "sí" && resp !== "s") {
  info("Cancelado. No se ha cambiado nada.");
  process.exit(0);
}

// ---------------------------------------------------------------- publicar
for (const [f, nuevo] of cambios) writeFileSync(f, nuevo);
info("Version actualizada en los ficheros.");

const pasos = [
  // Solo ficheros YA versionados (-u): los nuevos sin seguimiento se paran
  // antes, en las comprobaciones.
  ["add", "-u", "--", ".", `:(exclude)${EXCLUIDO}`],
  ["commit", "-m", mensaje],
  ["tag", `v${version}`],
  // Un solo push ATOMICO: o suben main y el tag, o ninguno (antes, si fallaba
  // el segundo push, main quedaba con la version nueva y el tag sin subir).
  ["push", "--atomic", "origin", "main", `v${version}`],
];
for (const p of pasos) {
  info(`git ${p.join(" ")}`);
  const r = spawnSync("git", p, { stdio: "inherit" });
  if (r.status !== 0) fallo(`fallo en 'git ${p.join(" ")}'. Revisa el estado con git status.`);
}

console.log("");
info(`Publicado v${version}. El CI compila y sube PC + Android:`);
info("    https://github.com/puch18ou/Finanzas/actions");
