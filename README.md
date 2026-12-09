# Picho Party — proyecto inicial

Este paquete contiene el proyecto frontend de Picho Party con React, Vite, TypeScript y una configuración inicial de PWA.

## Requisitos
- Node.js instalado (incluye npm).
- Visual Studio Code (opcional, recomendado).

## Ejecutar en Windows
1. Extraé el ZIP.
2. Abrí la carpeta `picho-party` en VS Code.
3. Abrí **Terminal → New Terminal**.
4. Si la terminal es PowerShell y bloquea `npm.ps1`, elegí **Command Prompt** o abrí CMD de Windows y navegá hasta esta carpeta.
5. Ejecutá:

   ```cmd
   npm install
   npm run dev
   ```

6. Abrí la dirección local que muestre Vite (normalmente http://localhost:5173).

## Estado real del proyecto
Esta es una base de desarrollo reconstruida para que puedas abrirla y ejecutarla. La pantalla de inicio es una interfaz frontend; los botones todavía no crean ni conectan salas online. El backend multijugador, autenticación, base de datos, almacenamiento de fotos, reglas de partida, chat, votación, reconexión e historial deben implementarse y probarse antes de considerarla una app funcional online.

La PWA tiene un manifiesto e icono iniciales. Para instalarla en celulares deberá publicarse bajo HTTPS y probarse en los navegadores compatibles.

## Próximo paso de desarrollo
Configurar un proyecto Supabase y diseñar/implementar las operaciones de servidor con políticas de seguridad (RLS). Nunca coloques una clave `service_role` en el frontend. La clave pública `anon` puede usarse en el cliente únicamente junto con políticas RLS correctas.
