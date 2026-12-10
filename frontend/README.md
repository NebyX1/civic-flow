# CivicFlow · Frontend

Cliente web de CivicFlow con React, Vite y Fluent UI.

## Desarrollo local

Con Node.js 24, instala las dependencias y abre el servidor de desarrollo.

```bash
npm ci
npm run dev
```

Vite dirige las solicitudes de `/api` a Flask en el puerto 5000. Para apuntar a otra API, configura `VITE_API_URL` con su URL base.

```bash
npm run lint
npm run typecheck
npm run build
```
