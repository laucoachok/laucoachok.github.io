# Mi Nueva Etapa · app (prototipo funcional)

Prototipo web de la app **Mi Nueva Etapa** (CreaTuSer / Lau Coach). Implementa el flujo de la Fase 0 de la especificación en `../` y ya se puede usar.

## Qué incluye

- Onboarding con encuadre y aceptación (guarda fecha de aceptación).
- **Hoy:** check-in de un minuto (necesidad + paso + nota opcional), sin racha punitiva. Cuenta "días de acompañamiento" y "volviste X veces".
- **Mi punto de partida:** 6 áreas con estados en palabras (`me sostiene / en cambio / me pesa / prefiero no responder`) y nota opcional.
- **Mis metas:** hasta 3 metas con por qué, primer paso y fecha.
- **Mi recorrido:** primera foto vs. hoy, cambios en palabras y notas por área. Sin puntajes.
- **Mi cuaderno:** notas libres, exportación a JSON y borrado.
- **Panel de Lau:** resumen copiable para la sesión (clave de prueba local `lau2026`).
- **Botón "Necesito ayuda ahora"** fijo en todas las pantallas, con líneas 135 / 102 / 107 / 911 y acceso a WhatsApp de Lau.
- PWA instalable (manifest + service worker). Funciona offline después de la primera carga.

## Cómo probarla

No necesita instalación ni backend.

1. Abrí `index.html` en el navegador (o serví la carpeta con cualquier servidor estático).
2. Para probar como app instalada: servila por HTTP/HTTPS y usá "Agregar a pantalla de inicio".

Ejemplo rápido con Python (si está instalado):

```powershell
cd "app-mi-nueva-etapa\app"
python -m http.server 8090
```

Después abrí `http://localhost:8090`.

## Dónde se guardan los datos

En `localStorage` del navegador, en la clave `mne_v1`. No se envía nada a ningún servidor. El botón de exportar descarga un JSON con notas, metas, check-ins y áreas.

## Limitaciones de este prototipo (importante)

- **Sin cuentas reales.** No hay login por mail/contraseña ni link mágico.
- **Sin sincronización.** Los datos quedan en un solo dispositivo/navegador.
- **Sin Supabase/RLS.** El panel de Lau se abre con una clave local de prueba; no hay permisos por fila.
- **Sin borrado remoto.** "Borrar" borra el almacenamiento local.

Esto es intencional: permite validar el flujo (Fase 0) antes de conectar backend.

## Siguiente paso (Fase 1, según la especificación)

Conectar la capa de datos a Supabase (Auth + Postgres + RLS) siguiendo `../01-modelo-de-datos.md` y `../06-plan-de-construccion.md`:

- Reemplazar `load()/save()` por llamadas a Supabase.
- Auth con mail (magic link o contraseña), sin registro público abierto.
- RLS: la clienta lee/escribe lo suyo; la coach solo lee con consentimiento (`perfiles.compartir_con_coach = true` y encuadre aceptado).
- El panel de Lau pasa a usar sesión real de coach.

## Nota ética

Esta app no diagnostica, no puntúa bienestar y no reemplaza terapia ni tratamiento psicológico o psiquiátrico. El botón de ayuda siempre está visible.