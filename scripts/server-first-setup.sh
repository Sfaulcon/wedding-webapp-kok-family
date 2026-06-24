#!/usr/bin/env bash
# One-time Linux server prep: Node.js, PM2, app directories, optional nginx.
# Run on the server as a user that will own the app (not necessarily root).
#
# Usage:
#   bash server-first-setup.sh
#   bash server-first-setup.sh /var/www/francoisandkaitlyn
#
set -euo pipefail

BASE_DIR="${1:-/var/www/francoisandkaitlyn}"
WWW_DIR="$BASE_DIR/www"
API_DIR="$BASE_DIR/api"

echo "==> Wedding site first-time server setup"
echo "    Base directory: $BASE_DIR"
echo ""

need_sudo() {
  if [[ "$EUID" -ne 0 ]] && ! sudo -n true 2>/dev/null; then
    echo "Some steps need sudo (apt, nginx). You may be prompted for your password."
  fi
}

install_node_if_missing() {
  if command -v node >/dev/null 2>&1; then
    echo "==> Node.js already installed: $(node -v)"
    return
  fi
  need_sudo
  echo "==> Installing Node.js 20 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
  echo "    Installed: $(node -v)"
}

install_pm2_if_missing() {
  if command -v pm2 >/dev/null 2>&1; then
    echo "==> PM2 already installed: $(pm2 -v)"
    return
  fi
  echo "==> Installing PM2 globally..."
  sudo npm install -g pm2
}

install_tools_if_missing() {
  need_sudo
  local missing=()
  for cmd in unzip curl; do
    command -v "$cmd" >/dev/null 2>&1 || missing+=("$cmd")
  done
  if ((${#missing[@]})); then
    echo "==> Installing: ${missing[*]}"
    sudo apt-get update
    sudo apt-get install -y "${missing[@]}"
  fi
}

create_directories() {
  echo "==> Creating directories..."
  mkdir -p "$WWW_DIR" "$API_DIR/data" "$API_DIR/credentials" "$API_DIR/logs"
  echo "    $WWW_DIR"
  echo "    $API_DIR"
}

pm2_startup_hint() {
  if ! command -v pm2 >/dev/null 2>&1; then
    return
  fi
  echo ""
  echo "==> PM2 startup on reboot"
  echo "    After your first deploy and 'pm2 start', run:"
  echo "      pm2 save"
  echo "      pm2 startup"
  echo "    Copy and run the command that pm2 startup prints."
}

nginx_hint() {
  echo ""
  echo "==> Web server (nginx)"
  echo "    Example configs are in the repo: scripts/nginx/"
  echo "    1. sudo apt install -y nginx certbot python3-certbot-nginx"
  echo "    2. Copy site.conf.example and api.conf.example; set root/proxy paths to:"
  echo "         www: $WWW_DIR"
  echo "         api: http://127.0.0.1:4000"
  echo "    3. sudo nginx -t && sudo systemctl reload nginx"
  echo "    4. sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com -d api.yourdomain.com"
  echo ""
  echo "    Do NOT expose port 4000 publicly — only nginx should reach the API."
}

install_node_if_missing
install_pm2_if_missing
install_tools_if_missing
create_directories
pm2_startup_hint
nginx_hint

echo ""
echo "Done. Next steps:"
echo "  1. From your PC: configure deploy.config.json and run .\\deploy.ps1"
echo "  2. On server: edit $API_DIR/.env and add credentials/google-key.json"
echo "  3. Configure nginx (see scripts/nginx/) and DNS A records for @, www, api"
echo "  4. pm2 logs wedding-api   — verify sheet sync after first start"
