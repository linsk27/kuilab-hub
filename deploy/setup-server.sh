#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/opt/kuilab"
echo "==> [KuiLab] Checking Node.js runtime..."
if ! command -v node >/dev/null 2>&1; then
  echo "ERROR: node is not installed. Please install Node.js 20+ (e.g. via nvm or NodeSource)."
  exit 1
fi
echo "    Node: $(node -v)"

mkdir -p "$APP_DIR/data"

echo "==> [KuiLab] Installing systemd service..."
cp "$APP_DIR/deploy/kuilab.service" /etc/systemd/system/kuilab.service
systemctl daemon-reload
systemctl enable kuilab
systemctl restart kuilab

if command -v nginx >/dev/null 2>&1; then
  echo "==> [KuiLab] Configuring Nginx..."
  if [ -d /etc/nginx/conf.d ]; then
    cp "$APP_DIR/deploy/nginx-kuilab.conf" /etc/nginx/conf.d/kuilab.conf
  elif [ -d /etc/nginx/sites-available ]; then
    cp "$APP_DIR/deploy/nginx-kuilab.conf" /etc/nginx/sites-available/kuilab
    ln -sf /etc/nginx/sites-available/kuilab /etc/nginx/sites-enabled/kuilab
  fi
  nginx -t && systemctl reload nginx
else
  echo "WARN: nginx not found. Service is listening on http://127.0.0.1:3000."
fi

sleep 1
echo "==> [KuiLab] Health check:"
curl -fsS http://127.0.0.1:3000/api/health
echo ""
echo "==> [KuiLab] Deployment complete!"
