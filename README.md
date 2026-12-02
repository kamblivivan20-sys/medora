# Medora Clinic Network

Private multi-clinic healthcare platform: patient portal, physician portal, clinic desk,
encrypted records, emergency QR passes and appointment booking.

Built with Next.js 16, Prisma (SQLite) and Tailwind CSS 4.

---

## Run it on your computer

```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env — then fill in the values (npm run secrets helps)
npx prisma db push          # creates prisma/dev.db
npm run seed                # creates the platform director login
npm run dev                 # open http://localhost:3000
```

---

## Put it online (Railway)

The site stores its database and the encrypted lab-report PDFs **on disk**, so it needs a host
with a permanent disk. These steps use [Railway](https://railway.com) with a **volume**.

### 1. Upload the code to GitHub

1. Create a **private** repository on GitHub (e.g. `medora`).
2. Upload **only the `medora-nextjs` folder**. The `.gitignore` already keeps out
   `.env`, `prisma/dev.db`, `storage/` and `backups/` — these contain secrets and patient data.
3. Before uploading, double-check that `.env` and `prisma/dev.db` are **not** in the upload.

### 2. Create the Railway service

1. Sign in to Railway with your GitHub account → **New Project → Deploy from GitHub repo** → pick `medora`.
2. The first deploy will fail — that's expected, the settings aren't in yet.

### 3. Add a volume (the permanent disk)

1. On the project canvas, right-click → **Volume**, and attach it to the Medora service.
2. Set the **mount path** to: `/data`

### 4. Generate fresh secrets

On your computer, inside the `medora-nextjs` folder, run:

```bash
npm run secrets
```

It prints a block of `NAME="value"` lines, plus your **director username, password and access key**.
Save those three and `E2EE_MASTER_KEY` in a password manager — **if `E2EE_MASTER_KEY` is lost,
encrypted patient records can never be read again.**

Use these new secrets for the live site, not the ones in your local `.env`.

### 5. Add the variables in Railway

Service → **Variables** → **Raw Editor**, paste the block from step 4, then add:

```
DATABASE_URL="file:/data/medora.db"
LAB_STORAGE_DIR="/data/lab-reports"
BACKUP_DIR="/data/backups"
BACKUP_KEEP="14"
NEXT_PUBLIC_APP_URL="https://YOUR-DOMAIN"
EMAIL_USER="your-sending-address@gmail.com"
EMAIL_PASS="your-16-letter-app-password"
```

> **Email:** without `EMAIL_USER`/`EMAIL_PASS` the site silently skips every email —
> including password-reset codes. For Gmail, turn on 2-Step Verification, then create an
> **App Password** (Google Account → Security → App passwords) and use that here.

### 6. Service settings

Service → **Settings**:

- **Healthcheck path:** `/api/health`
- **Start command:** leave empty (uses `npm start`, which prepares the database, creates the
  director login and starts the site).
- **Region:** pick the one closest to India that your plan offers.

Then click **Deploy**. When the health check turns green, the site is live.

### 7. Domain and HTTPS

1. Settings → **Networking** → **Generate Domain** gives you a free `*.up.railway.app` address.
2. For your own domain (e.g. `medora.in`): **Custom Domain** → enter it → add the record Railway
   shows at your domain registrar. HTTPS is set up automatically.
3. Update `NEXT_PUBLIC_APP_URL` to the final address and redeploy — the emergency QR codes use it.

### 8. Check it works

- `https://YOUR-DOMAIN/api/health` → `{"status":"ok"}`
- Register a test clinic, a doctor and a patient; book an appointment; try "Reset password"
  and confirm the email arrives.
- Sign in to the director vault at `/vault-9x4k2m` with the username, password and access key
  from step 4.

---

## Backups

- **Automatic:** with `BACKUP_DIR` set, the live site saves a copy of the database every
  24 hours and keeps the newest `BACKUP_KEEP` copies.
- These backups sit on the same volume as the live data, so they protect against mistakes
  but **not** against losing the volume. Every week or so, also download a backup to your own
  computer (Railway → the volume → files), or use Railway's volume backup feature if your plan has it.
- **Manual (local):** `npm run backup` saves a copy to `./backups/`.

## Updating the live site

Upload changes to GitHub → Railway rebuilds and redeploys automatically. The database and
lab files on the volume are kept. Database structure changes from `prisma/schema.prisma` are
applied on start (`prisma db push`); it stops instead of deleting data if a change would lose data.

## Before real patients use it

- Add a privacy policy, terms of use and a consent step (India's DPDP Act).
- Remove test clinics, doctors and patients — start the live site with an empty database.
- For many clinics or heavy use, move to a hosted Postgres database and cloud file storage.
