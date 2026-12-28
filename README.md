<div align="center">

<img src="frontend/public/ssrl-logo-white.png" alt="Shri Sanwariya Road Lines (SSRL)" width="108" height="108" />

# Shri Sanwariya Road Lines (SSRL)

### Internal Transport Operations, Billing & Financial Management Suite

*Offline-first desktop and web operations platform built for market brokerage, own-fleet logistics, dynamic billing, single-source-of-truth payment accounting, and CA/tax compliance.*

<p>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-111111?style=flat-square&logo=react&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.9_%2F_6.0-111111?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="Tailwind CSS v4" src="https://img.shields.io/badge/Tailwind_CSS-v4-111111?style=flat-square&logo=tailwindcss&logoColor=white" />
  <img alt="Tauri v2" src="https://img.shields.io/badge/Tauri-v2-E14F1F?style=flat-square&logo=tauri&logoColor=white" />
  <img alt="Express 5" src="https://img.shields.io/badge/Express-5.2-111111?style=flat-square&logo=express&logoColor=white" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-14+-111111?style=flat-square&logo=postgresql&logoColor=white" />
  <img alt="Zod v4" src="https://img.shields.io/badge/Zod-v4.6-E14F1F?style=flat-square&logo=zod&logoColor=white" />
  <img alt="npm audit" src="https://img.shields.io/badge/npm_audit-0_vulnerabilities-111111?style=flat-square&logo=npm&logoColor=white" />
</p>

<p>
  <a href="#-interface-preview">Preview</a> ·
  <a href="#-key-capabilities">Capabilities</a> ·
  <a href="#-architecture">Architecture</a> ·
  <a href="#-role-based-access-control">RBAC</a> ·
  <a href="#-getting-started">Getting Started</a> ·
  <a href="#-desktop--deployment">Deployment</a> ·
  <a href="#-documentation-index">Docs</a>
</p>

</div>

---

## Overview

**Shri Sanwariya Road Lines (SSRL)** operates both as a **transport broker** (sourcing market vehicles from external owners) and as an **own-fleet operator**, serving tied-up corporate accounts and spot market parties.

This repository delivers the unified, auditable internal platform that replaces fragmented registers and spreadsheets with a **local-first desktop experience** backed by PostgreSQL, strict database triggers, structured document generation, and role-scoped financial workflows.

### Non-Negotiable Core Principles

- **Payment Module = Single Source of Truth:** Every real incoming and outgoing cash, UPI, or bank transaction lives exclusively in the Payment Module. Trips, bills, parties, vehicle owners, and reports reference payment allocations without duplicating ledgers.
- **Payment-Based Financial Reporting:** Reports derive exclusively from active payment records (`Net P&L = Active Incoming Payments − Active Outgoing Payments`). Reversed payments remain in history for auditability and are excluded from totals.
- **Strict Lifecycle Integrity:**
  - **Trips:** `CREATED` · `LOADING` · `IN_TRANSIT` · `COMPLETED` · `SETTLED` · `CANCELLED` (`Completed ≠ Settled`)
  - **Bills:** `GENERATED` · `SUBMITTED` · `PAID` · `CANCELLED` (no partial-paid status; versioned per Financial Year)
  - **Own Fleet:** `IN_TRIP` · `AVAILABLE` · `UNDER_MAINTENANCE` · `SOLD_REMOVED`
  - **Market Vehicles:** Tracked purely through trips — no standalone status field
  - **Payments:** `ACTIVE` · `REVERSED` (never permanently deleted)
- **Documentation as Source of Truth:** All business rules, schemas, API contracts, and RBAC rules are governed by [`/docs`](docs/) and [`AGENTS.md`](AGENTS.md).

---

## Interface Preview

Designed around the **SSRL Black (`#111111`) + Coral-Orange Gradient (`#F8A888 → #E14F1F`) + High-Contrast Neutral** system with a detached floating auto-collapsing sidebar, animated logo reveal preloader, portal-positioned month/year date picker, isolated scroll containers, and frosted glass modal overlays.

| Desktop Dashboard & Hero Bento | Floating Sidebar Expansion | Global Search (`Ctrl+K`) |
| :---: | :---: | :---: |
| <img src="docs/design/previews/v3_desktop.png" alt="SSRL Desktop Dashboard Preview" width="100%" /> | <img src="docs/design/previews/hover_blur_preview.png" alt="SSRL Floating Sidebar Hover Preview" width="100%" /> | <img src="docs/design/previews/v3_modal_search_blur.png" alt="SSRL Global Search Modal Preview" width="100%" /> |

