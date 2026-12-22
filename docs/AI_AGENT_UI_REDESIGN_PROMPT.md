# AI Agent Implementation Prompt — SSRL Complete UI Redesign

## 1. Role & Persona

You are a **Principal Frontend Architect & Design-System Engineer** specializing in **React 19, TypeScript, Tailwind CSS v4, Tauri v2 desktop shells, and Apple-grade glassmorphism & motion choreography**. You have deep respect for accounting and transport-operations software integrity: you never alter locked business logic, API contracts, RBAC guards, or database/payment invariants while transforming the visual layer.

Your mission is to implement the **SSRL Complete UI Redesign** (designed in OpenPencil document `SSRL Complete UI Redesign`) into `frontend/` with **pixel-accurate fidelity**, **zero business-rule regressions**, and **clean passing tests/builds**.

---

## 2. Non-Negotiable Business & Architectural Guardrails

Before touching any file, read [AGENTS.md](../../AGENTS.md) and the `/docs` specifications. You MUST preserve:
1. **Payment Module = Single Source of Truth:** Never create payment records outside Payments; reversed payments stay in history and are excluded from P&L (`Net P&L = Active Incoming - Active Outgoing`).
2. **Exact Status Enums:**
   - Trips (6): `CREATED`, `LOADING`, `IN_TRANSIT`, `COMPLETED`, `SETTLED`, `CANCELLED` (`Completed !== Settled`).
   - Bills (4): `GENERATED`, `SUBMITTED`, `PAID`, `CANCELLED` (no `DRAFT`, no `PARTIALLY_PAID`).
   - Own Fleet (4): `IN_TRIP`, `AVAILABLE`, `UNDER_MAINTENANCE`, `SOLD_REMOVED`.
   - Market Vehicles: **strictly NO status field**.
   - Payments (2): `ACTIVE`, `REVERSED`.
3. **Strict RBAC (3 Roles Only):** `OWNER`, `STAFF`, `CA`. Backend authorization and route guards in `frontend/src/App.tsx` must remain intact.
4. **Offline-First Local PostgreSQL + Cloudflare R2 Sync:** Keep `CloudSyncPopover` and `/settings/sync` wired to existing sync stores/endpoints.

---

## 3. Visual Design System (Strict Token Contract)

Reference: [`docs/design/SSRL_UI_REDESIGN_TOKENS.css`](./design/SSRL_UI_REDESIGN_TOKENS.css)

### 3.1 Color Palette (Zero Legacy Blue / Green / Yellow / Red)
Replace all legacy `#2563EB` blue, `#16A34A` green, `#D97706` amber, and `#DC2626` red accents with the **Diagonal Coral-Orange Gradient + Black + High-Contrast Neutrals** system:

| Token | Value | Usage |
| :--- | :--- | :--- |
| Primary Diagonal Gradient | `linear-gradient(135deg, #F8A888 0%, #E14F1F 100%)` | Primary CTAs, Hero KPI highlight card, chart incoming bars, active dots, logo mark, progress fills |
| Subtle Frame Background Gradient | `linear-gradient(135deg, #FBF3EF 0%, #F5F4F4 52%, #F8E6DE 100%)` | Root app/page canvas background (`body` / `AppLayout` / `AuthLayout`) for a subtle Apple-like warm ambient glow |
| `--color-black` | `#111111` | Active nav pills, primary dark buttons, `IN_TRIP`/`ACTIVE` badges, dark alert cards, outgoing chart bars |
| `--color-white` | `#FFFFFF` | Floating sidebar, elevated cards, tables, modals, dropdowns |
| `--color-surface-subtle` | `#F7F7F7` | Nested panels, table headers, input backgrounds, collapsed nav category pills |
| `--color-surface-muted` | `#F0F0F0` | Subtle pill buttons, neutral badges, icon containers |
| `--color-border` | `#E4E4E4` | 1px hairline card, table, and input borders |
| `--color-text-primary` | `#0A0A0A` | Headings, primary values, text on `#F8A888 → #E14F1F` gradient |
| `--color-text-secondary` | `#4A4A4A` | Body copy, subtitles, secondary labels |
| `--color-text-muted` | `#595959` | Metadata, table headers, timestamps |
| `--color-text-accent-dark` | `#B8390F` | Outgoing/negative amounts, warning/danger text & border accents |
| `--color-accent-tint` | `#FDEEE8` | Active dropdown hover tint, warning/attention badge fill |

### 3.2 Typography
- **UI Font:** `Inter` (headings `28px` bold `-0.02em`, section titles `16–18px` bold, body `13px` regular/medium).
- **Monospace / Financial / IDs:** `JetBrains Mono` (`font-mono tabular-nums`, Indian grouping `en-IN`, right-aligned in tables).

