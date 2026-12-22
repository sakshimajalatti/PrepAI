# interview-intelligence
# ProPrep AI

**An AI interview-preparation platform, built and operated like a production system.**

A user enters a target role, years of experience and topics. ProPrep AI then generates tailored interview questions with model answers, MCQ mock tests with instant scoring, and spoken mock interviews with AI feedback.

The app itself is a MERN stack (MongoDB, Express, React, Node). The rest of this README covers what makes it **production-grade**:
- security hardening
- caching and a job queue
- fault tolerance
- automated tests
- container images
- Kubernetes with autoscaling
- a CI/CD pipeline with security scanning
- GitOps deployment
- metrics, logs and dashboards

[![CI](https://github.com/samarthjadhav2712/proprep-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/samarthjadhav2712/proprep-ai/actions/workflows/ci.yml)

---

## Features

| | |
|---|---|
| **Q&A sessions** | Role-specific questions with model answers; pin questions; "generate 10 more"; one-click AI concept explanation with highlighted code |
| **MCQ mock tests** | Score, verdict and an explanation for every answer; retake |
| **Voice mock interviews** | The AI reads each question aloud; you answer by speaking (speech-to-text via Sarvam); you get a rating, strengths, improvements and an ideal answer per question |
| **Study plan** | AI-picked videos, articles and practice links for your weak topics |
| **Accounts** | Sign-up with profile photo, silent session refresh, log out of all devices |

---

## Architecture

```mermaid
flowchart LR
    U[Browser<br/>React SPA] --> ING[Ingress<br/>ingress-nginx]
    subgraph K8S[Kubernetes cluster]
        ING -->|/| WEB[web pods<br/>nginx + React build]
        ING -->|/api, /uploads| API[api pods<br/>Express · HPA 2-6]
        API --> MDB[(MongoDB<br/>persistent volume)]
        API --> RDS[(Redis<br/>cache · limits · quota · queue)]
        API --> S3[(RustFS<br/>S3-compatible files)]
        RDS -->|BullMQ jobs| WRK[worker pods]
    end
    WRK --> GROQ[[Groq LLM<br/>Llama 3.3 70B]]
    API --> SARVAM[[Sarvam<br/>speech-to-text]]
    PROM[Prometheus] -.->|scrapes /metrics| API
    LOKI[Loki via Alloy] -.->|collects logs| API
    PROM & LOKI --> GRAF[Grafana]
```

**Delivery:** `git push` → GitHub Actions (lint, test, audit, build, Trivy scan) → images on ghcr.io, tagged with the commit SHA → the manifest tag is updated in git → **ArgoCD** syncs the cluster to git, with a rolling update and zero downtime.

---

## Production engineering

### Security
- **Short-lived JWT access token (15 min) + rotating refresh token (7 days) in an httpOnly cookie.** Logout revokes every refresh token through a per-user `tokenVersion`.
- **Passwords:** bcrypt with 12 rounds. Login takes the same time whether or not the email exists (timing-attack safe), so attackers can't discover registered emails.
- **Input:** every body, param and query is validated with **zod**. MongoDB operators (`$ne`, `$gt`) are stripped from input to block NoSQL injection. Body sizes are limited.
- **helmet** sets security headers. **CORS** uses an allow-list (never `*`).
- **Uploads:** the file type is checked from its bytes ("magic bytes"), size is limited, the server generates the file name, and the download path is safe against traversal.
- **Secrets** live in Kubernetes Secrets and are never committed. **Containers** run as non-root with a read-only filesystem and all Linux capabilities dropped.
- **Supply chain:** `npm audit`, a Trivy image scan, and GitHub Actions pinned to commit SHAs.

### Performance
- **Redis cache-aside:**
  - Dashboard lists use versioned keys, so invalidation is one O(1) command.
  - AI explanations are cached for 7 days under a hash of the prompt.
  - Stampede protection lets many requests for the same missing key share one computation.
- **Cursor pagination** with compound indexes that follow the ESR rule (Equality, Sort, Range) instead of slow `skip/limit`.
- **Frontend:** route-level code splitting, a lighter syntax highlighter (817 kB → 285 kB), long-term asset caching in nginx, and skeleton loaders.

### Reliability
- **BullMQ job queue for AI calls**, processed by separate worker pods. A Redis-backed limiter caps calls at **30/min globally** across all pods, matching the provider's rate limit.
- **Retries** with exponential backoff and jitter, in one layer only. **Circuit breaker** (opossum): when Groq is failing, requests fail fast instead of hanging.
- **Timeouts** at every level (30 s → 110 s → 130 s), each outer one longer than the work inside it.
- **Graceful shutdown**, separate **liveness/readiness** probes, and a `preStop` delay, so deploys drop no requests.
- **Fail-open Redis:** if Redis goes down, the app gets slower but stays available.

### Abuse and cost control
- Redis-backed rate limits shared by all pods:
  - global: 300 requests / 15 min
  - login: 10 failed attempts / 15 min
  - AI: 10 requests / min per user
- A **daily AI quota** of 50 per user: an atomic `INCR` + TTL, refunded when the AI call fails.

### Testing (146 automated tests)
- **Server, 124 tests:** Jest + Supertest against a real in-memory MongoDB (`mongodb-memory-server`). External AI calls are mocked with `nock`, so tests are fast, free and deterministic.
- **Client, 22 tests:** Vitest + React Testing Library, covering the token-refresh interceptor, route guards, empty states and optimistic-delete rollback.

### Containers and Kubernetes
- **Images:**
  - Multi-stage builds.
  - The **API image** also runs the worker.
  - The **web image** is nginx-unprivileged serving the React build.
- **`docker-compose.yml`** starts the whole stack locally with one command.
- **Kubernetes manifests** (`k8s/`, plain YAML):
  - Namespace, ConfigMap and Secret
  - PVCs for MongoDB, Redis and object storage
  - Deployments with startup/liveness/readiness probes and resource limits
  - Services and Ingress
  - **HPA**: 2–6 API pods at 60% CPU
- **Tested on the live cluster:**
  - zero failed requests during a rolling update
  - data survived deleting the database pod
  - the HPA scaled the API from 2 to 6 pods under load and back down afterwards

### CI/CD and GitOps
- **GitHub Actions:** lint + format check → tests with coverage (with a real Redis service) → dependency audit → Docker build → **Trivy** scan. On `main` it also pushes to **ghcr.io** with the tag `sha-<commit>` and commits the new tag to the manifests.
- **ArgoCD** watches the manifests in git. It syncs automatically, deletes resources removed from git (`prune`), reverts manual changes (`selfHeal`), and applies resources in order using sync waves. A webhook triggers syncs instantly.
- **Rollback** = `git revert`.

### Observability
- **prom-client** metrics:
  - request rate, errors and latency per route pattern (the RED method)
  - AI job duration and queue depth
  - circuit-breaker state
  - cache hit ratio and rate-limit rejections
  - Node.js event-loop lag and memory
- **Prometheus** discovers pods automatically. **Alloy** ships structured pino logs, each carrying a request id, to **Loki**.
- **Grafana** shows a provisioned dashboard (stored as code) with metrics and logs side by side. Every error response carries a `requestId` that matches its log lines.

---

## Tech stack

**Frontend:** React 19, Vite, React Router, Tailwind CSS v4, Framer Motion, Axios, react-markdown, Vitest, React Testing Library

**Backend:** Node.js, Express 5, MongoDB + Mongoose 8, Redis (ioredis), BullMQ, zod, JWT, bcrypt, helmet, express-rate-limit, multer, AWS S3 SDK, opossum, pino, prom-client, Jest, Supertest

**AI:** Groq (Llama 3.3 70B), Sarvam AI (speech-to-text)

**Infrastructure:** Docker, docker-compose, Kubernetes (minikube), ingress-nginx, RustFS (S3-compatible), GitHub Actions, Trivy, ghcr.io, ArgoCD, Gitea, Prometheus, Grafana, Loki, Grafana Alloy

---

## Repository layout

```
Client/          React app + nginx config + Dockerfile
server/          Express API, BullMQ worker, tests, Dockerfile
k8s/             Kubernetes manifests (numbered in apply order)
gitops/          ArgoCD Application/Project + in-cluster Gitea
monitoring/      Prometheus, Loki, Alloy, Grafana (+ dashboard generator)
.github/         CI/CD pipeline
docker-compose.yml
```

---

## Run it

**1. Dev mode**
```bash
cp server/.env.example server/.env        # fill in your keys
cd server && npm install && npm run dev   # API on :8000
cd Client && npm install && npm run dev   # app on :5173
```

**2. Full stack with Docker**
```bash
cp .env.example .env && cp server/.env.example server/.env
docker compose up -d --build
```

**3. Kubernetes (minikube) + GitOps**
```bash
minikube start -p proprep && minikube -p proprep addons enable ingress
docker build -t proprep-api:<tag> ./server && minikube -p proprep image load proprep-api:<tag>
docker build -t proprep-web:<tag> ./Client && minikube -p proprep image load proprep-web:<tag>
./k8s/create-secrets.sh                   # Secret from server/.env, values never printed
kubectl apply -f k8s/                     # or let ArgoCD sync it: kubectl apply -f gitops/
kubectl -n ingress-nginx port-forward svc/ingress-nginx-controller 8081:80
# open http://proprep.localhost:8081
```

**Tests:** `cd server && npm test` · `cd Client && npm test`

---

## Next steps
- Make AI jobs fully asynchronous: respond `202` with a job id and push the result over Server-Sent Events.
- Replicated MongoDB and Redis, real S3, and HTTPS through cert-manager.
- Alertmanager rules for error rate, latency and an open circuit breaker.
- Migrate from Ingress to the Gateway API.

---

