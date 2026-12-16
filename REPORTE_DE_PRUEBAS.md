# Informe técnico — revisión independiente LexAndes v4
**Fecha:** 16/12/2026  
**Global Smart Solutions · Tiago Feitosa Sousa**

## Alcance
Revisión del código v3 existente en GitHub (commit 866e5cb102efd49a1e0a2191e6f8d571c26fd664). ValoraWeb comunicó errores de funcionamiento y problemas de seguridad sin entregar un diagnóstico detallado. Los cambios siguientes responden a hallazgos de nuestra propia revisión y no representan confirmación de haber corregido todos los hallazgos del tercero.

## Correcciones
| Área | Cambio |
|---|---|
| Sesiones | Emisión desde el servidor por petición del mismo origen, registro de hash SHA-256 y vencimiento server-side. Rechazo de tokens no emitidos y expirados. |
| Almacenamiento | Migración incremental de sesiones, limpieza de datos vencidos al emitir sesiones y límite global de 1.000 espacios activos y 30 nuevas sesiones por minuto; limpieza solo tras emisión exitosa. Se conservan las restricciones por espacio de reservas. |
| API | Métodos explícitos por ruta, respuesta 405/Allow correcta, validación de origen y cuerpo, comprobación de sesión al guardar. |
| Interfaz | Inicio de sesión al necesitarlo, control de refresco, bloqueo de reserva con datos incompletos o servidor indisponible, ejemplo con fecha/horario, mensajes de error y tiempo límite de conexión. |
| Servidor local | Validación de host/ruta sin confiar en encabezados de proxy suministrados por el cliente. Compilación previa al arranque/pruebas. |
| Pruebas | Cobertura adicional de sesiones, flujo HTTP real y lógica de interfaz simulada. |

## Resultado reproducible
Ejecutar `npm test` (compila automáticamente) y `npm run dev` con Node 24.24.0 o compatible con node:sqlite.

| Grupo | Resultado local |
|---|---|
| Cabeceras, SEO, recursos y 404 | Aprobado |
| Persistencia, cancelación y reutilización | Aprobado |
| Solicitudes duplicadas concurrentes | Aprobado |
| Aislamiento y control de origen | Aprobado |
| Validación y límites de solicitudes | Aprobado |
| Cuota atómica de reservas | Aprobado |
| Base de datos no disponible | Aprobado |
| Emisión de sesión, vencimiento, rutas y capacidad | Aprobado |
| Cuerpo de sesión y métodos | Aprobado |
| Interfaz simulada: sesión, selección y fallo de servidor | Aprobado |
| Servidor HTTP local y validación de host | Aprobado |
| Límite de creación de sesiones y política de caché del JS | Aprobado |

**12 grupos aprobados, 0 fallidos.** Las pruebas usan SQLite real y, para lógica de interfaz, un DOM simulado; no equivalen a pruebas de navegador.

## Validación hospedada (16/12/2026)

URL: https://lexandes-demo-juridica-tiago.rollingkrill128.chatgpt.site/

| Verificación manual en Chrome real, HTTPS | Resultado |
|---|---|
| Publicación v4 con migración D1 | El despliegue informó éxito |
| Carga de la interfaz y consulta de reservas | Aprobado |
| Ejemplo, elección de día/hora y consentimiento | Aprobado |
| Reserva confirmada con referencia del servidor | Aprobado |
| Recarga: persistencia y horario no disponible | Aprobado |
| Cancelación y recuperación del horario | Aprobado |
| Lista sin reservas de prueba al finalizar | Aprobado |
| Google Maps: carga del mapa interactivo de referencia | Aprobado |
| WhatsApp: diálogo y enlace visibles | Aprobado (sin enviar mensaje) |

Se observó la interfaz de escritorio. No se probó esta versión en un dispositivo móvil real. La consola del navegador mostró mensajes de la extensión del entorno de prueba; no se declara una consola totalmente libre de errores.

## Límites restantes
- No se ejecutó una auditoría independiente, un test de penetración ni una prueba de carga sobre D1. Los tests automatizados son locales con SQLite; el flujo funcional hospedado se verificó por navegador.
- Los límites globales acotan almacenamiento y ráfagas, pero no evitan agotamiento deliberado de capacidad y no sustituyen controles de abuso por IP/identidad, WAF, monitoreo y limpieza programada.
- La agenda sigue siendo demostrativa, sin información personal ni citas reales, sin autenticación de personal ni disponibilidad global. No se declara apta para uso jurídico comercial.
- ValoraWeb no proporcionó una lista precisa de sus hallazgos; no puede afirmarse que todos hayan sido corregidos.
