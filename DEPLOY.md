# Deploying to a Linux server (PM2 + nginx)

This guide covers **first-time setup** on a bare Linux VPS (no control panel) and the **one-command update workflow** from your PC.

---

## Overview

| Piece | What it is | URL |
|-------|------------|-----|
| **Frontend** | Static React build | `https://francoisandkaitlyn.co.za` |
| **Backend** | Node.js API via **PM2** (port 4000, localhost only) | `https://api.francoisandkaitlyn.co.za` |
| **Web server** | **nginx** serves static files + reverse-proxies the API | |
| **Data source** | Google Sheets | Synced on startup + hourly |

The API listens on `127.0.0.1:4000`. nginx terminates SSL and proxies `api.yourdomain.com` to it. Do **not** expose port 4000 in your firewall.

---

## Part 1 — One-click deploy from your PC

After the server is set up once, every update is:

```powershell
.\deploy.ps1
```

Or in Cursor/VS Code: **Terminal → Run Build Task** (Ctrl+Shift+B).

### What `deploy.ps1` does

1. Builds backend + frontend (`release.ps1`)
2. Creates `release/francoisandkaitlyn-upload.zip`
3. Uploads the zip to your server via SCP
4. Runs `server-deploy.sh` on the server (updates files, `npm ci`, **PM2 reload**)
5. **Preserves** live data on the server (`rsvps.json`, `.env`, Google credentials)

### Configure once on your PC

```powershell
Copy-Item deploy.config.example.json deploy.config.json
```

Edit `deploy.config.json`:

```json
{
  "ApiUrl": "https://api.francoisandkaitlyn.co.za",
  "SiteDomain": "francoisandkaitlyn.co.za",
  "SshHost": "203.0.113.50",
  "SshUser": "deploy",
  "SshPort": 22,
  "SshKeyPath": "C:\\Users\\you\\.ssh\\id_ed25519",
  "RemotePath": "/var/www/francoisandkaitlyn",
  "WwwPath": "/var/www/francoisandkaitlyn/www",
  "ApiPath": "/var/www/francoisandkaitlyn/api",
  "RemoteZipPath": "/tmp/francoisandkaitlyn-upload.zip"
}
```

**SSH key:** Generate one if needed (`ssh-keygen -t ed25519`) and add the public key to the server (`~/.ssh/authorized_keys`).

**Test SSH:**

```powershell
ssh -i C:\Users\you\.ssh\id_ed25519 deploy@YOUR_SERVER_IP
```

---

## Part 2 — First-time server setup

Do this once on your VPS (Ubuntu/Debian assumed). Replace domain names and paths with yours.

### 2.1 DNS

At your domain registrar, add **A records** pointing to your server IP:

| Host | Type | Value |
|------|------|-------|
| `@` | A | your server IP |
| `www` | A | your server IP |
| `api` | A | your server IP |

Wait for DNS to propagate (often 5–30 minutes).

### 2.2 Server prep (Node, PM2, directories)

SSH into the server and run the helper script from the repo (or copy it up):

```bash
# Optional: clone repo or scp scripts/server-first-setup.sh to the server
bash server-first-setup.sh /var/www/francoisandkaitlyn
```

Or install manually:

```bash
# Node 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs unzip curl

# PM2
sudo npm install -g pm2

# App directories
sudo mkdir -p /var/www/francoisandkaitlyn/{www,api/data,api/credentials,api/logs}
sudo chown -R $USER:$USER /var/www/francoisandkaitlyn
```

### 2.3 First deploy from your PC

With `deploy.config.json` filled in:

```powershell
.\deploy.ps1
```

This uploads code. The API will not work until `.env` and Google credentials are in place (next steps).

### 2.4 Google Sheets credentials on server

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project.
2. Enable **Google Sheets API**.
3. Create a **Service Account** → Keys → Add key → JSON.
4. Save on the server:

   ```bash
   nano /var/www/francoisandkaitlyn/api/credentials/google-key.json
   chmod 600 /var/www/francoisandkaitlyn/api/credentials/google-key.json
   ```

5. Share your wedding Google Sheet with the service account email (Editor access).

### 2.5 API environment file

```bash
nano /var/www/francoisandkaitlyn/api/.env
```

```env
NODE_ENV=production
PORT=4000
LOG_LEVEL=INFO
TRUST_PROXY=1

SPREADSHEET_ID=your_sheet_id_from_url

ALLOWED_ORIGINS=https://francoisandkaitlyn.co.za,https://www.francoisandkaitlyn.co.za

SYNC_SECRET=choose_a_long_random_string_here
```

**SPREADSHEET_ID:** From the sheet URL  
`https://docs.google.com/spreadsheets/d/THIS_PART/edit`

Start / restart the API:

```bash
cd /var/www/francoisandkaitlyn/api
npm ci --omit=dev
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup   # run the command it prints so PM2 survives reboot
```

Check logs:

```bash
pm2 status
pm2 logs wedding-api
```

