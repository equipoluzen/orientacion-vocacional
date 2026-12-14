#!/usr/bin/env bash
# Build estático para GitHub Pages (sin servidor ni IA).
# Uso: PAGES_BASE_PATH=/orientacion-vocacional bash scripts/build-pages.sh
# Lo que necesita servidor (API, vuelta del login, proxy) se aparta durante el build y se restaura siempre.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .static-stash
restore() {
  [ -d .static-stash/api ] && mv .static-stash/api src/app/api
  [ -d .static-stash/auth ] && mv .static-stash/auth src/app/auth
  [ -f .static-stash/proxy.ts ] && mv .static-stash/proxy.ts src/proxy.ts
  rmdir .static-stash 2>/dev/null || true
  # Vuelve a generar los tipos de rutas (RouteContext, PageProps) con todas las rutas.
  npx next typegen >/dev/null 2>&1 || true
}
trap restore EXIT
mv src/app/api .static-stash/api
mv src/app/auth .static-stash/auth
mv src/proxy.ts .static-stash/proxy.ts
# Los tipos que genera "next dev" nombran las rutas apartadas y rompen el chequeo de tipos.
rm -rf .next/dev/types .next/types
NEXT_PUBLIC_STATIC_EXPORT=1 npx next build
touch out/.nojekyll
echo "Sitio estático en ./out"
