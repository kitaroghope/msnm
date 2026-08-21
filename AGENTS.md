# MSNM — Mulago Nursing School Management System

## Stack
- **Framework**: Laravel 12 + Inertia.js + Vue 3 + Bootstrap 5 (CDN)
- **PHP**: 8.2 via XAMPP (`C:\xampp\php\php.exe`)
- **DB**: SQLite (local dev) / MySQL (production on Hostinger)
- **Auth**: Breeze (Inertia, session-based)
- **Keys**: UUID primary keys via `HasUuids` trait on all models
- **RBAC**: Custom (no Spatie). `HasRoles` trait on `User` model with `hasRole()`, `hasPermission()`, `assignRole()`, `removeRole()`

## Local vs Production Setup

The project is structured for **two different URL layouts**:

### Localhost (XAMPP) — `C:\xampp\htdocs\msnm\`
- Project lives in subdirectory of web root
- URL: `http://localhost/msnm/public/login`  (note: `/public/` in URL)
- Root `.htaccess` is a **no-op** (just a comment) — do NOT add rewrite rules
- Vite base: `/msnm/public/build/`
- `.env`: `APP_URL=http://localhost/msnm/public`

### Production (Shared Hosting) — `~/public_html/`
- Web root = project root
- URL: `http://yourdomain.com/login`  (clean, no `/public/`)
- Rename `.htaccess.production` → `.htaccess` at project root
- Vite base: `/build/`
- `.env`: `APP_URL=http://yourdomain.com`
- Build command: `VITE_BASE=/build/ npm run build`  (or set in .env)

**Why this matters:** A pure `.htaccess` rewrite from `^/(.*)$` → `public/$1` works on shared hosting because the project root IS the web root. On XAMPP it would break Laravel's URL detection (SCRIPT_NAME ends up `/msnm/public/index.php` while REQUEST_URI is `/msnm/login` — these don't share a prefix so route resolution fails). The two-environment split keeps both scenarios clean.

## Key Files

### Database
- `database/migrations/` — all tables
- `database/seeders/ApplicantSeeder.php` — 10 seeded applicants + 1 published form (18 fields)
- Models: `Applicant`, `ApplicationForm`, `FormField`, `AdmissionCycle`, `StaffProfile`, `Role`, `Permission`, `User`

### Controllers
- `app/Http/Controllers/AdmissionCycleController.php`
- `app/Http/Controllers/ApplicantController.php`
- `app/Http/Controllers/FormBuilderController.php`
- `app/Http/Controllers/StaffController.php`
- `app/Http/Controllers/RoleController.php`
- `app/Http/Controllers/PermissionController.php`

### Routes (web.php)
- `/cycles` — 4 routes (index, create, store, edit, update, destroy)
- `/applicants` — 3 routes (index, show, update)
- `/forms` — 8 routes (index, create, store, show, builder, addField, updateFields, deleteField, reorderFields, togglePublish)
- `/staff` — 6 routes
- `/settings/roles` + `/settings/permissions` — 9 routes
- API: `GET /api/roles`, `GET /api/permissions`

### Vue Pages (`resources/js/Pages/`)
- All pages use globally registered components from `resources/js/Components/`
- Components auto-imported via `import.meta.glob('./Components/*.vue')` in `app.js`
- **No manual import needed** — filename is the component name

### Component Library (`resources/js/Components/`)
All 21 components: Alert, Avatar, Badge, Button, Card, ConfirmDialog, DataTable, DetailPage, Dropdown, EmptyState, FileUpload, FilterBar, FormCheckbox, FormInput, FormSelect, FormTextarea, ListPage, Modal, Pagination, SectionHeader, StatCard, StatusChip, Tabs

### Composables (`resources/js/Composables/`)
- `useFilters` — consistent filter state + URL sync for index pages. Pass defaults, route name, get back `filterForm`, `applyFilters`, `clearFilters`, `hasActiveFilters`.
- `useDateFormat` — `formatDate`, `formatDateTime`, `toInputValue` in one place. Used everywhere instead of inline date formatting.
- `useStatusCounts` — compute status counts from a data array. Returns `counts`, `total`, `percentage`, label maps.

### Page Layout Wrappers
- `ListPage` — wraps SectionHeader + optional stats row + filter card + DataTable. Drop in columns + data, everything else slots.
- `DetailPage` — wraps SectionHeader + two-column row layout with optional sidebar.

### Auth
- `AuthenticatedSessionController` + `RegisteredUserController` use `redirect()->to(route('x', [], false))` — not `redirect()->route()`
- Login: `admin@msnm.test` / `password` (seeded with admin role)

### Tests
- `vendor/bin/phpunit` — 54 tests, all passing
- Run after any backend changes

## Current Status
- ✅ Phase 0: Auth, RBAC, staff profiles, admission cycles
- ✅ Phase 1: Applicants, application forms, form builder
- ✅ Component library: 21 reusable components + 3 composables + 2 page layout wrappers
- 🔜 Phase 2: Application submission flow, review & shortlisting, decision & notifications

## Conventions
- Use `useForm` from `@inertiajs/vue3` for all form submissions
- Status chips via `<StatusChip :status="value" />` — auto humanizes label, never raw badges
- Tables via `<DataTable>` with `#cell-{key}` named slots — no raw `<table>` markup
- Modals via `<Modal v-model="isOpen">` — no raw Bootstrap modal markup
- All Vue pages import `Layout` from `@/Layouts/AppLayout.vue`
- Date formatting: use `useDateFormat()` composable — never inline `new Date()...`
- Filters: use `useFilters()` composable — never manually sync filter state
