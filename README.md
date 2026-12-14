# Twitch sin anuncios (Samsung TV antiguas)

Módulo de [TizenBrew](https://github.com/reisxd/TizenBrew) que abre la app web de Twitch para teles (<https://samsung.tv.twitch.tv>) y evita los anuncios de los directos. Pensado para Tizen 5.0 (Chromium 63).

Cuando la lista de vídeo trae un anuncio, se pide la misma emisión como otro tipo de reproductor; si ninguna viene limpia, se quitan los trozos de anuncio. No usa servidores intermedios. Solo directos.

Además, cambia la app:

- **Explorar:** juegos de más a menos espectadores.
- **Dentro de un juego:** 20 canales en español y después 20 en inglés, de más a menos espectadores (no hay más páginas).
- **Canal:** se abre sin chat y en la calidad más alta; ambas cosas se pueden cambiar mientras se ve.

## Instalar
TizenBrew → Module Manager → Add → `Rakdoss/tv-tw@main`, y abrir «Twitch (ad-free)».

## App de reserva
Si el módulo no arranca: instalar `reserva/twitch-reserva.wgt` con Apps2Samsung (archivo propio). Es [la app de fgl27](https://github.com/fgl27/smarttv-twitch) (GPL-3.0) con el proxy de anuncios cambiado a `eu.luminous.dev` (ver `reserva/cambios.patch`). El vídeo pasa por ese servidor, que es de terceros.

## Probado
En una Tizen 5.0 (versión 1.0.2): arranca y en un primer minuto de directo no salió ningún anuncio. Las versiones 1.0.3 y 1.1.0 están probadas en Chrome de escritorio simulando la tele (1080p, cambio de fuente con un anuncio simulado; y en 1.1.0, las listas, el chat y la calidad contra Twitch de verdad). La app de reserva no se ha abierto aún.

## Créditos y licencias
Módulo: [fdjfnd222dd/twitch-tizenbrew](https://github.com/fdjfnd222dd/twitch-tizenbrew), que incluye [Riscooo/twitch-sin-anuncios](https://github.com/Riscooo/twitch-sin-anuncios), con la técnica de [TwitchAdSolutions](https://github.com/pixeltris/TwitchAdSolutions) (MIT, ver `LICENSE`). App de reserva: GPL-3.0 (licencia dentro del `.wgt`).