You should see “Full sync triggered” and sheet sync messages.

### 2.6 nginx — main website (static frontend)

Install nginx and Certbot:

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
```

Copy the example config from the repo (`scripts/nginx/site.conf.example`), set `root` to your `WwwPath`:

```bash
sudo nano /etc/nginx/sites-available/francoisandkaitlyn.co.za
```

Key parts:

```nginx
root /var/www/francoisandkaitlyn/www;
index index.html;

location / {
    try_files $uri $uri/ /index.html;
}
```

Enable and test:

```bash
sudo ln -s /etc/nginx/sites-available/francoisandkaitlyn.co.za /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d francoisandkaitlyn.co.za -d www.francoisandkaitlyn.co.za
```

The `try_files` fallback is required for React Router routes like `/invite/:token`.

### 2.7 nginx — API subdomain (reverse proxy to PM2)

Copy `scripts/nginx/api.conf.example`:

```bash
sudo nano /etc/nginx/sites-available/api.francoisandkaitlyn.co.za
```

```nginx
server {
    listen 80;
    server_name api.francoisandkaitlyn.co.za;

    location / {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable, reload, SSL:

```bash
sudo ln -s /etc/nginx/sites-available/api.francoisandkaitlyn.co.za /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d api.francoisandkaitlyn.co.za
```

### 2.8 Firewall

Allow HTTP/HTTPS only; block public access to port 4000:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

### 2.9 Verify

| Check | Expected |
|-------|----------|
| `https://francoisandkaitlyn.co.za` | Wedding site loads |
| `https://francoisandkaitlyn.co.za/invite/YOUR_TOKEN` | Invite page with guests |
| `https://api.francoisandkaitlyn.co.za/api/website-info` | JSON (story, menu, etc.) |
| Submit test RSVP | Row appears in Google Sheet **RSVPs** tab |
| Edit sheet → wait ~1 hr or restart API | Site reflects changes |

---

## Google Sheets setup

The backend uses **Google Sheets** with specific tab names — not Excel files on your PC.

Required tabs: see [backend/SHEETS_SETUP.md](backend/SHEETS_SETUP.md).

**Sync behaviour:**

- **Sheet → site:** On API startup + every hour.
- **Site → sheet:** RSVPs and song requests save locally first, then append to the sheet in batches.

**Manual sync** (after bulk sheet edits):

```bash
curl -X POST https://api.francoisandkaitlyn.co.za/api \
  -H "Authorization: Bearer YOUR_SYNC_SECRET"
```

---

## Day-to-day workflow

1. Edit code locally (sheet content can be edited in Google Sheets directly).
2. Run `.\deploy.ps1` (or Ctrl+Shift+B in Cursor).
3. Site and API update in ~1–2 minutes. Guest RSVPs on the server are **not** overwritten.

**Skip rebuild** (re-upload last zip only):

```powershell
.\deploy.ps1 -SkipBuild
```

---

## File layout on server

```text
/var/www/francoisandkaitlyn/
├── www/                    ← nginx document root (static React build)
├── api/
│   ├── dist/               ← compiled Node app
│   ├── data/               ← JSON cache + live RSVPs
│   ├── credentials/
│   │   └── google-key.json
│   ├── logs/               ← PM2 stdout/stderr
│   ├── .env
│   ├── ecosystem.config.cjs
│   └── package.json
└── server-deploy.sh        ← updated each deploy
```

---

## PM2 commands (reference)

| Command | Purpose |
|---------|---------|
| `pm2 status` | Is `wedding-api` running? |
| `pm2 logs wedding-api` | Tail API logs |
| `pm2 reload ecosystem.config.cjs` | Zero-downtime reload (deploy script does this) |
| `pm2 restart wedding-api` | Hard restart |
| `pm2 save` | Persist process list |
| `pm2 startup` | Generate systemd hook for reboot |

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| CORS errors in browser | `ALLOWED_ORIGINS` in `.env` must include your exact site URL (https, no trailing slash) |
| API 502 / bad gateway | `pm2 status` — is `wedding-api` running? Check `pm2 logs wedding-api` |
| Sheet not syncing | Check `google-key.json`, sheet shared with service account, `SPREADSHEET_ID` correct |
| Invite link “invalid” | `Invites` / `Guests` tabs synced — trigger manual sync or restart API |
| SSH deploy fails | Test `ssh user@host` manually; check `SshKeyPath` in `deploy.config.json` |
| Wrong API URL in frontend | `ApiUrl` in `deploy.config.json` must match production; rebuild (don’t use `-SkipBuild`) |
| `/invite/...` 404 on refresh | nginx needs `try_files ... /index.html` (see site.conf.example) |

---

## Security checklist

- [ ] `google-key.json` chmod 600, never in git
- [ ] Strong random `SYNC_SECRET` in production
- [ ] SSL on both main domain and api subdomain (Certbot)
- [ ] Port 4000 not exposed in firewall
- [ ] `NODE_ENV=production` and `TRUST_PROXY=1`
