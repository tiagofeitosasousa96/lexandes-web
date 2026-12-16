# LexAndes — demostración jurídica v5 (refuerzo de seguridad y estabilidad)

Global Smart Solutions · Tiago Feitosa Sousa · revisión técnica independiente para posible evaluación futura.

**Marca ficticia, entorno de prueba.** No es un estudio jurídico real, no presta asesoría, no recibe pagos y no representa una colaboración comercial confirmada. Se conserva el diseño de v2 y se sustituye la agenda en memoria por un servicio de reservas verificable.

## Ejecutar las pruebas sin servicios externos

Requisitos: Node.js 24 (Node 22.13+ con SQLite integrado), npm. No hay paquetes npm externos ni claves API.

```sh
npm test
npm run dev
```

Abrir http://localhost:5173. Tanto npm test como npm run dev compilan primero los recursos; no requieren una compilación manual previa. La base SQLite local se crea en `lexandes-local.sqlite` y persiste al reiniciar. El despliegue hospedado utiliza Cloudflare Workers y D1 en vez de SQLite local; la migración SQL y las consultas son las mismas. El archivo `.openai/hosting.json` declara la conexión D1 `DB`. Para actualizar un despliegue existente, aplicar migraciones pendientes `0001_demo_sessions.sql` y `0002_rate_limits.sql` en orden. Configurar el secreto de servidor `RATE_LIMIT_KEY` con al menos 32 caracteres aleatorios; no incluirlo en el repositorio. Las cookies y reservas de prueba previas a v4 no se conservan: se inicia un nuevo espacio; los registros antiguos se eliminan al emitir una nueva sesión. La versión v5 mantiene el carácter demostrativo. La publicación hospedada y las pruebas reales se verifican por separado. GitHub Pages (HTML estático) no ejecuta el servidor; GitHub Actions ejecuta compilación y pruebas. El sitio puede desplegarse con la infraestructura compatible con Worker y D1.

## Funcionalidad verificable

- Agenda mensual: días hábiles futuros en horario de Santiago de Chile, horizonte de 30 días; seis horarios por día.
- El servidor valida área, fecha, horario, modalidad y consentimiento. Al confirmar, devuelve una referencia y guarda la reserva en base de datos.
- Mis reservas: consulta después de recargar, cancelación, liberación del horario y comprobante descargable. Límite de seis reservas futuras por espacio.
- Los espacios están aislados por una cookie aleatoria de navegador, válida por 30 días, no por usuario registrado. La reserva es exclusiva dentro del espacio; no representa la disponibilidad compartida de ningún despacho. No funciona como agenda global real ni sincroniza entre distintos navegadores.
- No se solicitan nombre, correo, teléfono ni detalles jurídicos. Se almacenan datos de reserva ficticia y contadores técnicos temporales contra abuso; no se almacena la dirección de red en texto puro.
- Google Maps: acceso externo y mapa interactivo opcional de Plaza de Armas, ubicación pública de referencia.
- WhatsApp: vista previa, copia del mensaje y enlace real de selección de contacto, sin teléfono ficticio asignado a un tercero ni envío automático. El visitante elige al destinatario.
- FAQ, navegación móvil, controles de teclado y mensajes de estado y de error.

## Seguridad implementada

- Sesión anónima emitida por POST del mismo origen, registrada en base de datos mediante clave SHA-256 y vencimiento de 30 días en servidor. Cookie `__Host-lexandes` aleatoria de 256 bits, Secure, HttpOnly, SameSite=Strict, Path=/, sin Domain. Las cookies no emitidas por el servidor o caducadas no autorizan reservas. Capacidad máxima de 1.000 sesiones activas y 30 nuevas sesiones por minuto a nivel global; límite de 120 intentos globales por minuto y 8 nuevas sesiones por red cada 10 minutos cuando el edge entrega una dirección de red; 20 operaciones de escritura por espacio y 180 globales por minuto; eliminación de registros vencidos al crear sesiones. El identificador de red es un HMAC de corta duración con clave privada, no una dirección en texto puro. Es un seudónimo técnico; el límite por red depende del encabezado confiable del edge y las redes compartidas pueden alcanzar el límite. Los contadores vencidos se limpian al procesar solicitudes admitidas. No es WAF.
- Autorización por espacio en cada consulta/cancelación; nunca se entrega el identificador de otro visitante.
- Validación de origen para operaciones de escritura, bloqueo de solicitudes cross-site, tipos y límites de cuerpo JSON, allowlists y consentimiento en servidor.
- Consultas parametrizadas, restricción UNIQUE por espacio/fecha/hora y cuota atómica de seis reservas futuras.
- Cabeceras HTTP CSP (incluye hash JSON-LD), frame-ancestors, anti-framing, nosniff, Referrer-Policy, Permissions-Policy, HSTS y no-store para HTML/API.
- No hay secretos en el repositorio ni scripts de terceros. Los enlaces externos únicamente se abren a petición y con aislamiento de pestaña.
- Esta demostración no es una auditoría de seguridad certificada. No incluye autenticación de personal, privilegios de administración, protección WAF/rate limiting global ni gestión clínica/jurídica de información. Para uso comercial real se requiere autenticación y roles, disponibilidad global transaccional, limitación global de abuso, retención y eliminación programada, monitorización, revisión de privacidad y validación legal y de seguridad independiente.

