# Arquitectura de CivicFlow

## 1. Resumen ejecutivo

CivicFlow está dividido en dos aplicaciones desacopladas:

- Un frontend SPA en React + TypeScript que implementa la interfaz principal para usuarios autenticados.
- Un backend en Flask que expone una API REST para la SPA y, en paralelo, un panel administrativo HTML renderizado del lado servidor.

La comunicación principal entre ambas capas ocurre por HTTP JSON sobre rutas `/api/*`, usando JWT Bearer para autenticación de la SPA. El backend también mantiene autenticación basada en sesión para el panel HTML `/admin/*`.

## 2. Visión general de alto nivel

```mermaid
flowchart LR
    U[Usuario navegador] --> F[Frontend React SPA]
    F -->|HTTP JSON + JWT| B[Backend Flask API]
    B --> D[(MariaDB o SQLite)]
    B --> M[Servicio de email]
    B --> R[(Redis opcional)]
    U --> A[Panel admin HTML Flask]
    A -->|Sesión + CSRF| B
```

## 3. Tecnologías usadas

### Frontend

| Capa | Tecnologías |
|---|---|
| Build y bundling | Vite 8, TypeScript 6, SWC |
| UI | React 19 |
| Routing | React Router 7 |
| Estado servidor | TanStack React Query 5 |
| Estado cliente | Zustand 5 con persistencia |
| HTTP | Axios |
| Formularios y validación | React Hook Form, Zod, `@hookform/resolvers` |
| Interfaz | Fluent UI v9 y CSS de distribución |
| UX | Notificaciones e iconos de Fluent UI, transiciones CSS |
| Visualización | Fluent UI Charts |
| Interacción drag and drop | `@dnd-kit/*` |
| Calidad | ESLint |

### Backend

| Capa | Tecnologías |
|---|---|
| Framework | Flask 3.1 |
| API y serialización | Flask + respuestas JSON manuales |
| ORM | Flask-SQLAlchemy 3.1 / SQLAlchemy 2 |
| Migraciones | Flask-Migrate + Alembic |
| Autenticación API | Flask-JWT-Extended |
| Autenticación panel admin | Flask-Login + sesiones |
| Seguridad web | Flask-WTF CSRF, Flask-CORS |
| Rate limiting | Flask-Limiter |
| Email | Flask-Mail |
| Base de datos | MariaDB en producción, SQLite como fallback de desarrollo |
| Servidor WSGI | Gunicorn |
| Contenedores | Docker |

## 4. Estructura general del repositorio

```text
CivicFlow/
├── backend/
│   ├── app/
│   │   ├── api/          # Endpoints REST por dominio
│   │   ├── admin/        # Panel HTML administrativo
│   │   ├── models/       # Modelos ORM y reglas de persistencia
│   │   ├── services/     # Integraciones auxiliares, como email
│   │   ├── templates/    # Plantillas Jinja del panel admin
│   │   ├── utils/        # Helpers compartidos
│   │   ├── config.py     # Configuración por variables de entorno
│   │   ├── extensions.py # Instancias Flask extension
│   │   └── __init__.py   # App factory y registro de blueprints
│   ├── migrations/       # Historial Alembic
│   ├── Dockerfile
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── api/          # Axios, Query Client y hooks por recurso
    │   ├── components/   # Componentes visuales y de dominio
    │   ├── pages/        # Pantallas por ruta
    │   ├── router/       # Router y guards de autenticación/rol
    │   ├── schemas/      # Esquemas Zod
    │   ├── store/        # Estado cliente persistido
    │   ├── styles/       # Estilos globales
    │   ├── types/        # Tipos TypeScript
    │   ├── App.tsx       # Layout raíz
    │   └── main.tsx      # Bootstrap de React
    ├── Dockerfile
    └── vite.config.ts
```

## 5. Arquitectura del frontend

### 5.1 Responsabilidades

El frontend implementa una SPA con navegación protegida por rol. Se encarga de:

- Renderizar vistas operativas de áreas, proyectos, tareas, obras y KPIs.
- Gestionar la sesión del usuario autenticado.
- Consumir la API REST y cachear resultados.
- Orquestar formularios, validación y feedback visual.

