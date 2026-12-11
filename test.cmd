@echo off
rem test.cmd - Comprobaciones antes de publicar: tipos, tests y lint.
rem Uso:
rem     test.cmd              typecheck + tests (lo mismo que mira el CI, menos el lint)
rem     test.cmd lint         ademas pasa el lint (ESLint)
rem     test.cmd live         ademas comprueba las fuentes reales de precios (FT, Frankfurter, Yahoo; necesita internet)
rem Se pueden combinar.
cd /d "%~dp0"

if not exist node_modules (
  echo [test] Falta node_modules: instalando dependencias...
  call npm ci || exit /b 1
)

set CON_LINT=0
set CON_LIVE=0
for %%A in (%*) do (
  if /i "%%~A"=="lint" set CON_LINT=1
  if /i "%%~A"=="live" set CON_LIVE=1
)

echo [test] Typecheck...
call npm run typecheck || goto :fallo
echo [test] Tests...
call npm test || goto :fallo
if "%CON_LINT%"=="1" (
  echo [test] Lint...
  call npm run lint || goto :fallo
)
if "%CON_LIVE%"=="1" (
  echo [test] Fuentes reales de precios...
  call npm run test:live || goto :fallo
)
echo.
echo [test] TODO OK
exit /b 0

:fallo
echo.
echo [test] FALLO: revisa el error de arriba.
exit /b 1
