#!/usr/bin/env bash
# Genera reserva/twitch-reserva.wgt: la app de fgl27 (GPL-3.0) con el proxy de anuncios cambiado a Luminous
# y activado de fábrica. Solo sirve para directos; si el proxy falla, la app pide el vídeo a Twitch.
set -euo pipefail
cd "$(dirname "$0")/.."
commit=ca315126b2c432cab82df746c7998e29ad10ae0f
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git clone -q https://github.com/fgl27/smarttv-twitch "$tmp/src"
git -C "$tmp/src" checkout -q "$commit"
python3 -I - "$tmp/src/app" <<'PY'
import re, sys, pathlib
app = pathlib.Path(sys.argv[1])
def cambia(archivo, patron, nuevo):
    f = app / archivo
    texto, n = re.subn(patron, nuevo, f.read_text(), count=1)
    if n != 1:
        sys.exit(f"reserva: no encuentro {patron!r} en {archivo}")
    f.write_text(texto)
cambia("specific/Play.js", r"'https://api\.ttv\.lol/playlist/'", "'https://eu.luminous.dev/playlist/'")
cambia("specific/Play.js", r"var ttv_lol_headers = \[.*?\]\];", "var ttv_lol_headers = [];")
cambia("specific/Settings.js", r"(ttv_lolProxy: \{[^}]*?defaultValue: )1", r"\g<1>2")
PY
cp "$tmp/src/LICENSE" "$tmp/src/app/LICENSE"
rm -f reserva/twitch-reserva.wgt
(cd "$tmp/src/app" && zip -qr9X "$OLDPWD/reserva/twitch-reserva.wgt" .)
git -C "$tmp/src" diff > reserva/cambios.patch
echo "hecho: reserva/twitch-reserva.wgt"