## SEO implementado

Título, descripción, idioma es-CL, estructura semántica, URL canónica, Open Graph, Twitter Cards, texto alternativo y JSON-LD WebSite; robots.txt y sitemap.xml servidos desde el sitio. Las etiquetas y cabeceras `noindex,nofollow` se mantienen deliberadamente: se trata de una firma ficticia y no debe posicionarse como negocio real. El sitemap es un ejemplo técnico; no se ha enviado a Google Search Console. No se atribuyen direcciones, colegiaturas, valoraciones ni profesionales inventados como reales. Configurar el dominio definitivo, datos reales verificados y política de indexación únicamente con autorización antes de producción.

## Cómo revisar

1. Abrir la agenda, seleccionar área, día laborable y horario, seleccionar modalidad y confirmar el consentimiento.
2. Verificar referencia y descargar comprobante; recargar y comprobar la presencia de la reserva en «Mis reservas de prueba».
3. Comprobar que el mismo horario se encuentra ocupado en el mismo espacio. Cancelar y verificar que vuelve a estar disponible.
4. Abrir el sitio en un navegador privado separado: no debe acceder a las reservas del navegador original.
5. Verificar mapa y enlace WhatsApp; son integraciones voluntarias, no canales reales de un despacho.
6. Revisar `web/index.html`, `worker/index.js`, `drizzle/0000_booking.sql`, `tests/booking.test.mjs`, `web/robots.txt` y `web/sitemap.xml`.
7. Ejecutar `npm run build && npm test` para reproducir los resultados de pruebas.

### Resultados de las pruebas locales (16/12/2026)

16 grupos automatizados: 16 aprobados, 0 fallidos, con Node.js 24.24.0, SQLite real, interfaz simulada y servidor HTTP local. Se añadieron pruebas de sesiones emitidas por el servidor, vencimiento, capacidad, rutas y métodos, estado de la interfaz y flujo HTTP real. Se verificaron persistencia tras reabrir la base, reserva simultánea duplicada, cancelación y reutilización, aislamiento entre dos espacios, origen inválido/sin cookie, entradas inválidas (incluye cadenas de inyección), límite de tamaño, cuota, fallo de DB, cabeceras y SEO. No equivale a una prueba de penetración ni certifica el despliegue productivo. Las pruebas de servicios externos dependen de Google Maps y WhatsApp.

## Código

- `web/`: interfaz HTML, CSS, JavaScript, imagen y archivos SEO.
- `worker/index.js`: API, validación y cabeceras.
- `drizzle/`: migración SQL de esquema.
- `scripts/`: compilación determinista, adaptación SQLite y servidor local.
- `tests/`: pruebas de integración del Worker con SQLite.

### Verificación manual histórica de v3

- Reserva creada desde el calendario: confirmación y referencia visibles.
- Tras recargar el navegador: reserva conservada.
- Mismo horario marcado no disponible.
- Cancelación: registro eliminado y horario nuevamente disponible.
- Google Maps: carga del mapa real de la ubicación pública de referencia comprobada.
- WhatsApp: diálogo y enlace visibles; no se envió ningún mensaje.

### Repositorio GitHub

La fuente canónica de la interfaz está en `web/`. Las copias de HTML, CSS, JavaScript y recursos de la raíz se conservan por compatibilidad con la entrega anterior; no se deben usar como despliegue estático funcional de la agenda. Para ejecutar la versión completa, seguir los comandos npm y usar el servidor local o el alojamiento compatible con Worker y D1. El flujo GitHub Actions verifica compilación y pruebas; no despliega un backend en GitHub Pages.

## Estado de v4

Se probaron compilación y 16 grupos de pruebas automatizadas locales. No se verificó v4 en un navegador real, no se desplegó en D1/Cloudflare ni se probaron de nuevo los servicios externos. No es una auditoría independiente. La capacidad global acota almacenamiento, pero no sustituye protección contra abuso por cliente ni evita agotamiento deliberado de la capacidad. Para producción se requiere autenticación real, rate limiting, monitoreo, eliminación programada y pruebas de concurrencia sobre D1.

### Refuerzo v5
Pruebas locales: 16 grupos aprobados de 16. Se verificaron 200 operaciones concurrentes de escritura simuladas con SQLite, 60 consultas concurrentes por HTTP local, límites globales y por red, recuperación tras vencer la ventana, controles de origen y navegación. Se mejoraron los tamaños de controles y el ajuste de texto para anchos pequeños. El secreto RATE_LIMIT_KEY se configura en hospedaje, no en código. Las pruebas de carga son locales, no tráfico intensivo contra el sitio público. El despliegue v5 informó éxito y en Chrome real se comprobó creación, persistencia tras recargar, cancelación y lista vacía. Google Maps y el diálogo de WhatsApp volvieron a funcionar. Ver REPORTE_DE_PRUEBAS.md; queda pendiente una revisión en dispositivo móvil real y auditoría independiente.
