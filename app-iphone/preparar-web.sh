#!/bin/sh
# Construye la web y la copia a app-iphone/Web (la carpeta que la app lleva adentro).
# Correr antes de compilar en Xcode cada vez que cambie la web.
set -e
cd "$(dirname "$0")/../website"
npx vite build
rm -rf ../app-iphone/Web
cp -R dist ../app-iphone/Web
find ../app-iphone/Web -name '.*' -prune -exec rm -rf {} +
echo "Listo: app-iphone/Web actualizado."
