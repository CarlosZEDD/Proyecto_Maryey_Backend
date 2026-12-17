@echo off
setlocal
cd /d "%~dp0"
set "PUERTO="
docker compose ps
for /f "tokens=2 delims=:" %%P in ('docker compose port web 80') do set "PUERTO=%%P"
if not defined PUERTO exit /b 1
for %%R in (/ /api/productos /docs /docs/assets/scalar-1.88.1.js /openapi.json) do (
  curl.exe --fail --silent --show-error --max-time 20 -o NUL "http://127.0.0.1:%PUERTO%%%R" || exit /b 1
  echo OK %%R
)
echo Tienda en http://localhost:%PUERTO% y Scalar en http://localhost:%PUERTO%/docs
exit /b 0
