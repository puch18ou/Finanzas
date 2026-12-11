# Prueba de cifrado en reposo con tauri-plugin-libsql

Rama `prueba/cifrado-libsql`. NO se fusiona con `main`: es una prueba acotada
para decidir si se adopta el cifrado (idea 10 del plan de diciembre de 2026).

## Que hace la rama

- Anade `tauri-plugin-libsql` 0.1.0 (Rust) y `tauri-plugin-libsql-api` 0.1.1
  (JS). El plugin se registra en `setup` con `base_path` = carpeta de config
  de la app; sin eso guarda las bases en el directorio actual del proceso (en
  Android `/`, no escribible).
- QUITA `tauri-plugin-sql` del lado Rust (ver "Hallazgo"). Por eso en esta
  rama el login no funciona: no importa, la prueba corre antes y aparte.
- `src/lib/db/encryption-probe.ts` + `EncryptionProbeRunner` (montado en
  `layout.tsx`): al arrancar, sobre un fichero NUEVO `prueba_cifrado.db` (no
  toca las bases reales) hace 6 pasos y ensena el resultado en un recuadro y en
  `prueba_cifrado_informe.json` (carpeta de config de la app).

## Resultado en el PC (Windows, 2026-12-11): TODO OK

| Paso | Resultado |
|---|---|
| Crear BD cifrada AES-256-CBC | OK |
| FK + las 36 migraciones reales | OK, foreign_keys=1 |
| Repositorios reales via proxy-driver (cuenta, movimiento, detector, backup) | OK |
| Cerrar y reabrir con la clave | OK, los datos siguen |
| Abrir SIN clave | falla: "file is not a database" (correcto) |
| Cabecera del fichero | ilegible, no es "SQLite format 3" |

El proxy-driver de Drizzle funciona sin cambios: el plugin tiene la misma API
`execute`/`select` que `@tauri-apps/plugin-sql`.

## Hallazgo: no puede convivir con tauri-plugin-sql

Con los dos plugins el enlazado falla (`LNK2005`, simbolos `sqlite3_*`
definidos dos veces): libsql trae su SQLite (SQLite3MultipleCiphers) y sqlx
trae otro (libsqlite3-sys). Adoptar el cifrado obliga a:

1. Sustituir `tauri-plugin-sql` en TODA la app, incluido el registro de
   usuarios (`_users.db`, AuthProvider).
2. Migrar las bases existentes de cada dispositivo: abrir la vieja en claro
   (libsql la lee sin clave) y pasar los datos a una nueva cifrada (p. ej. con
   el export/import del backup, que ya esta probado), con copia previa.
3. Gestionar la clave: derivarla del PIN del usuario (y que pasa al cambiar el
   PIN) o guardarla en el llavero del sistema. Clave perdida = datos perdidos.
4. Revisar que la sync, las copias `.json.gz` y la copia externa siguen
   saliendo en claro (habria que decidir si tambien se cifran).

## Android (2026-12-11): NO COMPILA -> se DESCARTA

1. Primero hubo que darle a cargo el cmake y ninja del SDK de Android y el NDK
   (`ANDROID_NDK_ROOT`), porque libsql compila SQLite3MultipleCiphers con
   cmake. Con eso el SQLite cifrado SI compila para aarch64.
2. Despues falla el propio plugin (tauri-plugin-libsql 0.1.0, la unica version
   publicada en crates.io): `mobile.rs` y `lib.rs` usan `crate::desktop::Config`,
   pero el modulo `desktop` solo existe con `#[cfg(desktop)]`:

   ```
   error[E0432]: unresolved import `crate::desktop` (src/mobile.rs:11)
   error[E0432]: unresolved import `desktop` (src/lib.rs:23)
   ```

   Su README ya avisa de que Android no esta probado.

Decision acordada con Pedro: si Android falla, se descarta. Arreglarlo exigiria
mantener un fork de un plugin 0.1.0 sin probar en movil, ademas de todo lo de
"Hallazgo". Si en el futuro sale una version que compile en Android, esta rama
y su autoprueba sirven para repetir la prueba en minutos.

Otras vias, para cuando se retome: `tauri-plugin-sql` con SQLCipher (feature
`bundled-sqlcipher` de sqlx/libsqlite3-sys) o cifrar solo el fichero de backup.
