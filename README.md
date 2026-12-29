# NEXUS Browser

A desktop browser starter built with Electron for Windows 10/11.

## Requirements
- Node.js 20 LTS or newer
- Windows 10/11 (64-bit)

## Run locally
```powershell
npm install
npm start
```

## Build Windows installer
```powershell
npm run dist
```
The installer is generated in `dist/`.

## Security
The application UI runs with context isolation, sandboxing and Node integration disabled. Website content is isolated in Electron BrowserViews and communicates with the app only through a narrow IPC interface. Do not disable Windows Defender or your antivirus to build or run this project.

## Current scope
This is an initial MVP: one browser window, address/search bar, back, forward, reload, home and new-tab support. It is not yet a full replacement for Chrome/Edge and does not include sync, extensions or password storage.