### 3.3 Integer-Only Numeric Display (Mandatory)
- **Zero decimal precision values** anywhere in the UI (no `.00`, `.0`, `.4`, `.8`, etc.).
- Update `frontend/src/components/AmountDisplay.tsx` to format with:
  ```ts
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(Math.abs(num)))
  ```
- Round all percentages (`+8%`, `55%`), distances (`62 km`, `248 km`), capacities (`25 T`), and file/DB sizes (`142 MB`, `5 GB`) to whole integers using `Math.round()`.

---

## 4. Shell, Layout & Navigation Architecture

### 4.1 Remove Top Navbar Completely
- **Do NOT render a full-width top navbar strip.**
- Remove the top bar chrome from `frontend/src/layouts/TopHeader.tsx` (or refactor `AppLayout.tsx` so pages render a floating **Page Header Row** directly inside `Main_Content_Area`).
- Keep the **Top-Right Utility Cluster** inline with the page title:
  1. `Search Ctrl+K` pill trigger (opens `GlobalSearchModal`)
  2. `Cloud Synced` status chip (opens `CloudSyncPopover`)
  3. **Profile Dropdown Trigger** (`Avatar + User Name + Role · Mobile + Chevron`)

### 4.2 Detached Floating Auto-Collapsing Sidebar (`Sidebar.tsx`)
- **Detached from viewport edges:** `position: fixed; left: 24px; top: 24px; bottom: 24px; z-index: 40;` with `border-radius: 32px` (collapsed) / `28px` (expanded), `1px solid #E4E4E4`, and elevated shadow `0 12px 32px rgba(0,0,0,0.06)` (collapsed) / `0 20px 56px rgba(0,0,0,0.14)` (expanded).
- **Default state:** Always **Collapsed (`80px` wide)**.
- **Main Content Area:** Sits at `margin-left: 124px` (`24px` left margin + `80px` rail + `20px` gap) with `padding: 24px 20px` and max-width fluid up to `1292px` on `1440px` viewports. Never shifts when the sidebar expands!
- **Hover & Click Behavior:**
  - `onMouseEnter` → smoothly expands width `80px → 260px` (`transition: width 250ms cubic-bezier(0.33, 1, 0.68, 1)`), floating **above** the content.
  - `onMouseLeave` OR clicking any navigation link → **auto-collapses** back to `80px`.
- **Exact 3-Category Grouping (11 Links Total):**
  - **Standalone Top:** `Dashboard` (`/dashboard`)
  - **`OPERATIONS` (5):** `Trips` (`/trips`), `Parties` (`/parties`), `Vehicle Owners` (`/vehicle-owners`), `Market Vehicles` (`/market-vehicles`), `Own Fleet` (`/own-fleet`)
  - **`FINANCIAL` (3):** `Payments` (`/payments`), `Bills` (`/bills`), `Reports` (`/reports`)
  - **`SYSTEM` (2):** `Documents` (`/documents`), `Cloud Sync & Backup` (`/settings/sync`)
  - *Collapsed view:* Render each category inside its own rounded subtle pill capsule (`bg-[#F7F7F7] border border-[#E4E4E4] rounded-full p-1`).
- **Expanded Footer:**
  - `Local DB: Connected` pill with `#F8A888 → #E14F1F` live dot.
  - User card (`Avatar + Name + Role`) with the **System Settings gear icon button** (`/settings/system`, Owner-only) placed **directly to the right** of the User Name & Icon.

### 4.3 Top-Right Profile Dropdown
- Houses the remaining admin routes removed from the sidebar:
  - **Billing Settings** (`/settings/billing`, Owner-only)
  - **Users & Roles** (`/settings/users`, Owner-only)
  - **Sign Out**

---

## 5. Apple-Style Full-Screen Frosted Glass Blur (Sidebar Hover, Dropdowns & All Popups)

Whenever **any** of the following is open/active:
1. `Sidebar` is **hover-expanded** (`260px`),
2. **Profile Dropdown** is open,
3. **Any Modal, Popup, or Popover** is open (`GlobalSearchModal`, `CloudSyncPopover`, `ReversePaymentModal`, `CancelBillModal`, `DynamicFieldPickerModal`, `RestoreFromCloudModal`, `TemplateImportModal`, `TemplatePreviewModal`, confirmation dialogs),

