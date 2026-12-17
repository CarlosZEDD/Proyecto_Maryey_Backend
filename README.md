# MARYEY | Tienda de moda

Proyecto individual de Backend · TAW-251. React con TypeScript, NestJS y PostgreSQL. Elige un modo de arranque. Cada modo usa una base independiente. Si ya usabas la versión anterior, comienza por la actualización.

## Cambios de esta entrega

El archivo **LEEME-PRIMERO.txt** resume el arranque en Windows. Si ya trabajabas con PostgreSQL en el puerto 5433 y necesitas ver esas mismas ventas, sigue la actualización local. Docker mantiene una base separada.

- **Ventas por canal.** En Resumen general, el gráfico interactivo suma pedidos de tienda y ventas de mostrador en estado Entregado. Se agrupa por fecha de registro en Bolivia. Elige los últimos 7 días, 30 días o 12 meses, incluido el intervalo actual. Las fechas sin operaciones figuran en cero. El promedio se calcula dividiendo el total entre las operaciones entregadas. Pulsa una barra para ver el desglose. Este selector es independiente de Hoy, Este mes e Histórico en las tarjetas de resultados.
- **Paginación.** Se muestran hasta 15 filas o prendas por página. El catálogo, productos, inventario, selección de prendas, pedidos, ventas, mis pedidos, cuentas, costos y gastos usan los datos cargados en React. Los historiales de cotizaciones, movimientos y accesos solicitan la página a PostgreSQL. Las listas cortas de Resumen muestran las últimas cinco operaciones y hasta cinco alertas. El carrito conserva todas las líneas elegidas y los informes usan el conjunto completo.
- **Cotizaciones.** En Cotizaciones registradas usa una fecha exacta, una parte del nombre del cliente o el nombre del empleado o administrador. Los filtros se combinan, ignoran mayúsculas y tildes y vuelven a la primera página. El botón Limpiar filtros restablece el historial.
- **Scalar.** El botón API Scalar del administrador abre la documentación. El frontend y el visor de Scalar se sirven desde el proyecto después de la instalación. El archivo en `backend/scalar` es el paquete oficial de navegador de @scalar/api-reference 1.88.1, con licencia MIT incluida.

### Probar la API desde Scalar