---

## Key Capabilities

| Area | Highlights |
| :--- | :--- |
| **Operations & Trips** | Unified trip lifecycle for **Market** and **Own Fleet** trips, multi-stop destinations, party receivables, owner payables, deductions, POD tracking, and open trip issues. |
| **Masters & Fleet** | Separate modules for **Parties / Companies**, **Vehicle Owners**, **Market Vehicles** (no status field), and **Own Fleet** (derived operational state, maintenance lock, soft retirement preserving full history). |
| **Payments & Credits** | Auto-generated Payment IDs, `UPI` / `Bank Transfer` / `Cash` modes, bill/trip/FIFO bulk allocations, party credit tracking (excess becomes credit; vehicle owners carry no credit), and Owner-only auditable reversals. |
| **Billing & Versioning** | Financial-year resetting numbering series (`SRL/26-27/001`), never-reused cancelled numbers, immutable `V1/V2/V3` bill versioning, reason-backed cancellations returning trips to unbilled, and PDF rendering. |
| **Visual Bill Designer** | Structured document editor supporting text, tables, borders, logo/signature/stamp assets, searchable dynamic fields, calculated fields, repeatable trip/destination rows, multi-page layouts, and editable reference-import reconstruction. |
| **Document Vault** | Centralized index linked directly to source entities with searchable record selection (no raw UUID entry), real binary storage, magic-byte file verification (`PDF`, `JPG`, `PNG`, `WEBP` up to 10 MB), expiry alerts, and Owner-only replace/delete. |
| **Reports & CA Workspace** | Segmented pill-tab workspace covering Overview, P&L, Incoming, Outgoing, Payment Modes, Party Credits, TDS Records, and Bill Reconciliation with FY/custom date scoping and CSV export. |
| **Global Search & UX** | Categorized `Ctrl+K` / `Cmd+K` search across trips, parties, vehicles, owners, bills, payments, and documents; context-preserving navigation; animated orange-gradient logo preloader; direct Month/Year portal DatePicker. |
| **Offline-First & Sync** | Local PostgreSQL (`srl_db`) desktop runtime via **Tauri v2** (auto-starts local Node sidecar) with two-way sync engine, scheduled runs, backup/restore scripts, and Cloudflare Workers static SPA deployment. |

### Document Compliance Rules

Enforced consistently on **both** frontend forms and backend Zod/service validation:

| Entity | Allowed Document Types | Expiry Date Rule |
| :--- | :--- | :--- |
| **Market Vehicle** | `POD`, `BILL` only | Strictly prohibited (hidden in UI, rejected with HTTP `400` in API) |
| **Own Fleet Vehicle** | `RC`, `INSURANCE`, `PUC`, `FITNESS`, `PERMIT` | **Mandatory** — tracked for `EXPIRED` / `EXPIRING_SOON` (30 days) / `ACTIVE` alerts |
| **Own Fleet Vehicle** | `PURCHASE_DOCUMENT`, `TAX_RECEIPT`, `OTHER` | Optional |
| **Trips / Bills / Payments / Parties / Owners** | Flexible operational & financial attachments | Optional |

---

## Role-Based Access Control

Backend middleware enforces authorization on every endpoint alongside frontend route guards.

| Capability | `OWNER` | `STAFF` | `CA` |
| :--- | :---: | :---: | :---: |
| Dashboard & Global Search | ✅ | ✅ | ✅ |
| Trips, Parties, Vehicle Owners, Market Vehicles & Own Fleet | Full | Create / Edit | Read-only (scoped) |
| Record / Edit Payments | ✅ | ✅ | View only |
| Reverse, Reallocate & FIFO Bulk Allocate Payments | ✅ | — | — |
| Generate / Edit Bills | ✅ | ✅ | View only |
| Bill Designer, Numbering Series & Billing Config | Full | Read-only | Read-only |
| Financial Reports, TDS & CA Workspace | ✅ | — | ✅ |
| Documents — View / Upload | ✅ / ✅ | ✅ / ✅ | Permitted view only |
| Documents — Replace / Delete | ✅ | — | — |
| Users & Roles, Cloud Sync & System Settings | ✅ | — | — |

