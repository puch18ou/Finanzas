@echo off
rem release.cmd - Publica una version nueva (PC + Android) con un solo comando.
rem Antes: anade ARRIBA en src\lib\help\changelog.ts la entrada de la version nueva.
rem Uso:
rem     release.cmd 0.1.35            comprueba, pasa typecheck+tests+lint, pide confirmacion y publica (commit, tag y push)
rem     release.cmd 0.1.35 --dry      solo muestra lo que cambiaria, sin tocar nada
rem     release.cmd 0.1.35 "texto"    publica usando "v0.1.35: texto" como mensaje del commit
cd /d "%~dp0"

if "%~1"=="" (
  echo Falta la version. Ejemplo:  release.cmd 0.1.35 --dry
  exit /b 1
)

if not exist node_modules (
  echo [release] Falta node_modules: instalando dependencias...
  call npm ci || exit /b 1
)

node scripts\release.mjs %*
exit /b %ERRORLEVEL%
