# TaskFlow — MERN + Docker + GitHub Actions

TaskFlow is a full-stack task and project management application built with MongoDB, Express, React and Node.js. It includes Docker Compose for local multi-container development and GitHub Actions workflows for CI, container publishing and optional SSH deployment.

## Features

- User registration and login with bcrypt password hashing and JWT authentication
- Create, view, update and delete projects
- Create, view, update and delete tasks
- Assign tasks to project members
- Task status and priority management
- Dashboard summary
- Project membership authorization
- Request validation and centralized error handling
- Backend API tests
- Dockerfiles for frontend and backend
- Docker Compose with MongoDB health checks and persistent storage
- GitHub Actions CI and GHCR publishing

## Architecture

```text
Browser
  |
  v
React + Vite + Nginx (container :80)
  |
  | /api/* (Nginx reverse proxy)
  v
Express API (container :5000)
  |
  v
MongoDB (container :27017, persistent volume)
```

The browser uses relative `/api` URLs in production. Nginx serves the React build and proxies API calls to the backend container.

## Prerequisites

- Node.js 22 or newer
- npm
- Git
- Docker Desktop / Docker Engine with Compose
- GitHub account for CI and image publishing

## 1. Configure environment

Copy the example environment file:

```bash
cp .env.example .env
```

On PowerShell:

```powershell
Copy-Item .env.example .env
```

Set a long random `JWT_SECRET` in `.env`. Do not commit `.env`.

## 2. Run everything with Docker Compose

```bash
docker compose up --build
```

Open:

- App: http://localhost:8080
- API health: http://localhost:8080/api/health

Stop:

```bash
docker compose down
```

Stop and delete the database volume (destructive):

```bash
docker compose down -v
```

## 3. Run without Docker (development)

Start MongoDB separately, then:

```bash
cd server
cp .env.example .env
npm ci
npm run dev
```

In another terminal:

```bash
cd client
npm ci
npm run dev
```

For local Vite development, `client/.env` may contain:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

The Vite dev server proxies `/api` to `http://localhost:5000` by default, so the recommended setting is to leave `VITE_API_BASE_URL` empty and use the proxy.

## 4. Run tests

```bash
cd server
npm ci
npm test
```

The test suite includes health and validation tests. API integration tests can be expanded with a disposable MongoDB service.

## 5. GitHub Actions

### CI — `.github/workflows/ci.yml`

Runs on pushes and pull requests:
- Installs frontend and backend dependencies
- Runs backend tests
- Builds the React frontend
- Builds the backend Docker image and frontend Docker image

### Publish — `.github/workflows/publish.yml`

Runs on pushes to `main`:
- Logs in to GitHub Container Registry using the built-in `GITHUB_TOKEN`
- Builds and publishes `ghcr.io/<owner>/taskflow-api` and `ghcr.io/<owner>/taskflow-web`
- Tags images with `latest` and the commit SHA

In repository Settings → Actions → General, allow GitHub Actions to read and write packages. The workflow requests `packages: write`.

### Deploy — `.github/workflows/deploy.yml`

Optional SSH deployment workflow. Configure these repository secrets:

- `DEPLOY_HOST`: server hostname or IP
- `DEPLOY_USER`: SSH user
- `DEPLOY_SSH_KEY`: private SSH key
- `DEPLOY_PATH`: absolute path to a directory on the server containing `docker-compose.prod.yml`

The server must have Docker Engine and Docker Compose installed, and the deployment directory must contain `docker-compose.prod.yml`. The workflow uploads the compose file and runs deployment commands over SSH.

For a first deployment, create the server directory and `.env` file manually. Set `GHCR_OWNER` to the lowercase GitHub owner/org name. If the GHCR packages are private, authenticate the server to GHCR before deployment.

## 6. Real CI/CD learning exercises

1. Make a valid change to a task status and open a pull request. Observe CI run.
2. Introduce a failing test. Push it and inspect the failed job logs.
3. Fix the test and push again. Observe the green workflow.
4. Merge to `main`. Watch Docker images build and publish to GHCR.
5. Deploy to a test VM using the optional deployment workflow.
6. Change a UI label, publish a new image and verify the running container updates.

## API overview

Base URL: `/api`

| Method | Endpoint | Auth | Purpose |
|---|---|---:|---|
| GET | `/health` | No | Health check |
| POST | `/auth/register` | No | Register |
| POST | `/auth/login` | No | Login |
| GET | `/auth/me` | Yes | Current user |
| GET | `/projects` | Yes | List my projects |
| POST | `/projects` | Yes | Create project |
| GET | `/projects/:id` | Yes | Project details |
| PATCH | `/projects/:id` | Yes | Update project |
| DELETE | `/projects/:id` | Yes | Delete project |
| GET | `/projects/:id/tasks` | Yes | List project tasks |
| POST | `/projects/:id/tasks` | Yes | Create task |
| PATCH | `/tasks/:id` | Yes | Update task |
| DELETE | `/tasks/:id` | Yes | Delete task |
| GET | `/dashboard/summary` | Yes | Dashboard totals |

## Security notes

This is a learning-oriented MVP, not a production-audited system. Before exposing it publicly, add rate limiting, email verification, password reset, refresh-token rotation, stronger audit logging, backups, TLS, dependency review and security testing. Keep secrets outside source control.
