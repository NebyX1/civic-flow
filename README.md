# CivicFlow

CivicFlow permite gestionar proyectos, tareas y obras de la Intendencia Departamental de Lavalleja.

- [Frontend](frontend/README.md) con React, TypeScript y Fluent UI.
- [Backend](backend/README.md) con Flask, API REST, panel administrativo y migraciones de base de datos.
- [Arquitectura](arquitectura.md) del sistema.
- [Planificación](docs/planificacion.md) integrada a los tableros.

## Prueba local

Usá Node.js 24 y Python 3.11. En `backend/`, creá y activá el entorno virtual, instalá `requirements.txt` y compilá el panel administrativo con `npm ci` y `npm run build`. Copiá `.env.example` a `.env` y configurá `FLASK_ENV=development`. La plantilla usa SQLite para la prueba local.

```sh
python -m flask --app wsgi:app init-db
python -m flask --app wsgi:app seed-demo
python -m flask --app wsgi:app run
```

`seed-demo` es opcional y carga cuentas y proyectos de muestra en una base local. En desarrollo se muestra el código de verificación de acceso en la pantalla de inicio de sesión.

En otra terminal, desde `frontend/`, ejecutá `npm ci` y `npm run dev`. Abrí `http://127.0.0.1:5173` para usar el cliente web.

Para producción, configurá `FLASK_ENV=production` y una `SECRET_KEY` aleatoria y persistente en el entorno de despliegue. Las plantillas `.env.example` están versionadas para documentar las variables.