### 5.2 Bootstrap y composición principal

El punto de entrada es `src/main.tsx`, donde React monta la aplicación y envuelve el árbol con `QueryClientProvider` para habilitar TanStack Query.

El layout raíz vive en `src/App.tsx` y compone:

- `NavBar`
- `Outlet` de React Router para renderizado de páginas
- `Footer`
- `Toaster` global para notificaciones

Esto define una arquitectura UI basada en layout persistente + páginas anidadas.

### 5.3 Enrutado y control de acceso

La navegación se define en `src/router/Router.tsx` mediante `createBrowserRouter` y rutas anidadas.

Los guards viven en `src/router/Middleware.tsx`:

- `ProtectedRoute`: exige usuario autenticado.
- `LoginGuard`: redirige si ya existe sesión.
- `RoleHomeRedirect`: resuelve la home según rol.

Regla de navegación principal:

- `user` entra por `/area`.
- `admin` y `super_admin` entran por `/admin/areas`.

### 5.4 Gestión de estado

La arquitectura del estado separa dos preocupaciones:

- Estado remoto: TanStack Query maneja fetch, cache, invalidación y reintentos de datos del backend.
- Estado local de sesión: Zustand persiste `token` y `user` en almacenamiento del navegador usando la clave `gvl-auth`.

Esto reduce lógica manual de sincronización y deja el store local enfocado en autenticación.

### 5.5 Capa de acceso a datos

La capa API del frontend está organizada así:

- `src/api/axios.ts`: cliente Axios central.
- `src/api/queryClient.ts`: configuración global de cache.
- `src/api/hooks/*.ts`: hooks por recurso de negocio.

Patrones implementados:

- `baseURL` configurable por `VITE_API_URL`.
- Normalización automática para asegurar prefijo `/api`.
- Inyección del header `Authorization: Bearer <token>` desde Zustand.
- Manejo global de `401` para cerrar sesión y notificar expiración.
- Invalidación de queries tras mutaciones.

Cada dominio funcional expone hooks específicos, por ejemplo:

- `useAuth.ts`
- `useProjects.ts`
- `useTasks.ts`
- `useUnits.ts`
- `useUsers.ts`
- `useWorks.ts`
- `useAdmin.ts`

### 5.6 Organización funcional por dominio

La aplicación está segmentada por módulos de negocio:

- Áreas o unidades organizacionales.
- Proyectos.
- Tareas.
- Obras o procesos de trabajo.
- KPIs y tableros.
- Administración.
- Perfil de usuario.

Esto se refleja tanto en `pages/` como en `components/` y en los hooks de API, lo que mantiene alineadas las pantallas con los recursos del backend.

### 5.7 Validación, formularios y UX

El frontend usa:

- React Hook Form para formularios.
- Zod para validación tipada.
- Fluent UI Toaster para notificaciones.
- CSS para transiciones y animaciones que respetan la preferencia de movimiento reducido.
- Fluent UI Charts para métricas visuales y cronogramas.
- `@dnd-kit` para interacción drag and drop en vistas tipo board.

### 5.8 Estilos y build

La configuración Vite incorpora:

- `@vitejs/plugin-react-swc`
- `@fluentui/react-components`, `@fluentui/react-icons` y `@fluentui/react-charts`
- Alias `@` apuntando a `src`
- Proxy de desarrollo `/api -> http://localhost:5000`

Esto permite ejecutar frontend y backend por separado en desarrollo sin modificar el código de consumo HTTP.

## 6. Arquitectura del backend

### 6.1 Estilo arquitectónico

El backend sigue una arquitectura modular basada en Flask App Factory. Las responsabilidades principales están separadas en:

- Configuración.
- Extensiones compartidas.
- Blueprints REST.
- Panel administrativo HTML.
- Modelos ORM.
- Servicios auxiliares.
- Comandos CLI y migraciones.

La función `create_app` en `backend/app/__init__.py` centraliza el ensamblado de la aplicación.

### 6.2 Ciclo de inicialización

Durante el arranque, el backend:

