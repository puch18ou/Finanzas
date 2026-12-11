@echo off
rem dev.cmd - Arranca la app de escritorio en modo desarrollo (tauri dev, hot reload).
rem Uso:
rem     dev.cmd               arranca la app de escritorio (instala dependencias si faltan)
rem     dev.cmd web           solo el frontend Next en http://localhost:3000, sin Tauri
cd /d "%~dp0"

if not exist node_modules (
  echo [dev] Falta node_modules: instalando dependencias...
  call npm ci || exit /b 1
)

if /i "%~1"=="web" (
  call npm run dev
) else (
  call npm run tauri:dev
)
