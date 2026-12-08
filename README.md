# Picho Party — versión actualizada

Juego web multijugador de memes. Compatible con celulares y computadoras.

## Requisitos
- Node.js 18 o superior.
- Para jugar online desde distintas casas: alojar el proyecto en un servicio que ejecute Node.js y soporte WebSockets.
- Para jugar por LAN: todos los dispositivos deben estar en la misma Wi-Fi y el servidor debe ejecutarse en una computadora de esa red.

## Ejecutar
1. Descomprimí el ZIP.
2. Abrí una terminal en la carpeta `picho_party`.
3. Ejecutá `npm install`.
4. Ejecutá `npm start`.
5. Abrí `http://localhost:3000`.

## Reglas implementadas
- Hasta 12 jugadores.
- El anfitrión define la cantidad de rondas (entre 1 y 10) antes de que se carguen fotos.
- Cada jugador debe cargar exactamente una foto por ronda. Si son 4 rondas, cada jugador debe cargar 4 fotos.
- El servidor impide cargar más fotos que el límite y no permite iniciar si falta alguna.
- En cada ronda, el servidor mezcla las fotos aportadas para esa ronda y reparte una al azar a cada jugador.
- Cada jugador crea un meme con su imagen asignada.
- La votación muestra un meme por vez. El autor no puede votar su propio meme; los demás deben votar para que aparezca el siguiente.
- Las valoraciones son: Muy malo (-300), Malo (-200), Mediocre (-100), Normal (0), Bueno (+100), Muy bueno (+200), Excelente (+300).
- Al terminar todos los memes, se muestran los puntos de la ronda y la clasificación acumulada.
- Al finalizar la última ronda se muestra el ganador.

## Compartir por LAN
La computadora que ejecuta el servidor y los demás dispositivos deben estar conectados a la misma Wi-Fi. En los otros dispositivos abrí `http://IP-LOCAL-DE-LA-COMPUTADORA:3000`. Puede ser necesario permitir conexiones entrantes en el firewall.

## Publicar para compartir un enlace
Para jugar desde distintas redes, hay que desplegar el proyecto en un servicio de hosting que ejecute Node.js y soporte WebSockets. Este ZIP no incluye hosting ni crea automáticamente un dominio.

## Limitaciones de esta versión
- Las fotos se transfieren en memoria mediante Socket.IO; para un despliegue público estable conviene añadir almacenamiento de imágenes.
- El tamaño máximo de cada imagen está limitado aproximadamente a 2 MB.
- No se implementa reconexión y recuperación automática si un jugador pierde conexión durante la partida.
- El editor permite añadir, mover, eliminar y cambiar tamaño/color de textos; los textos se muestran sobre la imagen durante la votación y los resultados.