1. Carga configuración desde variables de entorno.
2. Inicializa CORS de forma global.
3. Registra SQLAlchemy, Migrate, Mail, JWT, CSRF, Login Manager y Limiter.
4. Registra blueprints de salud, API pública/API privada y panel admin.
5. Exime la API REST del CSRF porque usa JWT Bearer.
6. Registra comandos CLI para inicialización, seed y sincronización de esquema.

### 6.3 Blueprints y superficies HTTP

Hay cuatro superficies funcionales principales:

- `health_bp`: endpoint de salud para observabilidad.
- `api_bp`: API REST bajo `/api`.
- `auth_public_bp`: alias de autenticación pública bajo `/auth`.
- `admin_bp`: panel administrativo HTML bajo `/admin`.

La coexistencia de `/api/auth/*` y `/auth/*` permite compatibilidad con distintos entornos de proxy o clientes.

### 6.4 Módulos REST por dominio

La API está particionada por recurso:

- `auth.py`: login en dos pasos, verificación 2FA, perfil, logout, cambio de contraseña.
- `users.py`: gestión de usuarios.
- `units.py`: gestión de áreas o unidades.
- `projects.py`: CRUD de proyectos.
- `tasks.py`: CRUD y cambios de estado de tareas.
- `works.py`: CRUD de obras, tareas internas, documentos y KPIs.
- `admin.py`: dashboard, auditoría y exportaciones.

### 6.5 Modelo de dominio y persistencia

El backend usa SQLAlchemy como capa de persistencia. Los modelos principales son:

- `User`
- `TwoFactorCode`
- `ActivityLog`
- `Unit`
- `Project`
- `Task`
- `Work`
- `WorkDocument`
- `WorkTask`
- `WorkTaskDocument`

Rasgos del modelo:

- Relaciones explícitas entre unidades, usuarios, proyectos, tareas y obras.
- Conversión a DTO manual con métodos `to_dict()`.
- Uso de timestamps UTC.
- Borrado en cascada en entidades dependientes.
- Cálculo de métricas derivadas, por ejemplo conteos de tareas y documentos.

El módulo de obras agrega una subarquitectura propia con:

- Obras de alto nivel (`Work`).
- Tareas internas de obra (`WorkTask`).
- Documentos asociados a obra y a tarea.
- KPIs agregados por obra.

### 6.6 Autenticación y autorización

La plataforma usa dos mecanismos de autenticación distintos, según el canal:

#### SPA

- Login por email y contraseña.
- Emisión de token temporal `2fa_pending`.
- Verificación de código de 6 dígitos enviado por email.
- Emisión posterior de JWT de acceso con claims de `role` y `unit_id`.

Características:

- Tokens por header `Authorization: Bearer`.
- Expiración de access token de 8 horas.
- Cierre de sesión del lado cliente con auditoría del evento.

#### Panel admin HTML

- Flask-Login con sesión de servidor.
- Protección CSRF para formularios HTML.
- `login_view` apuntando a `admin.login`.

La autorización se basa en roles:

- `user`
- `admin`
- `super_admin`

Los roles controlan acceso tanto a vistas del frontend como a endpoints del backend.

### 6.7 Seguridad transversal

Medidas implementadas en el backend:

- CORS configurable por variables de entorno.
- CSRF para el panel HTML.
- JWT con handlers explícitos para token ausente, inválido o expirado.
- Rate limiting con backend configurable, idealmente Redis.
- Cookies de sesión `HttpOnly`, `SameSite=Lax` y `Secure` fuera de debug.
- Logging de actividad mediante `ActivityLog`.

### 6.8 Configuración por entorno

La clase `Config` centraliza la configuración mediante `.env` y variables inyectadas. Variables clave:

- `SECRET_KEY`
- `JWT_SECRET_KEY`
- `DATABASE_URL` o `DATABASE_URI`
- `FRONTEND_URL`
- `CORS_ORIGINS`
- `MAIL_*`
- `REDIS_URL`
- `WORKS_UPLOAD_DIR`
- `WORKS_ALLOWED_*`
- `WORKS_MAX_FILE_SIZE`

Decisiones relevantes:

- SQLite actúa como fallback local si no se define base de datos externa.
- Redis es opcional; si no existe, el rate limiting cae en memoria.
- CORS se calcula dinámicamente y normaliza orígenes.