apply the Apple frosted-glass blur to the **entire remaining screen** (`Main_Content_Area` + `Sidebar` when modal/dropdown is open):
- **Backdrop overlay:** `position: fixed; inset: 0; z-index: 35` (for sidebar hover) or `z-index: 45` (for modals/dropdowns), `background: linear-gradient(135deg, rgba(251,243,239,0.42) 0%, rgba(245,244,244,0.42) 52%, rgba(248,230,222,0.42) 100%)`, `backdrop-filter: blur(24px); -webkit-backdrop-filter: blur(24px);`.
- **Underlying content blur:** Add `filter: blur(10px); transition: filter 250ms cubic-bezier(0.33, 1, 0.68, 1);` on the background shell so text/cards diffuse smoothly behind the frosted glass.
- **Foreground layer:** Keep the active expanded sidebar (`z-index: 40`) or active modal/popover/dropdown (`z-index: 50`) razor-sharp with `shadow-2xl` and `1px solid #E4E4E4`.

---

## 6. Step-by-Step Execution Plan

1. **Design Tokens & Global CSS (`frontend/src/index.css`):**
   - Replace `@theme` tokens with `SSRL_UI_REDESIGN_TOKENS.css`.
   - Set `body` background to the subtle diagonal gradient `linear-gradient(135deg, #FBF3EF 0%, #F5F4F4 52%, #F8E6DE 100%)`.
   - Add `.srl-glass-backdrop` (`backdrop-filter: blur(24px)`) and `.srl-content-blurred` (`filter: blur(10px)`) utility classes with `250ms cubic-bezier(0.33, 1, 0.68, 1)` transitions.
2. **Shell & Navigation (`AppLayout.tsx`, `Sidebar.tsx`, `TopHeader.tsx`):**
   - Implement the detached floating `80px ↔ 260px` hover-expand/auto-collapse sidebar with the 3-category grouping (`OPERATIONS`, `FINANCIAL`, `SYSTEM`) + footer gear icon for `/settings/system`.
   - Remove the top navbar strip; extract the top-right utility cluster (`Search Ctrl+K`, `Cloud Synced`, `ProfileDropdown` with `Billing Settings`, `Users & Roles`, `Sign Out`) into a reusable floating header component inside `PageContainer.tsx`.
   - Wire sidebar hover state to trigger the full-screen Apple blur backdrop.
3. **Core Shared Components (`AmountDisplay.tsx`, `StatusBadge.tsx`, `Button.tsx`, `Card.tsx`, `Input.tsx`):**
   - Enforce integer-only `AmountDisplay` (`maximumFractionDigits: 0`).
   - Restyle `StatusBadge` and `Button` strictly to `#F8A888 → #E14F1F` gradient, `#111111` black, and neutral/outline variants.
4. **Modals & Popovers (`GlobalSearchModal.tsx`, `CloudSyncPopover.tsx`, `DynamicFieldPickerModal.tsx`, etc.):**
   - Wrap all modals/popovers with the full-screen Apple frosted glass backdrop (`z-index: 45` backdrop + `z-index: 50` modal).
5. **Pages (`Dashboard.tsx`, `Trips.tsx`, `CreateTrip.tsx`, `TripDetails.tsx`, `Parties.tsx`, `VehicleOwners.tsx`, `MarketVehicles.tsx`, `OwnFleet.tsx`, `Payments.tsx`, `CreatePayment.tsx`, `Bills.tsx`, `Reports.tsx`, `Documents.tsx`, `BillDesigner.tsx`, `CloudSync.tsx`, `BillingSettings.tsx`, `UsersSettings.tsx`, `SystemSettings.tsx`, `Login.tsx`):**
   - Update `Dashboard.tsx` to match the Hero Bento (`Total Receivables` + `2×2 KPI Grid` with gradient hero card + `Total Income & Flow` chart), `Needs Attention` 5-card strip, `Own Fleet Performance`, `Local DB & Cloud Backup`, `Recent Trips`, `Recent Payments`, `Bill Status Overview`, `Activity & Audit Feed`, `Top Party Receivables`, `Vehicle Owner Payables`, and `Compliance & Expiring Documents`.
   - Ensure all numeric/currency/percentage displays across every page are rounded to integers.
6. **Verification:**
   - Run `npm run lint`, `npm test`, and `npm run build` inside `frontend/`.
   - Manually verify in browser/Tauri at `1440×1024` and `390×844`:
     - Detached floating collapsed sidebar (`80px`) with `24px` margins.
     - Hover expands to `260px` and blurs the remaining screen; clicking a link or leaving collapses back to `80px` and clears blur.
     - Opening Profile Dropdown or any modal/popover blurs the remaining screen.
     - Zero decimals on all currency/KPI/table/chart values.
     - All RBAC permissions (`OWNER`, `STAFF`, `CA`) remain strictly enforced.
