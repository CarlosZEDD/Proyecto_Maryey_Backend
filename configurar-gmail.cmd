@echo off
setlocal
cd /d "%~dp0"
echo 1. MARYEY con Docker Desktop
echo 2. MARYEY local con Node y PostgreSQL
choice /c 12 /n /m "Elige 1 o 2: "
if errorlevel 2 goto local
docker info >nul 2>&1 || goto fallo
docker run --rm -it -v "%CD%:/proyecto" -w /proyecto node:24-bookworm-slim node configurar-gmail.cjs docker || goto fallo
docker compose up -d --wait --wait-timeout 180 api web || goto fallo
docker compose exec -T api node dist/scripts/verificar-correo.js || goto fallo
goto fin
:local
node configurar-gmail.cjs local || goto fallo
cd backend
call npm run correo:verificar || goto fallo
echo Reinicia NestJS para que lea el archivo actualizado.
:fin
echo Abre Olvide mi contrasena con un correo registrado al que tengas acceso.
pause
exit /b 0
:fallo
echo Revisa el modo elegido y la configuracion. Para Docker inicia primero iniciar-docker.cmd.
echo En local debes haber hecho npm ci dentro de backend.
pause
exit /b 1
