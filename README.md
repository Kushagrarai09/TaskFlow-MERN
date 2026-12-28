# TaskFlow — MERN application with native Node.js deployment

TaskFlow is a full-stack project and task management application built with MongoDB, Express, React and Node.js.

This branch, `deployment/no-docker`, provides a Docker-free deployment path:
- React + Vite frontend hosted on Vercel.
- Express API running directly on an Ubuntu EC2 instance with Node.js and PM2.
- MongoDB hosted on MongoDB Atlas (recommended for a small EC2 instance).
- GitHub Actions for tests, frontend build validation and optional SSH deployment.

The original Dockerfiles and Compose files are intentionally retained for local Docker learning. They are not used by this deployment path.

## Architecture

```text
Browser
  |
  | HTTPS
  v
Vercel — React + Vite
  |
  | HTTPS API requests (configure an HTTPS API hostname or a tested Vercel rewrite)
  v
AWS EC2 — Ubuntu
  |
  +-- Node.js 22
  +-- Express API (port 5000, managed by PM2)
  |
  | TLS connection
  v
MongoDB Atlas
```

## Project structure

- `client/`: React frontend.
- `server/`: Express API, routes, controllers, models and MongoDB connection.
- `server/ecosystem.config.cjs`: PM2 process configuration.
- `.github/workflows/ci.yml`: backend tests and frontend production build.
- `.github/workflows/deploy-ec2.yml`: manually triggered native EC2 deployment.

## Run locally without Docker

Requirements: Node.js 22+, npm, Git and a MongoDB instance (local MongoDB or Atlas).

### 1. Backend

PowerShell:

```powershell
cd server
Copy-Item .env.example .env
npm ci
npm run dev
```

Edit `server/.env` and set a working `MONGO_URI` and a long random `JWT_SECRET`. The API listens on `http://localhost:5000`.

Health check: `http://localhost:5000/api/health`.

### 2. Frontend

Open a second terminal:

```powershell
cd client
npm ci
npm run dev
```

Vite proxies `/api` requests to `http://localhost:5000`. Keep `VITE_API_BASE_URL` empty for local development unless you intentionally want a different API URL.

## Deploy the backend to AWS EC2 without Docker

### EC2 prerequisites

Create an Ubuntu EC2 instance and connect using SSH. Before deploying:
1. Install Git and Node.js 22.
2. Install PM2 globally: `sudo npm install --global pm2`.
3. Create a deployment directory, for example `/home/ubuntu/TaskFlow`.
4. Create `server/.env` on the EC2 instance. Never commit or upload this file to GitHub.
5. Configure MongoDB Atlas network access to allow the EC2 instance's outbound public IP, preferably a stable IP. Use a dedicated database user with only the required permissions.
6. Configure an HTTPS API endpoint. Do not expose MongoDB publicly or expose the API's port 5000 directly to the whole internet as the final production configuration.

### Backend environment on EC2

Create `server/.env` with real values:

```env
PORT=5000
NODE_ENV=production
MONGO_URI=mongodb+srv://<db-user>:<encoded-password>@<cluster-host>/taskflow?retryWrites=true&w=majority
JWT_SECRET=<long-random-secret>
JWT_EXPIRES_IN=7d
CLIENT_URL=https://<your-vercel-project>.vercel.app
```

Use the exact Vercel production origin for `CLIENT_URL`. If you use Vercel preview deployments, explicitly add their origins only if needed. URL-encode special characters in the MongoDB password.

### First deployment (manual)

On EC2:

```bash
git clone --branch deployment/no-docker https://github.com/Kushagrarai09/TaskFlow-MERN-Docker-CICD--1-.git
cd TaskFlow/server
npm ci --omit=dev
pm2 start ecosystem.config.cjs --env production
pm2 save
pm2 startup
```

Run the command printed by `pm2 startup` with sudo to configure PM2 to start after a reboot. Then verify:

```bash
curl http://127.0.0.1:5000/api/health
pm2 status
pm2 logs taskflow-api
```

### Optional GitHub Actions deployment

The workflow `.github/workflows/deploy-ec2.yml` is manually triggered from the Actions tab. Add these repository Actions secrets:

- `DEPLOY_HOST`: EC2 public IP or DNS name.
- `DEPLOY_USER`: usually `ubuntu` for Ubuntu AMIs.
- `DEPLOY_SSH_KEY`: private SSH key matching the EC2 key pair.
- `DEPLOY_PATH`: absolute repository path, e.g. `/home/ubuntu/TaskFlow`.

The EC2 instance must already have Node.js 22, npm, Git and PM2 installed. Create `server/.env` manually before the first workflow run. The workflow checks the local health endpoint after restarting the API.

Do not put `MONGO_URI` or `JWT_SECRET` in GitHub workflow variables or source files. Keep them in the EC2 `server/.env` file.

## Deploy the frontend to Vercel

Import this GitHub repository into Vercel and set the project root directory to `client`.

Set the Vercel environment variable:

```env
VITE_API_BASE_URL=https://<your-https-api-host>/api
```

Redeploy after changing environment variables because Vite embeds `VITE_*` values during the build. Never put database credentials, JWT secrets or other private values in a `VITE_*` variable.

The API must be reachable over HTTPS from the browser. A plain `http://<ec2-public-ip>:5000` URL is not suitable for a Vercel HTTPS page because browsers block mixed-content requests. Configure TLS for the API hostname or set up and test a Vercel rewrite to a secure API origin before using the frontend in production.

## CI checks

The active CI workflow runs:
- `npm ci` and `npm test` in `server/`.
- `npm ci` and `npm run build` in `client/`.

It does not build or publish Docker images.

## API health endpoint

`GET /api/health` returns a JSON status response when the Express app is running. The backend startup connects to MongoDB before opening the HTTP listener, so a failed database connection prevents the API from starting.

## Security and operational notes

- Keep SSH (port 22) restricted to your own IP where possible.
- Expose only the HTTPS endpoint publicly; keep port 5000 private behind the reverse proxy or secure ingress.
- Restrict MongoDB Atlas network access and use a dedicated database user.
- Use a strong unique JWT secret and rotate it if exposed.
- Keep `.env` out of Git and ensure backups are configured for important data.
- PM2 keeps the process alive; it does not replace monitoring, backups, patching or TLS.
- Check AWS pricing and Free Tier eligibility before creating billable resources.

## Docker files

Dockerfiles, Compose files and archived workflows remain in the repository as optional learning material. This branch's native deployment workflow does not depend on them.
