#!/usr/bin/env bash
# Run on the Linux server to apply a release zip.
# Usage: bash server-deploy.sh <zip> [base_dir] [www_dir] [api_dir]
set -euo pipefail

ZIP="${1:?Usage: server-deploy.sh <zip> [base_dir] [www_dir] [api_dir]}"
BASE_DIR="${2:-/var/www/francoisandkaitlyn}"
WWW_DIR="${3:-$BASE_DIR/www}"
API_DIR="${4:-$BASE_DIR/api}"
STAGING="$(mktemp -d)"
BACKUP="$(mktemp -d)"

cleanup() { rm -rf "$STAGING" "$BACKUP"; }
trap cleanup EXIT

for cmd in unzip npm; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "ERROR: '$cmd' is not installed. On Ubuntu: apt install -y unzip && install Node 20 (see DEPLOY.md)" >&2
    exit 1
  fi
done

if [[ ! -f "$ZIP" ]]; then
  echo "ERROR: zip not found: $ZIP" >&2
  exit 1
fi

sync_dir() {
  local src="$1"
  local dest="$2"
  mkdir -p "$dest"
  if command -v rsync >/dev/null 2>&1; then
    rsync -a --delete "$src" "$dest"
  else
    rm -rf "${dest:?}"/*
    cp -a "$src." "$dest/"
  fi
}

echo "==> Extracting release..."
unzip -q "$ZIP" -d "$STAGING"

if [[ ! -d "$STAGING/api" || ! -d "$STAGING/www" ]]; then
  echo "ERROR: zip must contain api/ and www/ folders" >&2
  exit 1
fi

mkdir -p "$API_DIR/data" "$API_DIR/credentials" "$API_DIR/logs" "$WWW_DIR"

PRESERVE=(
  "$API_DIR/.env"
  "$API_DIR/credentials/google-key.json"
  "$API_DIR/data/rsvps.json"
  "$API_DIR/data/rsvp_log.json"
)

echo "==> Backing up files to preserve..."
for f in "${PRESERVE[@]}"; do
  if [[ -f "$f" ]]; then
    cp -a "$f" "$BACKUP/"
  fi
done

FIRST_INSTALL=0
if [[ ! -f "$API_DIR/dist/index.js" ]]; then
  FIRST_INSTALL=1
  echo "==> First install detected"
fi

echo "==> Updating API code at $API_DIR ..."
mkdir -p "$API_DIR/dist"
sync_dir "$STAGING/api/dist/" "$API_DIR/dist/"
cp -a "$STAGING/api/package.json" "$API_DIR/"
cp -a "$STAGING/api/package-lock.json" "$API_DIR/"
cp -a "$STAGING/api/ecosystem.config.cjs" "$API_DIR/"

if [[ -f "$STAGING/api/.env.example" && ! -f "$API_DIR/.env" ]]; then
  cp -a "$STAGING/api/.env.example" "$API_DIR/.env"
  echo "    Created .env from .env.example - edit it before going live!"
fi

if [[ "$FIRST_INSTALL" -eq 1 && -d "$STAGING/api/data" ]]; then
  echo "==> Seeding data/ (first install only)..."
  sync_dir "$STAGING/api/data/" "$API_DIR/data/"
fi

echo "==> Restoring preserved files..."
for f in "${PRESERVE[@]}"; do
  base="$(basename "$f")"
  if [[ -f "$BACKUP/$base" ]]; then
    cp -a "$BACKUP/$base" "$f"
  fi
done

echo "==> Updating website at $WWW_DIR ..."
sync_dir "$STAGING/www/" "$WWW_DIR/"

echo "==> Installing API dependencies..."
cd "$API_DIR"
npm ci --omit=dev

echo "==> Restarting API..."
if command -v pm2 >/dev/null 2>&1; then
  if pm2 describe wedding-api >/dev/null 2>&1; then
    pm2 reload ecosystem.config.cjs --update-env
  else
    pm2 start ecosystem.config.cjs
    pm2 save
  fi
else
  echo "WARNING: pm2 not found. Start manually: cd $API_DIR && node dist/index.js"
fi

echo ""
echo "Done."
echo "  Website: $WWW_DIR"
echo "  API:     $API_DIR (port 4000 via PM2)"
if [[ "$FIRST_INSTALL" -eq 1 ]]; then
  echo ""
  echo "First install checklist:"
  echo "  1. Edit $API_DIR/.env (SPREADSHEET_ID, ALLOWED_ORIGINS, SYNC_SECRET, TRUST_PROXY=1)"
  echo "  2. Add $API_DIR/credentials/google-key.json"
  echo "  3. nginx: static site -> $WWW_DIR, api subdomain -> http://127.0.0.1:4000"
  echo "     See scripts/nginx/ in the repo and DEPLOY.md"
  echo "  4. pm2 save && pm2 startup   (survive reboot)"
fi
