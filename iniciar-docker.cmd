@echo off
setlocal
cd /d "%~dp0"
docker info >nul 2>&1 || goto motor
docker compose version || goto fallo
where node >nul 2>&1
if errorlevel 1 (
  docker run --rm -v "%CD%:/proyecto" -w /proyecto node:24-bookworm-slim node configurar.cjs || goto fallo
) else (
  node configurar.cjs || goto fallo
)
docker compose config --quiet || goto fallo
docker compose up --build -d --wait --wait-timeout 180 || goto fallo
call comprobar-docker.cmd || goto fallo
for /f "tokens=2 delims=:" %%P in ('docker compose port web 80') do start "" "http://localhost:%%P"
exit /b 0
:motor
echo Abre Docker Desktop en modo de contenedores Linux y espera a que inicie el motor.
pause
exit /b 1
:fallo
docker compose ps -a
docker compose logs --tail 30 api web db
echo Revisa el archivo .env, la disponibilidad del puerto y la conexion a Internet durante la compilacion.
pause
exit /b 1