### 6.9 Servicios auxiliares

La carpeta `services/` concentra integraciones no HTTP. Actualmente destaca el servicio de email para 2FA.

La carpeta `utils/` contiene utilidades transversales, por ejemplo helpers de logging.

### 6.10 Panel administrativo del backend

Además de la SPA, el backend expone un panel HTML con Jinja templates en `backend/app/templates/admin/`.

Este panel cubre funciones operativas y de administración desde el servidor Flask, con autenticación basada en sesión. Es una superficie separada del frontend React y por eso conviven dos experiencias de UI dentro del mismo sistema.

## 7. Flujo de autenticación de la SPA

```mermaid
sequenceDiagram
    participant U as Usuario
    participant F as Frontend React
    participant B as Flask API
    participant E as Email

    U->>F: Ingresa email y contraseña
    F->>B: POST /api/auth/login
    B->>E: Enviar código 2FA
    B-->>F: pending_token
    U->>F: Ingresa código
    F->>B: POST /api/auth/verify-2fa
    B-->>F: access_token + user
    F->>F: Persistir sesión en Zustand
    F->>B: Requests autenticados con Bearer token
```

## 8. Flujo de datos principal

1. Una página consume un hook de `src/api/hooks`.
2. El hook ejecuta requests a través del cliente Axios central.
3. Axios agrega el JWT si existe sesión.
4. Flask valida token, rol y reglas del recurso.
5. SQLAlchemy consulta o muta la base de datos.
6. El backend responde JSON.
7. React Query cachea el resultado e invalida consultas cuando hay mutaciones.

## 9. Dominios funcionales identificados

Los módulos reales del sistema son:

- Autenticación con 2FA.
- Gestión de usuarios.
- Gestión de áreas o unidades.
- Gestión de proyectos.
- Gestión de tareas de proyecto.
- Gestión de obras y sus tareas internas.
- Gestión documental de obras.
- KPIs y tableros.
- Auditoría y exportaciones administrativas.

## 10. Build, despliegue y operación

### Frontend

- Se construye con Vite en una imagen Node 20 Alpine.
- El resultado estático se sirve con Nginx Alpine.
- `VITE_API_URL` se inyecta en build time.
- Nginx implementa fallback para SPA y healthcheck.

### Backend

- Se construye sobre Python 3.11 slim.
- Instala dependencias del sistema para MariaDB y utilidades como `curl`.
- Expone el puerto 5000.
- Define healthcheck sobre `/health`.
- Arranca mediante `entrypoint.sh`.

### Runtime del backend

Gunicorn está configurado con:

- `gthread` como worker class.
- Número de workers y threads configurable por variables de entorno.
- Logs a stdout y stderr para recolección por contenedores.
- Soporte para headers de proxy.

## 11. Decisiones de arquitectura relevantes

### Fortalezas

- Separación clara entre SPA, API REST y panel admin HTML.
- Modularidad por dominio tanto en frontend como en backend.
- Capa de datos de frontend consistente mediante React Query.
- App factory en backend, adecuada para testing y despliegue.
- Soporte explícito de roles y 2FA.
- Despliegue containerizado de ambas aplicaciones.

### Trade-offs

- Existen dos interfaces distintas para administración: SPA y panel HTML Flask, lo que aumenta mantenimiento si ambas evolucionan en paralelo.
- La serialización en backend es manual; simple y flexible, pero más propensa a duplicación que un esquema formal dedicado.
- El estado de sesión de la SPA depende de persistencia en navegador, por lo que la revocación real de tokens no parece centralizada.

## 12. Resumen arquitectónico final

CivicFlow implementa una arquitectura web desacoplada de dos capas principales:

- Frontend React/Vite orientado a experiencia SPA, con routing protegido, estado remoto cacheado y sesión persistida localmente.
- Backend Flask orientado a API REST y administración híbrida, con ORM relacional, autenticación JWT con 2FA, panel HTML por sesión y despliegue mediante Gunicorn en contenedor.

El diseño está organizado por dominios de negocio consistentes entre cliente y servidor, lo que facilita evolución modular de áreas, proyectos, tareas, obras y administración.
