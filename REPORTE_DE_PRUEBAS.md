# Informe técnico de verificación — LexAndes v3
**Fecha:** 16/12/2026  
**Proyecto:** Global Smart Solutions · Tiago Feitosa Sousa  
**Entorno hospedado:** https://lexandes-demo-juridica-tiago.rollingkrill128.chatgpt.site/

## Cambios respecto de la entrega anterior

| Observación | Corrección |
|---|---|
| Seguridad | Validación server-side, cookie segura, aislamiento por espacio, autorización de cancelaciones, consultas parametrizadas, origen de escritura, límite de cuerpo, cuota y cabeceras HTTP. |
| Funcionalidad | API de reservas conectada a D1; confirmación persistente; consulta, bloqueo de duplicados y cancelación. |
| SEO | Título, descripción, canónica, Open Graph, Twitter Cards, JSON-LD, robots.txt, sitemap.xml y estructura semántica. Indexación bloqueada deliberadamente para la marca ficticia. |

## Pruebas automatizadas reproducibles

Ejecutar `npm run build && npm test` con Node.js 24. Se utiliza SQLite local real con las mismas consultas y migración del Worker.

| Grupo | Resultado |
|---|---|
| Cabeceras HTTP, SEO, recursos y 404 | Aprobado |
| Persistencia tras reabrir DB, cancelación y liberación de horario | Aprobado |
| Dos solicitudes simultáneas para el mismo horario | Aprobado |
| Aislamiento de visitante, cookie y control de origen | Aprobado |
| Validación de fecha, horario, tipo de dato, cuerpo excesivo y entradas inválidas | Aprobado |
| Cuota atómica, cancelación y nueva reserva | Aprobado |
| Manejo del fallo de base de datos | Aprobado |

**Total: 7 grupos aprobados, 0 fallidos.**

## Prueba manual local (navegador)

- Reserva creada y confirmada con referencia.
- Recarga: reserva persistente; horario bloqueado.
- Cancelación y liberación: confirmadas.
- Mapa de Google Maps de Plaza de Armas de Santiago: cargó y se visualizó.
- WhatsApp: diálogo y enlace verificados; no se envió mensaje a terceros.

## Prueba manual del sitio publicado

- Publicación de versión 3: resultado del despliegue exitoso.
- Navegador: cargó la nueva página con consulta al servidor.
- Se creó una reserva de prueba para una fecha habilitada y se mostró referencia generada por servidor.
- Se recargó la página: la reserva persistió y el horario quedó deshabilitado.
- Se canceló la reserva de prueba: el horario quedó disponible nuevamente.
- No se dejaron reservas creadas durante la prueba.

## Límites

La agenda utiliza D1 y una cookie de navegador para crear espacios aislados con seis reservas futuras por espacio. No es una agenda global de clientes reales, no solicita información personal y no existe un inicio de sesión para personal de un despacho. Falta auditoría de seguridad independiente, autenticación y roles para uso real, limitación global de abuso y retención programada. No se evaluó posicionamiento real en Google; noindex se mantiene intencionadamente. No se integra WhatsApp Business real ni se envían mensajes automáticos. La API está diseñada para pruebas ficticias, no para datos de producción. La aceptación de ValoraWeb depende de sus criterios de evaluación específicos.

Este archivo ZIP es una copia portable del código revisado, sin ID de proyecto hospedado ni credenciales. Para probar localmente, Node.js 24 y los comandos del README.

## Revalidación para sincronización de GitHub (16/12/2026)

Se recuperó el paquete completo de v3 y se ejecutó nuevamente `npm run build && npm test` con Node.js 24.24.0: 7 pruebas aprobadas, 0 fallidas. Se verificaron los archivos de interfaz, servidor, migración y adaptador SQLite. El resultado es local; el estado de ejecución de GitHub Actions debe consultarse por separado.