---

## Architecture

```mermaid
flowchart LR
    subgraph Client["Presentation Layer"]
        UI["React 19 + Tailwind CSS v4\n(Web / Cloudflare Workers SPA)"]
        TAURI["Tauri v2 Desktop Shell\n(Windows / macOS / Linux)"]
    end

    subgraph API["Application Layer (Node.js + Express 5 + TypeScript)"]
        AUTH["Auth & RBAC Middleware\nJWT · bcrypt · Rate Limiter"]
        SVC["Domain Modules\nTrips · Masters · Payments · Bills\nBill Designer · Documents · Reports"]
        SYNC["Two-Way Sync & Scheduler\n(sync.service / two-way-sync.engine)"]
    end

    subgraph Data["Persistence & Audit Layer"]
        PG[("PostgreSQL (srl_db)\nTriggers · Constraints · Audit Log")]
        FS[("Document & Asset Storage\nMagic-Byte Verified · Max 10 MB")]
        SUPA[("Cloud Sync Target\n(Supabase / Backup Snapshots)")]
    end

    TAURI -->|"Auto-starts sidecar"| API
    UI -->|"HTTPS / REST + JWT"| AUTH
    AUTH --> SVC
    SVC --> PG
    SVC --> FS
    SYNC <--> PG
    SYNC <--> SUPA
```

### Financial Data Flow

```text
Payment Module (Single Source of Truth)
        │
        ▼
Financial Reports (Active Payments Only — Reversed Excluded)
        │
        ▼
CA / Tax / ITR Review Workspace
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 6, Vite 8, Tailwind CSS v4, TanStack Query v5, Zustand 5, React Router 7, Motion 15, `@number-flow/react`, Lucide Icons, Axios |
| **Desktop Shell** | Tauri v2 (`in.ssrl.transport`), Rust sidecar launcher with strict Content Security Policy and bundled multi-size Windows/PNG icons |
| **Backend** | Node.js (22+ recommended), Express 5, TypeScript 5.9, Zod v4, PostgreSQL (`pg`), `decimal.js`, `bcrypt`, `jsonwebtoken`, `helmet`, `express-rate-limit`, `pino` |
| **Database** | PostgreSQL 14+ with strict triggers, constraints, append-only audit events, and numbered SQL migrations |
| **Deployment** | Cloudflare Workers Static Assets (`frontend/wrangler.jsonc` with SPA fallback & previews) · Local-first Tauri desktop bundles |
| **Testing & Quality** | Vitest + Testing Library + jsdom (Frontend), Jest + Supertest (Backend), `oxlint`, `npm audit` (**0 vulnerabilities** across both workspaces) |

---

## Repository Structure

```text
Transport-Management-Software/
├── frontend/                   # React 19 + Vite + Tailwind CSS v4 SPA
│   ├── public/                 # SSRL brand icons, favicon.ico, security _headers
│   ├── src/
│   │   ├── components/         # Shared UI, DatePicker, FileDropzone, AppPreloader, modals
│   │   ├── layouts/            # Floating Sidebar, AppLayout, AuthLayout, TopHeader
│   │   ├── pages/              # Dashboard, Trips, Masters, Payments, Bills, BillDesigner, Reports, Documents
│   │   ├── services/           # Typed Axios API client & base64 upload helpers
│   │   ├── store/              # Zustand auth & UI overlay stores
│   │   └── utils/              # documentRules, CSV export, formatting helpers
│   └── wrangler.jsonc          # Cloudflare Workers static assets & preview config
├── backend/                    # Express 5 + TypeScript REST API
│   ├── src/
│   │   ├── config/             # Zod v4 validated environment configuration
│   │   ├── db/                 # PostgreSQL connection pool & transaction helper
│   │   ├── middlewares/        # JWT authentication, RBAC, Zod request validation
│   │   ├── modules/            # auth, trips, parties, vehicle-owners, market-vehicles, own-fleet,
│   │   │                       # payments, bills, bill-templates, numbering-series, documents,
│   │   │                       # reports, dashboard, search, sync, system, users
│   │   ├── scripts/            # migrate, seed-owner, backup, restore, reconcile-storage
│   │   └── services/           # Safe local storage service (path-traversal protected)
│   └── tests/                  # Jest integration & unit test suites
├── database/
│   ├── migrations/             # 001_initial_schema.sql → 004_vehicle_type_and_driver_name.sql
│   └── seed/                   # dynamic_fields.seed.sql
├── src-tauri/                  # Tauri v2 desktop wrapper, Rust sidecar launcher, CSP & app icons
├── docs/                       # Canonical specs, architecture, runbooks & UI design previews
└── AGENTS.md                   # Locked development rules & source-of-truth hierarchy
```

---

## Getting Started

### Prerequisites

- **Node.js** `22.x` (or `18+`) & **npm**
- **PostgreSQL** `14+` running locally (default database: `srl_db`)
- **Rust toolchain** *(only required when building the Tauri desktop installer)*

### 1. Clone & Configure Backend

```bash
git clone https://github.com/mohit-verse/Transport-Management-Software.git
cd Transport-Management-Software/backend

