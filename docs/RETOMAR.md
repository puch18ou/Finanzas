# Retomar el proyecto

Guia corta para volver a coger el hilo tras unos dias parado. El detalle de la
arquitectura esta en `ARQUITECTURA.md` y la lista de funciones en `README.md`.

## 1. Arrancar

```
dev.cmd          app de escritorio con hot reload (instala dependencias si faltan)
dev.cmd web      solo el frontend en http://localhost:3000, sin Tauri
```

- Requisitos: Node 20+, Rust stable y, en Windows, Visual Studio Build Tools
  con "Desktop development with C++".
- Los datos viven en `%APPDATA%\personal.finanzas.app\`: `_users.db` y un
  `user_<id>.db` por usuario. Las copias automaticas van a `backups\<id>\`.
- Antes de tocar el esquema de la BD, haz una copia: Ajustes > Exportar JSON.

## 2. Probar

```
test.cmd         typecheck + tests
test.cmd lint    ademas el lint (lo mismo que mira el CI)
test.cmd live    ademas comprueba las fuentes reales de precios (internet)
```

- Los tests viven en `tests/` (Vitest): dominio puro, servicios y sync.
  Los de `tests/db/` usan SQLite REAL en memoria (`tests/helpers/real-db.ts`)
  con las migraciones y las FK activadas: ahi se ven los fallos de claves
  ajenas y de backup que el motor en memoria no detecta.
- El CI (`.github/workflows/check.yml`) pasa typecheck, tests y lint en cada
  push. Si se pone en rojo, no se puede publicar.
- Fuentes externas: `.github/workflows/sources.yml` lanza cada lunes los
  tests de `tests/live/` (FT, Frankfurter y Yahoo, con las funciones reales
  de la app). Si algo falla, abre un issue en GitHub. FT es scraping: es lo
  que antes se rompe.
- El lint tiene ~40 avisos de las reglas nuevas del React Compiler
  (setState dentro de efectos, etc.). Son avisos, no errores: se pueden ir
  limpiando poco a poco.

## 3. Publicar una version

1. Anade ARRIBA en `src/lib/help/changelog.ts` la entrada de la version nueva
   (version, fecha `AAAA-MM` y cambios en frases cortas).
2. Prueba en seco y luego publica:

```
release.cmd 0.1.35 --dry     muestra lo que haria, sin tocar nada
release.cmd 0.1.35           comprueba, pasa typecheck+tests+lint, pide "si" y publica
```

`release.cmd` sube la version en `package.json`, `package-lock.json`,
`tauri.conf.json`, `Cargo.toml` y `Cargo.lock`, hace commit de todo (menos
`.claude/settings.json`), crea el tag `vX.Y.Z` y hace push.

El tag dispara `.github/workflows/release.yml`:

| Job | Que hace |
|---|---|
| check | typecheck + tests + lint; si falla, no se publica nada |
| desktop | compila y firma el instalador de Windows y genera `latest.json` |
| android | compila y firma el APK y lo adjunta a la release |
| verify | comprueba que la release tiene instalador, `latest.json` y APK firmado |

Si `verify` sale en rojo, la release esta a medias. No la borres si ya tiene
`latest.json`: el actualizador del PC ya la estara usando. Publica una version
nueva con el arreglo.

- Claves de firma: fuera del repo, en `C:\Users\punki\.tauri\` (updater de PC
  y keystore de Android). Sin ellas no se pueden firmar actualizaciones que
  se instalen encima. En GitHub estan como secrets del repo.
- El PC se actualiza solo al arrancar. El movil avisa al abrir la app y
  descarga el APK dentro.

## 4. Movil (Android)

- Build local autonomo (arm64):
  `npx tauri android build --debug --target aarch64 --apk`
  con `NDK_HOME`, `JAVA_HOME` y `ANDROID_HOME` apuntando al SDK de Android
  Studio. `tauri android dev` se cuelga: usar el build.
- Instalar: `adb install -r src-tauri\gen\android\app\build\outputs\apk\universal\debug\app-universal-debug.apk`.
- `src-tauri/gen/android` SI esta en el repo (permisos, firma y las
  Activities de Kotlin para instalar el APK y compartir).

## 5. Dependencias

Dependabot (`.github/dependabot.yml`) abre una vez al mes PRs agrupados para
las acciones de GitHub, npm (Tauri aparte) y Cargo. Cada PR pasa el CI de
comprobacion. Si toca Cargo, compila en local para regenerar `Cargo.lock`
antes de fusionar.

## 6. Que esta abierto

Plan de mejoras de diciembre de 2026: las tres fases estan HECHAS en `main`
(salvo el cifrado), pendientes de publicar como 0.1.35.

- **Cierre de mes:** hecha la tabla de conciliacion (Cuentas > Cierre de mes).
  Falta el resumen del mes (ingresos, gastos, ahorro, presupuestos pasados).
- **Cifrado en reposo:** probado con `tauri-plugin-libsql` en la rama
  `prueba/cifrado-libsql` y DESCARTADO: va en el PC pero no compila en
  Android y no puede convivir con `tauri-plugin-sql`. Detalle en
  `docs/PRUEBA_CIFRADO.md` de esa rama.
- **Versiones de Tauri:** los paquetes npm `@tauri-apps/*` deben ir en la
  misma version mayor.menor que sus crates (`Cargo.lock`) o `tauri build`
  falla. Lo comprueba `scripts/check-tauri-versions.mjs` en el CI. Ojo con los
  PR de Dependabot que suban solo un lado.

Bug conocido: la cuenta remunerada puede duplicar aportaciones periodicas.
`generatePeriodicContributions` deduplica por regla y no por inversion y
periodo: si hay DOS reglas activas para la misma inversion, cada una genera
su aportacion (lo reproduce `tests/db/anomalies.real.test.ts`). El detector
de anomalias avisa al abrir la app y lo detalla en Ajustes > Salud.

## 7. Lanzadores

| Lanzador | Para que |
|---|---|
| `dev.cmd` | arrancar la app en desarrollo |
| `test.cmd` | typecheck + tests (+ lint) |
| `release.cmd` | publicar una version |
