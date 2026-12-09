#!/bin/sh
# Compila la web (website/dist). Gradle la copia dentro de la app en cada compilación.
# Correr antes de compilar en Android Studio cada vez que cambie la web.
set -e
cd "$(dirname "$0")/.."
npm run build
echo "Listo: website/dist actualizado. Ahora compile la app en Android Studio."
