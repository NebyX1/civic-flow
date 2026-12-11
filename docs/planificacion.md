# Planificación y Kanban

Planificación usa las tarjetas de proyectos y obras de CivicFlow. Elegí una semana, un mes, un año o un intervalo de hasta 366 días. Las fechas de trabajo y de vencimiento se guardan por separado, con límites inclusivos y avisos calculados en `America/Montevideo`.

## Acceso por cuenta

| Acceso | Permiso |
|---|---|
| `member` | Consulta su área y puede usar «Mis tareas». Si recibe un aporte, puede actualizar su estado. Mantiene las acciones del Kanban que le corresponden por su rol. |
| `manager` | Programa, crea y asigna tareas de su área. Comparte tareas de sus proyectos y organiza los aportes que recibe. |
| `executive` | Consulta todas las áreas, baja al detalle de un equipo y abre las actividades en Planificación. Los permisos técnicos y los tableros mantienen sus reglas habituales. |
| Administrador o superadministrador | Conserva el alcance global y puede gestionar la planificación de las áreas. |

Usá cuentas con rol **Usuario** para otorgar permisos de planificación sin dar administración técnica. Asigná el área antes de habilitar `manager`. Para una cuenta dedicada a la consulta institucional usá `executive` sin asignarle un área. Ejecutá desde `backend/` en el entorno virtual de ese despliegue.

```sh
python -m flask --app wsgi:app planning-access laura@demo.com manager
python -m flask --app wsgi:app planning-access juan@demo.com manager
python -m flask --app wsgi:app planning-access intendente@demo.com executive
```

Para volver al acceso de integrante usá el mismo comando con `member`. El servidor aplica los cambios en la próxima solicitud. Al volver a iniciar sesión se actualiza también la entrada asignada al perfil.

## Migración y reversión

1. Respaldá la base y probá la actualización con una copia. Instalá las dependencias de esta revisión con `python -m pip install -r requirements.txt`.
2. Desde `backend/`, comprobá la revisión con `python -m flask --app wsgi:app db current`. La revisión anterior es `6c7160dc8d52`. Una base vacía puede migrarse directamente.
3. Para una copia de una base creada con `init-db` en `b39ba24`, verificá primero que su esquema coincida con la revisión inicial y que carezca de versión de Alembic. En ese caso registrá la revisión con `python -m flask --app wsgi:app db stamp 6c7160dc8d52`.
4. Ejecutá `python -m flask --app wsgi:app db upgrade`. La revisión `9b7a216ad8cb` agrega programación, asignaciones, permisos y colaboraciones. Conserva los campos anteriores y arranca las fechas previstas y de cierre en blanco. El arranque de contenedores aplica Alembic mediante el entrypoint habitual.

Para una reversión de esquema, respaldá primero la base actual y ejecutá `python -m flask --app wsgi:app db downgrade 6c7160dc8d52` con esta versión del código. Luego iniciá la versión anterior. La bajada conserva las tarjetas y sus campos históricos y elimina campos de programación, responsables por cuenta, aportes y permisos de Planificación. Los tableros operativos que ya existían pasan a aparecer como proyectos comunes en el esquema anterior. Restaurar una copia anterior recupera el estado exacto del momento de ese respaldo.

## Recorrido de cinco minutos

En la demo local todas las cuentas usan `Demo1234!`. El formulario de acceso muestra el código de verificación en modo desarrollo. Usá perfiles de navegador separados para observar los dos equipos en paralelo.

1. Entrá con **laura@demo.com**. Abrí **Planificación → Semana → Nueva tarea**. Escribí «Revisar expediente», elegí el proyecto **Alta de Personal Ingresante** en las opciones y guardá. Para probar el tablero operativo, dejá el origen por defecto al crear otra tarea.
2. En el detalle de «Revisar expediente», elegí **Sumar área → Departamento Legal**, escribí el aporte y compartí. Abrí la tarjeta en Kanban, usá el menú de calendario para pasarla a mañana y volvé a Planificación con el acceso del tablero.
3. Entrá con **juan@demo.com**. Abrí la actividad compartida desde su fecha, asignala a Juan y marcá el aporte como realizado. En el detalle figura el pedido de colaboración y su estado.
4. Entrá con **intendente@demo.com**. Revisá el resumen institucional y abrí la cifra de colaboraciones de Departamento Legal. La misma actividad aparece en ambas direcciones y una sola vez en el total institucional.
5. Volvé a la sesión de Laura. Revisá el aporte y marcá la tarea principal como terminada. Confirmá su columna en Kanban y el contador de finalizadas en Planificación.

Para preparar otra demo, usá una base vacía aislada, aplicá la migración, ejecutá `seed-demo`, asigná los permisos de Laura y Juan y creá la cuenta Usuario destinada a consulta. Para convivir con una demo en los puertos 5000 y 5173, iniciá Flask en 5001 con `FRONTEND_URL=http://127.0.0.1:5174` y Vite en 5174 con `VITE_API_URL=http://127.0.0.1:5001/api`.

## API y código

