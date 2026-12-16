# LexAndes — sitio jurídico comercial (v2)

Demostración técnica de Tiago Feitosa Sousa para ValoraWeb. LexAndes es una marca ficticia; no constituye un estudio real ni representa una afiliación comercial confirmada.

## Ejecutar y publicar

HTML, CSS y JavaScript sin paquetes externos ni API keys. En el repositorio original los archivos web están en dist/. El paquete preparado para subir desde un teléfono contiene estos mismos archivos en la raíz.

```sh
python3 -m http.server 8080 --directory dist
```

Si los archivos están en la raíz, ejecutar `python3 -m http.server 8080`.
En GitHub Pages usar Settings → Pages → Deploy from a branch → main / (root) si se utiliza el paquete móvil. La estructura original dist/ incluye un workflow GitHub Actions.

## Funcionalidades

- Identidad visual editorial en verde bosque, terracota, tipografía serif y composición adaptable a móvil.
- Selección de área desde los servicios, calendario mensual navegable, fechas hábiles futuras (hasta 30 días desde hoy), zona horaria America/Santiago y horarios discretos.
- Reserva ficticia validada, referencia de prueba y descarga de comprobante. Un horario reservado queda bloqueado en la sesión actual de esa página; recargar borra el estado. No es una agenda real ni compartida.
- Google Maps: iframe cargado solo al pulsar el botón y enlace externo con consulta fija de un lugar público (Plaza de Armas, Santiago). No es la dirección de un estudio real.
- WhatsApp: vista previa de mensaje, copia al portapapeles y enlace wa.me sin número de teléfono para elegir un contacto. No se asigna un número ajeno ni se envían mensajes automáticamente.
- Preguntas frecuentes, navegación móvil y controles accesibles mediante teclado.

## Archivos

- index.html: estructura semántica y controles.
- style.css: identidad visual, breakpoints y estados.
- app.js: agenda, validación, comprobantes, mapa y WhatsApp.
- hero.webp: imagen conceptual generada por IA; no representa una oficina real.
- favicon.svg: marca ficticia.

## Pruebas de aceptación

1. Seleccionar un área desde el catálogo y verificar el valor en agenda.
2. Cambiar mes y verificar que días pasados, fines de semana y días fuera de los próximos 30 días estén deshabilitados.
3. Elegir día y horario y revisar resumen; completar datos con «Usar datos de ejemplo» y marcar consentimiento.
4. Confirmar y comprobar fecha, hora, área, modalidad y referencia; descargar comprobante.
5. Iniciar nueva reserva y seleccionar el mismo día: el horario previo debe quedar bloqueado.
6. Intentar reserva sin área/fecha/hora o con un correo no perteneciente a example.com, example.org o example.net.
7. Cargar mapa: debe solicitar un iframe de Google Maps; si el proveedor bloquea el embed, usar enlace externo.
8. Abrir WhatsApp: verificar vista previa y copia; el enlace permite seleccionar destinatario y no manda mensaje por sí solo.
9. Comprobar FAQ, foco de teclado y menú móvil.

## Seguridad y límites

CSP restrictiva mediante metaetiqueta, sin scripts externos, sin envío nativo de formulario, con frame-src limitado a dominios Google Maps; validación de opciones y longitud; textContent para valores dinámicos. Sin cookies propias, analítica, backend, ni persistencia. Las acciones voluntarias en Google Maps y WhatsApp se rigen por sus plataformas. No ingresar datos reales ni casos confidenciales. Sin certificación de seguridad.

Para producción se requiere backend HTTPS, validación de servidor y disponibilidad transaccional persistente, control de accesos, límites de abuso, privacidad revisada para Chile, dirección verificada y consentimiento del titular, y un número de WhatsApp Business perteneciente al estudio. Configurar cabeceras HTTP de seguridad y auditar accesibilidad y protección de datos. No se ofrece asesoría, pagos ni contratación real.
