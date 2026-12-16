# LexAndes — demostración jurídica v4 (revisión técnica)

Global Smart Solutions · Tiago Feitosa Sousa · revisión técnica independiente para posible evaluación futura.

**Marca ficticia, entorno de prueba.** No es un estudio jurídico real, no presta asesoría, no recibe pagos y no representa una colaboración comercial confirmada. Se conserva el diseño de v2 y se sustituye la agenda en memoria por un servicio de reservas verificable.

## Ejecutar las pruebas sin servicios externos

Requisitos: Node.js 24 (Node 22.13+ con SQLite integrado), npm. No hay paquetes npm externos ni claves API.

```sh
npm test
npm run dev
```

Abrir http://localhost:5173. Tanto npm test como npm run dev compilan primero los recursos; no requieren una compilación manual previa. La base SQLite local se crea en `lexandes-local.sqlite` y persiste al reiniciar. El despliegue hospedado utiliza Cloudflare Workers y D1 en vez de SQLite local; la migración SQL y las consultas son las mismas. El archivo `.openai/hosting.json` declara la conexión D1 `DB`. Para actualizar un despliegue v3 existente, aplicar primero `drizzle/0001_demo_sessions.sql`. Las cookies y reservas de prueba previas a v4 no se conservan: se inicia un nuevo espacio; los registros antiguos se eliminan al emitir una nueva sesión. La versión v4 mantiene el carácter demostrativo. La publicación hospedada y las pruebas reales se verifican por separado. GitHub Pages (HTML estático) no ejecuta el servidor; GitHub Actions ejecuta compilación y pruebas. El sitio puede desplegarse con la infraestructura compatible con Worker y D1.

## Funcionalidad verificable

- Agenda mensual: días hábiles futuros en horario de Santiago de Chile, horizonte de 30 días; seis horarios por día.
- El servidor valida área, fecha, horario, modalidad y consentimiento. Al confirmar, devuelve una referencia y guarda la reserva en base de datos.
- Mis reservas: consulta después de recargar, cancelación, liberación del horario y comprobante descargable. Límite de seis reservas futuras por espacio.
- Los espacios están aislados por una cookie aleatoria de navegador, válida por 30 días, no por usuario registrado. La reserva es exclusiva dentro del espacio; no representa la disponibilidad compartida de ningún despacho. No funciona como agenda global real ni sincroniza entre distintos navegadores.
- No se solicitan nombre, correo, teléfono ni detalles jurídicos. Se almacenan exclusivamente datos técnicos de prueba.
- Google Maps: acceso externo y mapa interactivo opcional de Plaza de Armas, ubicación pública de referencia.
- WhatsApp: vista previa, copia del mensaje y enlace real de selección de contacto, sin teléfono ficticio asignado a un tercero ni envío automático. El visitante elige al destinatario.
- FAQ, navegación móvil, controles de teclado y mensajes de estado y de error.

## Seguridad implementada

- Sesión anónima emitida por POST del mismo origen, registrada en base de datos mediante clave SHA-256 y vencimiento de 30 días en servidor. Cookie `__Host-lexandes` aleatoria de 256 bits, Secure, HttpOnly, SameSite=Strict, Path=/, sin Domain. Las cookies no emitidas por el servidor o caducadas no autorizan reservas. Capacidad máxima de 1.000 sesiones activas y 30 nuevas sesiones por minuto a nivel global; eliminación de registros vencidos al crear sesiones. No es limitación por IP ni WAF.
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

12 grupos automatizados: 12 aprobados, 0 fallidos, con Node.js 24.24.0, SQLite real, interfaz simulada y servidor HTTP local. Se añadieron pruebas de sesiones emitidas por el servidor, vencimiento, capacidad, rutas y métodos, estado de la interfaz y flujo HTTP real. Se verificaron persistencia tras reabrir la base, reserva simultánea duplicada, cancelación y reutilización, aislamiento entre dos espacios, origen inválido/sin cookie, entradas inválidas (incluye cadenas de inyección), límite de tamaño, cuota, fallo de DB, cabeceras y SEO. No equivale a una prueba de penetración ni certifica el despliegue productivo. Las pruebas de servicios externos dependen de Google Maps y WhatsApp.

## Código

- `web/`: interfaz HTML, CSS, JavaScript, imagen y archivos SEO.
- `worker/index.js`: API, validación y cabeceras.
- `drizzle/`: migración SQL de esquema.
- `scripts/`: compilación determinista, adaptación SQLite y servidor local.
- `tests/`: pruebas de integración del Worker con SQLite.

### Verificación manual histórica de v3 (no repetida para v4)

- Reserva creada desde el calendario: confirmación y referencia visibles.
- Tras recargar el navegador: reserva conservada.
- Mismo horario marcado no disponible.
- Cancelación: registro eliminado y horario nuevamente disponible.
- Google Maps: carga del mapa real de la ubicación pública de referencia comprobada.
- WhatsApp: diálogo y enlace visibles; no se envió ningún mensaje.

### Repositorio GitHub

La fuente canónica de la interfaz está en `web/`. Las copias de HTML, CSS, JavaScript y recursos de la raíz se conservan por compatibilidad con la entrega anterior; no se deben usar como despliegue estático funcional de la agenda. Para ejecutar la versión completa, seguir los comandos npm y usar el servidor local o el alojamiento compatible con Worker y D1. El flujo GitHub Actions verifica compilación y pruebas; no despliega un backend en GitHub Pages.

## Estado de v4 (16/12/2026)

Se publicó la versión 4 en https://lexandes-demo-juridica-tiago.rollingkrill128.chatgpt.site/. El despliegue con la nueva migración D1 informó éxito. En Chrome real, vía HTTPS, se verificó el llenado de ejemplo, confirmación por el servidor, persistencia tras recarga, bloqueo del horario reservado, cancelación y disponibilidad restaurada. La reserva de prueba se eliminó. Google Maps cargó su mapa de referencia y el diálogo de WhatsApp mostró el enlace de selección de destinatario; no se envió ningún mensaje.

Compilación y 12 grupos de pruebas locales aprobados. No se ensayó en un dispositivo móvil real, no se ejecutó una auditoría independiente ni una prueba de carga sobre Cloudflare D1. El límite global acota almacenamiento y ráfagas, pero no sustituye protección de abuso por cliente ni evita agotamiento deliberado de capacidad. Para producción se requiere autenticación real, rate limiting por identidad/IP, monitoreo, eliminación programada y validación legal y de seguridad independiente.
