@echo off
setlocal
cd /d "%~dp0"
echo Solo para una base de demostracion en Docker.
echo Se agregaran prendas, movimientos, ventas, clientes, cotizaciones y gastos ficticios.
echo Esto cambiara los indicadores de tu tienda.
choice /c SN /n /m "Cargar datos de ejemplo en la BD de Docker? S/N "
if errorlevel 2 exit /b 0
docker compose exec -T db psql -U postgres -d maryey -v ON_ERROR_STOP=1 < "database\ejemplo.sql"
if errorlevel 1 (
 echo No se pudo completar la carga. Revisa los mensajes y el estado de Docker.
 pause
 exit /b 1
)
echo Recarga la tienda para ver el catalogo y el grafico.
pause