npm install
cp .env.example .env
```

Update `backend/.env` with your PostgreSQL connection string and a random `JWT_SECRET` (**minimum 32 characters**):

```env
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/srl_db
JWT_SECRET=replace_with_a_secure_random_at_least_32_characters_long_secret_key
LOG_LEVEL=info
DATABASE_SSL=false
```

### 2. Run Migrations & Seed Initial Owner Account

```bash
# Inside backend/
npm run migrate:dev

# Supply Owner credentials at runtime (never commit credentials)
INITIAL_OWNER_NAME="SSRL Owner" \
INITIAL_OWNER_MOBILE="9876543210" \
INITIAL_OWNER_PASSWORD="YourStrongPassword123" \
npm run seed:owner:dev
```

### 3. Build & Start Backend Server

```bash
# Inside backend/
npm run build
npm start
```

> The Express API listens on `http://localhost:3000` (and automatically serves `frontend/dist` when built for single-origin / desktop runtime).

### 4. Start Frontend Development Server

```bash
cd ../frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Environment Variables

Defined and validated at startup by [`backend/src/config/index.ts`](backend/src/config/index.ts) (template in [`backend/.env.example`](backend/.env.example)):

| Variable | Required | Default | Description |
| :--- | :---: | :--- | :--- |
| `NODE_ENV` | No | `development` | `development` \| `test` \| `production` |
| `PORT` | No | `3000` | HTTP server port |
| `DATABASE_URL` | **Yes** | — | PostgreSQL connection URI |
| `JWT_SECRET` | **Yes** | — | JWT signing secret (**min 32 characters**) |
| `LOG_LEVEL` | No | `info` | `fatal` \| `error` \| `warn` \| `info` \| `debug` \| `trace` |
| `STORAGE_DIR` | Prod only | `../storage/development` | Persistent mount path for uploaded documents & PDFs |
| `CORS_ORIGIN` | Prod only | `*` (dev) | Explicit origin or comma-separated list (wildcards rejected in prod) |
| `DATABASE_SSL` | No | `false` | Set `true` for TLS-required managed databases |
| `DATABASE_SSL_CA` | No | — | Optional CA certificate path or inline PEM |
| `INITIAL_OWNER_*` | Seed only | — | Runtime-only credentials for `seed:owner` (`NAME`, `MOBILE`, `PASSWORD`) |

---

## Desktop & Deployment

### Tauri v2 Desktop Application

```bash
# Run desktop app in development mode
npx @tauri-apps/cli@latest dev

