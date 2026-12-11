# Fixtures

## backup-v0.1.30.json

Copia de seguridad (formato v7) exportada con el codigo REAL de la v0.1.30,
con datos INVENTADOS (no hay datos personales). La usa
`tests/db/backup-roundtrip.real.test.ts` para comprobar que un backup de una
version antigua se sigue pudiendo restaurar.

Como se genero (por si hace falta otro de una version mas nueva):

1. `git worktree add --detach <carpeta temporal> v0.1.30` y un enlace
   (junction) de su `node_modules` al del proyecto.
2. En el worktree: separar `applyMigrations(db)` de `runMigrations()` en
   `src/lib/db/migrate.ts` (como en la version actual) y copiar
   `tests/helpers/real-db.ts` y `tests/helpers/sample-data.ts`.
3. Un test que haga `populateSample(db)`, `repos.backup.exportAll()`, fije
   `exportedAt` y escriba el JSON aqui.
4. Borrar primero el enlace de `node_modules` y despues el worktree.
