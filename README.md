# NEXUS Browser 2.0 — Windows 11
Navegador experimental basado en Electron/Chromium. Pestañas múltiples y perfiles separados, favoritos persistentes, historial y descargas de la sesión, configuración de proxy por perfil y bloqueo básico de rastreadores.

## Ejecutar
Node.js 22.12+ y Windows x64. npm install; npm test; npm run smoke; npm start.
npm run dist genera el instalador NSIS en dist/. GitHub Actions ejecuta pruebas de política, prueba de arranque y aislamiento con servidor local, compila y publica el artefacto ZIP.

## Privacidad y seguridad
Las sesiones de cada perfil usan particiones en memoria (sin persist:), caché desactivada y limpieza al cerrar normalmente. El historial y la lista de descargas son temporales; archivos descargados, favoritos y ajustes permanecen. No garantiza borrado de rastros del sistema (memoria virtual, DNS, archivos descargados, etc.). Permisos web denegados por defecto. No se falsifica la huella digital; no incluye VPN ni garantiza anonimato. El proxy externo puede observar tráfico y no cubre necesariamente todos los protocolos. Lista de rastreo pequeña, no exhaustiva.
Las páginas remotas se ejecutan en WebContentsView sin preload, Node, webview ni acceso a IPC; interfaz local con CSP y validación de origen IPC. Solo HTTP/HTTPS y sin aceptación custom de certificados inválidos. Electron requiere actualizaciones periódicas; no es una auditoría de seguridad completa.
Instalador experimental sin firma digital; no desactive el antivirus. No usar para datos sensibles hasta revisar las dependencias y validar seguridad.