| Ruta | Uso |
|---|---|
| `GET /api/planning` | Consulta por período y alcance. Devuelve totales, alertas, resumen por dirección, celdas de calendario y hasta 40 tareas por página. |
| `GET /api/planning/context` | Devuelve las áreas, los orígenes y los integrantes habilitados en el alcance vigente. Los integrantes se exponen por ID, nombre y área. |
| `POST /api/planning/tasks` | Crea una tarjeta con origen explícito o en el tablero operativo de su área. El encabezado `Idempotency-Key` admite un UUID para reintentar la misma alta. |
| `GET/PATCH /api/planning/tasks/<project\|work>/<id>` | Lee la actividad y aplica cambios rápidos de programación, responsable, estado o vencimiento explícito. |
| `PUT/PATCH/DELETE /api/planning/tasks/project/<id>/collaborations/<unit_id>` | Comparte, actualiza el aporte o retira el acceso derivado. Cada área colaboradora tiene un solo aporte. |

`from` y `to` aceptan `AAAA-MM-DD`. Si ambos se omiten se usa la semana actual de lunes a domingo. Los filtros son `unit_id`, `source=project:ID|work:ID`, `assignee=ID|mine|unassigned`, `status` y `q` (hasta 120 caracteres de título u origen). `bucket` admite `period`, `unscheduled`, `previous`, `alerts` y `existing`. `metric` selecciona propios, colaboraciones, estados o señales del resumen. `calendar=days|months` agrega celdas y `offset` pagina. Las opciones de directorio y los resultados usan la misma identidad activa del servidor.

La vista y los componentes nuevos viven en `frontend/src/pages/Planning.tsx` y `frontend/src/components/planning/`. `usePlanning.ts` comparte invalidación con las mutaciones de proyectos, tareas y obras. `backend/app/api/planning_query.py` define lectura y alcance. `task_changes.py` concentra validación, persistencia y auditoría compartidas con los tableros originales.

El tablero operativo se crea ante la primera alta de un área y se resuelve por una clave única. Sus tarjetas usan el Kanban de proyectos. El listado y los indicadores y exportaciones institucionales de proyectos excluyen ese tablero. Los responsables heredados de texto se mantienen visibles cuando corresponden y la asignación nueva usa la cuenta activa del área.

## Alcance de esta versión

La colaboración se aplica a tareas individuales de proyectos institucionales. El área invitada recibe el detalle acotado y su aporte. La programación conserva la identidad de la tarjeta, y la auditoría guarda cada cambio de fechas con los valores anteriores y nuevos. En los períodos pasados se muestra el estado actual de las tarjetas. La fecha de cierre se registra para transiciones nuevas.

## Cómo repetir las pruebas automatizadas

Desde `backend/`, con el entorno virtual activo.

```sh
python -m unittest discover -v
```

Desde `frontend/`, luego de `npm ci`.

```sh
npm run typecheck
npm run lint
node --experimental-strip-types --test tests/planning-dates.test.mjs
npm run build
```

## Resultados de aceptación

| Caso | Resultado observado |
|---|---|
| Área sin proyectos | En escritorio se abrió una fecha y se creó una tarjeta ingresando el título. La tarjeta apareció en el tablero operativo de la misma área. |
| Planificar existente | Desde el menú del Kanban se programó una tarjeta. En las pruebas de la API conservó ID, estado, vencimiento y responsable en texto. |
| Kanban ↔ Planificación | En escritorio el cambio de columna con teclado y la finalización desde el detalle se reflejaron en las vistas. Se conservaron período y filtros al volver. |
| Proyecto y obra con igual ID | La prueba generó el mismo ID para ambos orígenes. Cambiar o finalizar una tarjeta afectó solo a esa tarea. Se conservó la prioridad técnica y el avance de la obra pasó a 100 al finalizar. |
| 30 de diciembre al 3 de enero | La API devolvió la actividad en ambos años y en los cinco días. El intervalo completo tuvo un único registro. |
| Vencimiento en Montevideo | A las 21:00 del día previo se marcó próximo, durante el día se marcó «Vence hoy» y a la medianoche local pasó a vencido. La tarea finalizada salió de las alertas. |
| Registros previos | La tarea sin programación siguió visible en la bandeja y se pudo programar. La asignación por cuenta conservó el texto histórico. |
| Colaboración H/Z | Se compartió desde el navegador. En móvil, el área destinataria asignó a un integrante, marcó su aporte y vio el detalle acotado. El consolidado contó una tarjeta. |
| Área ajena o acceso retirado | La API negó el acceso a las rutas directas y al filtro de otra área. Al retirar el aporte desaparecieron el detalle y la actividad del listado colaborador. |
| Consulta del intendente | Desde el navegador abrió el consolidado, la cifra de una dirección y el aporte. El resumen anual mostró doce meses. Las escrituras y la administración de usuarios quedaron fuera de su permiso. |
| Archivo, cuenta inactiva y 2FA pendiente | El servidor rechazó las mutaciones del proyecto archivado y las solicitudes con sesión inactiva o pendiente. También aplicó un cambio de área con el mismo token de acceso. |
| Error de red y concurrencia | El navegador perdió la respuesta de un alta ya guardada y el reintento devolvió una sola tarjeta. Un movimiento de Kanban fallido revirtió su estado. SQLite y MariaDB conservaron un solo tablero ante peticiones concurrentes. |
| Escritorio y móvil | Chromium permitió crear, programar, consultar y finalizar desde escritorio y desde un viewport móvil de 390 px sin depender del arrastre. Se abrieron los Kanban originales, Gantt y los indicadores de proyecto y obra. |

Se verificó el arranque y la migración en SQLite y en MariaDB 11.4.8. Se compararon las filas previas antes y después de subir, bajar y volver a subir la revisión. Se comprobó también el esquema SQLite con `flask db check`.