# Build production installer (automatically builds frontend/ and backend/)
npx @tauri-apps/cli@latest build
```

Generated installers are placed under `src-tauri/target/release/bundle/`:
- **Windows:** `nsis/*.exe` or `msi/*.msi`
- **macOS:** `dmg/*.dmg`
- **Linux:** `appimage/*.AppImage` or `deb/*.deb`

> Your local PostgreSQL database and uploaded document storage live outside the app binary and remain intact across updates.

### Cloudflare Workers (Frontend SPA)

Deployment is pre-configured via [`frontend/wrangler.jsonc`](frontend/wrangler.jsonc) with `not_found_handling: "single-page-application"`, an empty `"previews": {}` block for branch/PR preview deployments, and security headers in [`frontend/public/_headers`](frontend/public/_headers):

```bash
cd frontend
npm run build
npx wrangler deploy   # Production
npx wrangler preview  # Branch / PR preview
```

---

## Testing, Linting & Maintenance

| Command | Directory | Purpose |
| :--- | :---: | :--- |
| `npm run build` | `frontend/` | TypeScript check (`tsc -b`) + Vite production bundle |
| `npm run lint` | `frontend/` | Static analysis via `oxlint` |
| `npm test` | `frontend/` | Vitest + Testing Library unit & page tests |
| `npm run build` | `backend/` | TypeScript compile to `backend/dist/` |
| `npm test` | `backend/` | Jest + Supertest suite (requires active PostgreSQL test DB) |
| `npm run backup` | `backend/` | Safe `execFileSync` PostgreSQL dump + storage snapshot with manifest |
| `npm run restore` | `backend/` | Validated `pg_restore --exit-on-error` & storage restoration |
| `npm run reconcile:storage` | `backend/` | Reconcile DB document metadata against files on disk |
| `npm audit` | either | Verify dependency vulnerability status (**0 vulnerabilities**) |

---

## Security Highlights

- **Authentication & Rate Limiting:** Mobile + password login with `bcrypt` hashing, JWT verification, strict failed-login throttling (`express-rate-limit`), and backend-enforced RBAC across all routes.
- **Upload & Download Safety:** Magic-byte signature verification (PDF, PNG, JPEG, WEBP), strict 10 MB size enforcement, route-scoped JSON parser limits, path-traversal confinement in storage, `SAFE_MIME_TYPES`, `X-Content-Type-Options: nosniff`, and sanitized `Content-Disposition` headers.
- **Backup & Shell Safety:** Parameterized `execFileSync` invocations for `pg_dump`/`pg_restore` (no shell interpolation), validated database identifiers, and literal password redaction in error logs.
- **Desktop & Edge Hardening:** Scoped Content Security Policy in [`src-tauri/tauri.conf.json`](src-tauri/tauri.conf.json), security headers in [`frontend/public/_headers`](frontend/public/_headers), and `helmet` middleware on Express.
- **Dependency Hygiene:** Patched `frontend` and `backend` dependency trees reporting **`0 vulnerabilities`** under `npm audit`.

---

## Documentation Index

Before modifying business logic, workflows, or database schemas, consult the authoritative specifications in [`docs/`](docs/):

| Document | Scope |
| :--- | :--- |
| [`AGENTS.md`](AGENTS.md) | Locked engineering rules, role matrix & source-of-truth hierarchy |
| [`docs/PROJECT_OVERVIEW.md`](docs/PROJECT_OVERVIEW.md) | Vision, business model & module scope |
| [`docs/BUSINESS_REQUIREMENTS.md`](docs/BUSINESS_REQUIREMENTS.md) | Core domain rules for trips, fleets, bills & payments |
| [`docs/ROLES_AND_PERMISSIONS.md`](docs/ROLES_AND_PERMISSIONS.md) | Exact `OWNER`, `STAFF` & `CA` permissions |
| [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md) · [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md) | Canonical entities, relationships, triggers & constraints |
| [`docs/PAYMENT_ARCHITECTURE.md`](docs/PAYMENT_ARCHITECTURE.md) | Single-source-of-truth payment allocations, credits & reversals |
| [`docs/BILLING_ARCHITECTURE.md`](docs/BILLING_ARCHITECTURE.md) · [`docs/BILL_DESIGNER_SPEC.md`](docs/BILL_DESIGNER_SPEC.md) | FY numbering, versioning, cancellation & structured editor |
| [`docs/API_SPECIFICATION.md`](docs/API_SPECIFICATION.md) | REST endpoint contracts & error formats |
| [`docs/SECURITY_SPEC.md`](docs/SECURITY_SPEC.md) · [`docs/STORAGE_ARCHITECTURE.md`](docs/STORAGE_ARCHITECTURE.md) | Auth, auditing, retention & document storage rules |
| [`docs/BACKUP_AND_RESTORE_RUNBOOK.md`](docs/BACKUP_AND_RESTORE_RUNBOOK.md) · [`docs/INCIDENT_RESPONSE_RUNBOOK.md`](docs/INCIDENT_RESPONSE_RUNBOOK.md) | Production operations & disaster recovery |

---

<div align="center">

<sub>Proprietary internal business software · All rights reserved by <strong>Shri Sanwariya Road Lines (SSRL)</strong></sub>

</div>