1. Abre [Scalar con Docker](http://localhost:8080/docs) o [Scalar en local](http://localhost:3000/docs). El contrato JSON está en `/openapi.json` en el mismo servidor.
2. En Autenticación, ejecuta `GET /api/auth/captcha`. Copia el valor de `imagen` completo, desde `data:image`, sin comillas, a la barra de direcciones de una pestaña nueva. Lee los cinco caracteres.
3. En `POST /api/auth/login` introduce tu correo, contraseña, el valor de `reto` y los caracteres en `respuesta`. Un CAPTCHA solo sirve para un intento y dura tres minutos.
4. Copia el campo `token` de la respuesta en Authentication, tipo Bearer, sin agregar la palabra Bearer. El inicio de sesión del frontend es independiente del de Scalar.
5. Prueba `GET /api/reportes/tendencia?periodo=7d` y `GET /api/cotizaciones?pagina=1&responsable=empleado`. El parámetro `pagina` habilita la respuesta con `items`, `total`, `pagina` y `porPagina` en los tres historiales paginados. Sin página se conserva el contrato de listas anterior. Al terminar usa `POST /api/auth/logout`.

Las acciones de escritura en Scalar modifican la base conectada. Usa una instalación de demostración para la exposición.

## Actualizar desde Finanzas, Actualizado o Final

Este paquete contiene la misma aplicación con los cambios ya integrados. No necesitas copiar clases por separado. Para continuar con tu PostgreSQL local en Windows, sigue únicamente estos pasos.

1. Detén la API y React con Ctrl+C en sus terminales. Respalda la base desde pgAdmin y conserva tu carpeta anterior. Extrae el ZIP en otra ubicación y abre la nueva carpeta MARYEY en VS Code.
2. Copia el archivo de conexión `backend/.env` de tu carpeta anterior a la nueva en la misma ruta. Mantén el mismo DATABASE_URL, incluido el puerto (por ejemplo, 5433). Si habías configurado `frontend/.env`, cópialo también. Combina las fotos de `backend/uploads` con las anteriores.
3. En una terminal abierta en MARYEY ejecuta estas órdenes. La migración actualiza tu base existente. Omite el seed cuando ya tengas tus datos.

~~~powershell
cd backend
npm ci
npm run migrate
npm run build
npm start
~~~

4. Abre otra terminal en MARYEY y deja la primera en ejecución.

~~~powershell
cd frontend
npm ci
npm run dev
~~~

5. Abre [la tienda](http://localhost:5173), ingresa con tu cuenta anterior y comprueba el resumen y las existencias. Si el navegador conservó una sesión abierta, vuelve a ingresar. La siguiente vez solo necesitas iniciar ambos servicios con `npm start` en backend y `npm run dev` en frontend cuando el código del servidor siga igual.

Si usabas Docker Compose, reutiliza el archivo de configuración de la raíz, el mismo nombre de proyecto de Compose y sus volúmenes. Sigue la sección 2. El contenedor de la API ejecuta la migración al arrancar. Evita eliminar los volúmenes.

### Qué ocurre con el historial

Los pedidos anteriores conservan sus importes y se consideran pedidos de tienda. Al actualizar, se completa la ficha de cada línea antigua con el nombre, color, talla y ruta de imagen disponibles en el catálogo en ese momento. A partir de la actualización se guarda esa ficha al registrar cada operación. Conserva los archivos de fotos para que se puedan mostrar en el historial.

## Cómo usar las tarjetas de ventas y ganancias

Ingresa como administrador y abre **Resumen general**. La primera fila muestra los resultados de Hoy, Este mes o Histórico. Se inicia en Histórico. La segunda fila mantiene los recuentos de todos los pedidos, las ventas directas y las existencias actuales. Al pulsar Total de ventas se despliega el cálculo.

### Primera configuración si ya tenías prendas y pedidos

1. En **Costos y gastos → Inventario**, anota cuánto te cuesta adquirir una unidad de cada prenda. Pulsa Guardar en cada fila. También puedes ingresar este dato desde Nuevo producto o Inventario → Editar. Solo un administrador puede ver y cambiar estos costos.
2. En **Ventas sin costo**, revisa las ventas entregadas que no tenían costo al registrarse. Usa el costo por unidad de esa operación. Verifica el nombre, la fecha y el número antes de confirmar. Una vez confirmado queda fijo. Si desconoces un costo, déjalo pendiente. El valor cero indica que realmente fue gratuito.
3. En **Gastos**, registra el concepto, la fecha y el importe en bolivianos. Por ejemplo, anota un gasto de transporte pagado por la tienda. Evita volver a incluir la compra de prendas, que ya se contabiliza en el costo de ventas. Si cometiste un error, anula el registro e ingresa el importe correcto.
4. Al salir del formulario las tarjetas se actualizan. Usa **Actualizar** si otra persona ha registrado operaciones desde otra sesión.

| Indicador | Cálculo |
|---|---|
| Total de ventas | Suma de los pedidos entregados y las ventas directas. Se excluyen cotizaciones, pedidos abiertos y cancelados. |
| Costo de ventas | Suma del costo unitario guardado en cada línea multiplicado por la cantidad vendida. |
| Utilidad bruta | Total de ventas menos costo de ventas. |
| Margen bruto | Utilidad bruta dividida entre ventas, por 100. Sin ventas, el porcentaje queda sin definir. |
| Ganancia estimada | Utilidad bruta menos los gastos registrados vigentes del período. Si es negativa se indica Pérdida estimada. |
| Costo de inventario | Suma del costo unitario actual por las unidades disponibles de cada referencia activa. La cifra inferior muestra su valor al precio de venta. |

**Ejemplo comprobado.** Una venta de Bs 670 con un costo de Bs 372 genera Bs 298 de utilidad bruta y un margen del 44,48 %. Con Bs 38 de gastos, la ganancia estimada queda en Bs 260. Estas cifras son de prueba.

Los filtros de resultados usan la fecha de registro de la operación, como el reporte de ventas, y la fecha indicada en cada gasto. Se usa la hora de La Paz. El stock disponible cambia al confirmar el pedido, aunque el ingreso recién cuenta al marcarlo Entregado. Una cancelación devuelve las unidades.

Los cambios de costo se aplican a las existencias actuales y las nuevas operaciones. El costo se fija en el detalle al crear el pedido o la venta directa. El sistema utiliza el costo unitario informado por el administrador para la referencia, sin separar lotes de compra. Las ganancias son estimadas porque solo consideran los gastos ingresados.

Al actualizar una base anterior, el sistema mantiene los costos desconocidos como pendientes. La tarjeta de inventario queda pendiente si falta el costo de alguna referencia con stock. La utilidad y la ganancia quedan pendientes si falta el costo de alguna venta entregada del período. Los datos de ejemplo para una base vacía incluyen costos ficticios. La migración no asigna esos valores a tu catálogo anterior.

El empleado conserva los controles de venta y de inventario y puede consultar el importe total vendido. La API de costos, gastos y utilidad solo permite el rol administrador. El catálogo público y los comprobantes de cliente no incluyen el costo de compra.

### Dónde encontrar cada cambio

| Pantalla | Uso |
|---|---|
| Resumen general | Consulta la cantidad de pedidos de tienda de cualquier estado y cuántos faltan por entregar. Las ventas directas tienen su propio contador e importe. Pulsa Actualizar para ver cambios de otras sesiones. |
| Venta directa | Un empleado o administrador selecciona las prendas, define cantidades y confirma la venta. Si omite el nombre, se registra como Cliente de mostrador. La entrega se registra al instante y se descuenta el stock. |
| Movimientos de stock | Elige Entrada o Salida, prenda, cantidad y motivo o destino. Revisa el saldo antes de confirmar. El historial muestra los 150 movimientos más recientes con fecha y responsable. Un traslado queda registrado como salida y no genera una venta. |
| Productos | Usa Ver para abrir la ficha. En Productos e Inventario puedes descargar el PDF de todas las prendas o elegir una categoría. El buscador filtra la pantalla y el selector de categoría determina el contenido del PDF. |
| Inventario | Ver y Editar están disponibles para personal de tienda. El administrador puede eliminar una prenda de forma lógica. Ajusta las existencias mediante Movimientos de stock. |
| Pedidos y ventas | Filtra por canal, consulta la vista previa con fotos y descarga la nota PDF. Al cancelar un pedido abierto se devuelven las unidades al stock. |
| Cotizaciones | Selecciona varias prendas para un mismo cliente. Un clic repetido agrega otra unidad. Ajusta cantidades, retira líneas y guarda. La cotización tiene vigencia de siete días y no reserva existencias. Abre Vista previa desde Cotizaciones registradas. |
| Usuarios | El administrador abre Nuevo usuario para registrar un cliente, empleado o administrador. Desactivar deja la cuenta Inactiva y permite reactivarla. Eliminar revoca el acceso y la oculta conservando su historial y el correo reservado. |
| Mis pedidos | Cada cliente puede abrir sus propios pedidos y revisar las fotos, tallas, colores, cantidades, subtotales y total antes de descargar el PDF. |

## 1. Instalación local en Windows

Usa Node.js 24, npm y PostgreSQL. Descomprime en una carpeta nueva. Guarda una copia de seguridad de tu base y conserva tu carpeta anterior de fotos. Abre PowerShell en la raíz de MARYEY.

~~~powershell
node configurar.cjs
cd backend
npm ci
notepad .env
~~~

Edita DATABASE_URL. Se propone el puerto 5433 que usabas en el proyecto. Sustituye TU_CLAVE por tu clave de PostgreSQL. Si tiene caracteres reservados, codifícalos para URL. Verifica que el nombre de la base sea el correcto. El script genera un nuevo JWT_SECRET y deja intactos los archivos de configuración que ya existan. Vuelve a iniciar sesión tras la actualización.

~~~dotenv
DATABASE_URL=postgresql://postgres:TU_CLAVE@localhost:5433/maryey
FRONTEND_URL=http://localhost:5173
~~~

Si partes de cero, crea una base vacía llamada maryey en pgAdmin. Si ya tienes la base anterior, conserva sus tablas. Copia las fotos que falten de tu antiguo backend/uploads al nuevo, sin reemplazar archivos existentes. La siguiente orden crea el esquema base únicamente si falta usuarios y aplica las migraciones de seguridad, operaciones y finanzas sin borrar el catálogo.

~~~powershell
npm run migrate
~~~

Solo para una instalación de demostración nueva ejecuta `npm run seed`. Agrega las tres cuentas de ejemplo si faltan y seis prendas si productos está vacía. No restablece contraseñas existentes. Para iniciar la API ejecuta en backend lo siguiente.

~~~powershell
npm run build
npm start
~~~

En una segunda terminal desde la raíz ejecuta lo siguiente.

~~~powershell
cd frontend
npm ci
npm run dev
~~~

Abre http://localhost:5173 y http://localhost:3000/docs para Scalar. El esquema está en http://localhost:3000/openapi.json. El frontend usa http://localhost:3000 por defecto. Para otro puerto configura VITE_API_URL en frontend/.env y actualiza PORT en backend/.env. Ante ECONNREFUSED revisa servicio, puerto y base. Si cambias código del backend, recompila y reinicia o usa npm run dev.

## 2. Docker Desktop

Utiliza Docker Desktop con el motor de contenedores Linux y Compose v2 actualizado. En Windows, abre Docker Desktop y ejecuta **iniciar-docker.cmd** desde la carpeta extraída. Si falta Node local, el asistente utiliza una imagen de Node 24 para generar las claves de esta instalación. Desde PowerShell puedes ejecutar `.\iniciar-docker.cmd` para ver los mensajes.

Si ya usabas Compose, conserva el `.env` de la raíz con las claves originales y el nombre del proyecto. Compose usa ese nombre para encontrar los volúmenes. Con un nombre distinto puedes indicar `docker compose -p NOMBRE_ANTERIOR` en las órdenes correspondientes. Conserva también las fotos y tu copia de seguridad. Si partías del modo local, tu base en pgAdmin permanece independiente.

### Arranque manual desde la raíz con Node 24

~~~powershell
node configurar.cjs
docker compose config --quiet
docker compose up -d --build --wait --wait-timeout 180
docker compose ps
.\comprobar-docker.cmd
~~~

En Linux o macOS utiliza las primeras cuatro órdenes y comprueba los enlaces siguientes desde el navegador.

| Servicio | Dirección predeterminada |
|---|---|
| Tienda | [localhost:8080](http://localhost:8080) |
| Catálogo JSON | [localhost:8080/api/productos](http://localhost:8080/api/productos) |
| Scalar | [localhost:8080/docs](http://localhost:8080/docs) |
| Contrato OpenAPI | [localhost:8080/openapi.json](http://localhost:8080/openapi.json) |

PostgreSQL 16 atiende a NestJS dentro de la red de Compose. La API espera a que la BD responda, aplica las cuatro migraciones y ejecuta el seed si `SEED_DEMO=true`. Nginx sirve React y reenvía las peticiones de API, fotos y documentación. Los volúmenes `datos` y `fotos` conservan la base y las imágenes. El único puerto publicado se vincula a la interfaz local de tu equipo. Las credenciales se leen desde el `.env` de la raíz.

### Datos para una demostración

El seed carga seis referencias en un catálogo vacío. Para ver la paginación y los indicadores con datos adicionales, usa **cargar-ejemplo.cmd** únicamente en una BD de demostración. Confirma la carga y recarga la tienda. El script `database/ejemplo.sql` es el mismo conjunto de datos de la versión Finanzas. Conserva una marca de auditoría para evitar repeticiones. Añade 24 referencias, 60 operaciones y 12 cotizaciones con sus detalles, entre otros registros. Los importes se suman a los reportes. En el modo local puedes abrir el mismo SQL en pgAdmin y ejecutarlo en la base de prueba después de las migraciones y el seed.

### Diagnóstico y parada

- Si el motor no responde, abre Docker Desktop y comprueba `docker info` y `docker compose version`.
- Si el puerto está ocupado, cambia `WEB_PORT=8080` por `WEB_PORT=8082` en `.env`, guarda y vuelve a ejecutar el iniciador. Los enlaces de correo se ajustan al puerto salvo que hayas definido manualmente `FRONTEND_URL`.
- Si un contenedor queda en estado de error ejecuta `docker compose ps -a` y `docker compose logs --tail 60 db api web`. Si falla la contraseña de PostgreSQL al reutilizar un volumen recupera la clave del `.env` original.
- Después de modificar el backend con el proyecto iniciado, usa `docker compose up -d --build --wait` para reconstruir. Para detener usa `docker compose stop` o **detener-docker.cmd**. Para volver a arrancar usa `docker compose start`. Evita `down -v` porque borra los volúmenes.
- Los datos persisten también al ejecutar `docker compose down` seguido del arranque habitual, siempre que conserves las claves y el nombre del proyecto.

## 3. Kubernetes local con Minikube

Usa Docker Desktop, Node 24, kubectl, Minikube y almacenamiento dinámico habilitado. El script usa el contexto minikube y el namespace maryey. En PowerShell desde la raíz ejecuta estas líneas.

~~~powershell
minikube start --driver=docker
kubectl config current-context
.\k8s\instalar.ps1
~~~

Deja la terminal abierta y visita http://localhost:8081. Para demostrar los recursos usa otra terminal.

~~~powershell
kubectl -n maryey get deployments,pods,svc,pvc
kubectl -n maryey logs deployment/api
kubectl -n maryey describe deployment web
~~~

Si PowerShell restringe scripts usa estos comandos manuales para la primera instalación en el contexto minikube.

~~~powershell
node configurar.cjs
docker compose build
minikube image load maryey-api:1
minikube image load maryey-web:1
kubectl create namespace maryey
kubectl -n maryey create secret generic maryey-claves --from-env-file=.env
kubectl -n maryey apply -f k8s/maryey.yaml
kubectl -n maryey rollout status deployment/api --timeout=240s
kubectl -n maryey rollout status deployment/web --timeout=240s
kubectl -n maryey port-forward service/web 8081:80
~~~

Se usan tres Deployments, tres Services, dos PVC y un Secret. El initContainer de api comprueba la disponibilidad de PostgreSQL. Si reconstruyes imágenes con la misma etiqueta, vuelve a cargarlas en Minikube y ejecuta `kubectl -n maryey rollout restart deployment/api deployment/web`. Si el puerto se cierra vuelve a ejecutar port-forward. Para detener el entorno local usa `minikube stop`.

## Cuentas de demostración

| Rol | Correo | Contraseña | Acceso |
|---|---|---|---|
| Administrador | admin@maryey.com | Admin123! | Catálogo, bajas, cuentas, accesos, pedidos, cotizaciones y reportes |
| Empleado | empleado@maryey.com | Empleado123! | Productos, inventario, cotizaciones y pedidos. La API también autoriza reportes comerciales |
| Cliente | cliente@maryey.com | Cliente123! | Tienda, compras, pedidos propios y notas PDF |

Estas cuentas son exclusivamente de demostración privada. Antes de publicar deshabilita el seed, retira las cuentas de prueba, utiliza secretos propios y configura HTTPS y un remitente verificado.

## Recuperación por correo

El proyecto incluye envío SMTP con TLS usando Nodemailer y conserva la integración HTTPS de Brevo. El administrador configura un solo remitente. Cada persona solicita el enlace usando la dirección con la que se registró. No se incluyen claves de envío. Sin configuración válida, el sistema avisa que falta configurar el servicio.

### Asistente de Gmail en Windows

1. Elige la cuenta desde la que deseas enviar los mensajes. Activa la verificación en dos pasos y crea una [contraseña de aplicación de Google](https://myaccount.google.com/apppasswords) para MARYEY. Algunas cuentas institucionales restringen esta opción. Consulta la [ayuda de Google](https://support.google.com/accounts/answer/185833?hl=es).
2. Inicia el proyecto. Ejecuta **configurar-gmail.cmd**, elige 1 para Docker o 2 para local. Escribe el correo del remitente y la contraseña de aplicación de 16 caracteres. El asistente oculta el valor mientras escribes y conserva el resto de tu configuración. Nunca introduzcas tu contraseña habitual de Google.
3. En Docker el asistente vuelve a aplicar la configuración y verifica la conexión. En local reinicia NestJS después de la verificación. Un resultado correcto indica que el servidor acepta la conexión y las credenciales. La prueba de recepción se hace con el siguiente paso.
4. Registra una cuenta de cliente con un correo que puedas consultar. En Mi cuenta abre Olvidé mi contraseña, introduce ese correo y resuelve el CAPTCHA. Revisa la bandeja de entrada y spam. Abre el enlace en el equipo donde corre la tienda si la dirección comienza por localhost. Escribe la contraseña nueva dos veces y entra de nuevo.
5. El enlace dura 15 minutos y admite un solo uso. Se guarda un hash del token y al cambiar la clave se revocan las sesiones y se reinician los intentos. Deja pasar un minuto entre solicitudes. Una respuesta genérica evita revelar qué direcciones están registradas.

### Configuración manual de correo

Usa `.env` en la raíz para Docker o `backend/.env` para ejecución local. Actualiza las líneas existentes, incluso si tu versión anterior usaba `RECOVERY_MODE=console`. Conserva las demás variables. Configura el correo exclusivamente en el servidor. Mantén los archivos de configuración en privado y fuera del ZIP que compartas.

~~~dotenv
RECOVERY_MODE=smtp
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=tu_cuenta@gmail.com
SMTP_PASS=CONTRASENA_DE_APLICACION
MAIL_FROM=tu_cuenta@gmail.com
~~~

En SMTP el puerto 465 usa TLS desde la conexión. Para otro proveedor con STARTTLS puedes indicar el servidor y el puerto 587. Configura `MAIL_FROM` con un remitente autorizado. Para Brevo configura en cambio `RECOVERY_MODE=brevo`, `BREVO_API_KEY` y `MAIL_FROM` con el remitente verificado. Si el sistema se publica, define `FRONTEND_URL` con el origen HTTPS de la tienda, sin ruta ni fragmento. Para el desarrollo local conserva `http://localhost:5173`. En Docker local se calcula con WEB_PORT.

Después de cambiar el archivo en Docker, ejecuta desde la raíz estas dos órdenes.

~~~powershell
docker compose up -d --wait api web
docker compose exec -T api node dist/scripts/verificar-correo.js
~~~

En el modo local usa `npm run correo:verificar` dentro de backend y reinicia NestJS. Para el modo Minikube las variables se leen del Secret `maryey-claves` creado en la primera instalación. Actualiza las claves de correo del Secret si ya existía y reinicia el Deployment api. Conserva los valores originales de JWT_SECRET y POSTGRES_PASSWORD.

Si el correo no llega, comprueba el destinatario, el CAPTCHA, la carpeta de spam y el verificador. Si el proveedor rechaza la entrega, el servidor invalida el enlace fallido y registra el error sin mostrar el token. Revisa los registros locales o `docker compose logs --tail 30 api`. El remitente necesita permiso de envío. Las cuentas de demostración no proporcionan buzones personales.

## Guion breve para la defensa

1. En Colección agrega dos prendas y repite una. El carrito queda fijo a la derecha en escritorio. Hasta 900 px de ancho se ancla abajo. Puedes cambiar cantidades, quitar una línea o vaciarlo. Comprueba el subtotal. La bolsa se mantiene en memoria durante la navegación y se limpia al recargar o salir.
2. En Mi cuenta muestra el indicador. Una clave débil queda bloqueada. El nivel intermedio exige 8 caracteres y 3 grupos. El fuerte exige 12 y los 4 grupos. Se valida también en NestJS y se guarda un hash bcrypt de coste 12. El registro público siempre asigna el rol cliente.
3. Resuelve el CAPTCHA de cinco caracteres antes de ingresar. Dura tres minutos y se consume al usarlo. Para probar el bloqueo usa la cuenta cliente con tres contraseñas equivocadas y un CAPTCHA válido en cada intento. Espera cinco minutos o demuestra el cambio de contraseña. El contador está en PostgreSQL.
4. Confirma una compra. El servidor recalcula precios y verifica stock dentro de una transacción. Descarga la nota desde Mis pedidos y pulsa Cerrar sesión. El JWT dura hasta 8 horas. Cerrar sesión invalida la sesión en el servidor. Cerrar la pestaña sin pulsar el botón no genera una salida explícita.
5. Como administrador abre Usuarios y baja a Registro de accesos. Filtra por usuario, evento y fechas. Muestra IP, navegador y hora boliviana. En contenedores locales puede figurar la IP de la red virtual.
6. En Productos crea una prenda con foto JPG, PNG o WebP de hasta 3 MB. Usa precio positivo, stock entero, categoría, talla y color. Abre Ver para revisar la ficha. En Inventario edita la prenda y elimina la de prueba. El backend establece activo en falso y registra eliminado_en. Para conservar el historial se maneja una combinación de talla y color por producto. Registra combinaciones adicionales como productos distintos.
7. En Pedidos y ventas marca un pedido como Entregado. En Reportes muestra las barras de unidades por categoría y descarga el PDF por día, mes o año. El período corresponde a la creación del pedido. El total del PDF suma únicamente entregados. El gráfico refleja el stock actual.
8. Cotiza dos prendas, repite una y abre la vista previa. Comprueba que el stock se mantiene. Registra una venta directa y verifica el nuevo contador y la salida automática. Haz una entrada por reposición y una salida por traslado con sus respectivos motivos.
9. En Usuarios pulsa Nuevo usuario, registra un empleado y comprueba la desactivación, la reactivación y la baja lógica. Usa una cuenta creada exclusivamente para esta demostración.
10. Enseña los contenedores o pods con los comandos anteriores. Muestra el catálogo y una foto subida después de reiniciar el servicio.

~~~sql
SELECT id,nombre,activo,eliminado_en FROM productos ORDER BY id DESC LIMIT 10;
SELECT u.email,l.evento,l.ip,l.browser,l.fecha_hora AT TIME ZONE 'America/La_Paz' AS fecha_local
FROM log_acceso l JOIN usuarios u ON u.id=l.usuario_id ORDER BY l.id DESC LIMIT 15;
~~~

## Archivos clave

| Parte | Ruta |
|---|---|
| Datos y migración | database/01_schema.sql, database/02_seguridad.sql, database/03_operaciones.sql, database/04_finanzas.sql, backend/scripts/migrate.cjs |
| Gráfico | frontend/src/components/admin/Tendencia.tsx y backend/src/reports/reports.controller.ts |
| Filtros y paginación | frontend/src/components/Paginacion.tsx, frontend/src/components/admin/HistorialCotizaciones.tsx, backend/src/database/pagina.ts y backend/src/quotes/ |
| Scalar | backend/src/documentacion.ts y backend/src/main.ts |
| Entrega por correo | backend/src/auth/correo.ts y backend/scripts/verificar-correo.ts |
| Tarjetas y costos | frontend/src/components/admin/Finanzas.tsx, frontend/src/components/admin/GestionFinanciera.tsx, frontend/src/styles/finanzas.css |
| Consultas financieras y permisos | backend/src/reports/finanzas.controller.ts |
| Conexión y transacciones | backend/src/database/database.service.ts |
| JWT, bloqueo, CAPTCHA, recuperación y log | backend/src/auth/ |
| CRUD y fotos | backend/src/products/ |
| Ventas y reportes | backend/src/orders/, backend/src/quotes/, backend/src/reports/ |
| Inicio y vistas previas | frontend/src/pages/Home.tsx, frontend/src/components/Vista.tsx |
| Carrito | frontend/src/context/AppContext.tsx, frontend/src/components/CartDrawer.tsx |
| Panel y filtros | frontend/src/pages/Dashboard.tsx, frontend/src/components/admin/, frontend/src/components/Accesos.tsx |
| Colores y diseño | frontend/src/styles/tienda.css, frontend/src/styles/panel.css, frontend/src/styles/improvements.css, variables --maryey-accent y --maryey-accent-dark |
| Despliegue | compose.yaml, backend/Dockerfile, frontend/Dockerfile, frontend/nginx.conf, k8s/ |

Se conservó el acceso SQL con pg del proyecto original. Se aplicaron DTO, validaciones, controladores, servicios y guardias de NestJS. El CAPTCHA se genera en el servidor con svg-captcha y funciona sin claves externas. Los ejemplos de fotos proceden de las URL de Unsplash del proyecto original, con copias en frontend/public/fotos. Las tipografías DM Sans e Instrument Serif y sus licencias se encuentran en frontend/public/fuentes.

## Repetir la prueba de integración

Usa una base vacía exclusiva llamada maryey_test. La prueba crea cuentas, pedidos, fotos y productos en ella. En una terminal nueva dentro de backend, ajusta la URL de prueba. Cierra esa terminal al terminar.

~~~powershell
$env:TEST_DATABASE_URL='postgresql://postgres:TU_CLAVE@localhost:5433/maryey_test'
$env:DATABASE_URL=$env:TEST_DATABASE_URL
npm run migrate
npm run seed
npm test
~~~

La prueba inicia NestJS en un puerto temporal, observa el CAPTCHA generado dentro del proceso de prueba, simula la entrega del correo y adelanta el vencimiento del bloqueo en la base de pruebas. Verifica respuestas HTTP, stock, permisos, baja lógica, firma de PDF, accesos y revocación. La carpeta evidencias conserva las capturas de las versiones anteriores. Las verificaciones de esta entrega están en evidencias/validacion-actual.txt.
