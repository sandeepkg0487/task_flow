# Drizzle Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace raw-`pg` schema scripts and queries with Drizzle ORM: one JS schema, generated SQL migrations, Drizzle queries in the app and seeder.

**Architecture:** Tables are defined in `src/database/schema/` (CommonJS, `drizzle-orm/pg-core`). `drizzle-kit` generates SQL into `drizzle/` and applies it. `src/config/db.js` wraps the existing `pg` Pool with `drizzle()` and exports both. `scripts/setupDatabase.js` only creates the database.

**Tech Stack:** Node.js (CommonJS), Express 5, PostgreSQL, `pg` 8, `drizzle-orm`, `drizzle-kit`, `dotenv`.

**Spec:** `docs/superpowers/specs/2026-11-23-drizzle-migration-design.md`

## Global Constraints

- CommonJS everywhere (`require` / `module.exports`); `package.json` stays `"type": "commonjs"`.
- Connection settings come only from `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`. `DATABASE_URL` is removed.
- Column names, types, constraints and FK actions match today's tables exactly (see spec "Schema").
- API responses and status codes of `POST /api/v1/auth/register` do not change, including the `23505` → 409 branch.
- No test framework exists; verification is running npm scripts and HTTP requests against the local DB.
- `node` is not on the agent shell's PATH on this machine; the developer runs verification commands and pastes output.
- Developer approved dropping and recreating the local `taskflow` database.

## Review Focus

- Register the same email twice: second call returns 409 `An account with this email already exists` (Task 3 Step 3).
- Register with mixed-case/whitespace email (`"  Foo@Bar.com "`): stored as `foo@bar.com`, then `foo@bar.com` registers as 409 (Task 3 Step 3).
- Running `npm run db:seed` twice: no error, still exactly 8 permission rows (Task 3 Step 4).
- Running `npm run db:setup` twice: second run applies nothing and does not error (Task 2 Step 4).
- `npm run db:generate` right after setup with no schema change: reports no changes, creates no new file (Task 2 Step 5) — proves schema and migrations agree.

---

### Task 1: Drizzle schema, config, first generated migration

**Files:**
- Modify: `package.json` (deps)
- Create: `src/database/schema/rbac.js`, `src/database/schema/users.js`, `src/database/schema/index.js`
- Create: `drizzle.config.js`
- Create (generated): `drizzle/0000_*.sql`, `drizzle/meta/*`

**Interfaces:**
- Produces: `require("src/database/schema")` → `{ users, roles, userGroups, permissions, rolePermissions }` (Drizzle `pgTable` objects; JS property names camelCase, DB column names snake_case as today).

- [ ] **Step 1: Install** `npm install drizzle-orm` and `npm install -D drizzle-kit`; `npm uninstall node-pg-migrate`.

- [ ] **Step 2: `rbac.js`** exports `roles`, `userGroups` (`user_groups`), `permissions`, `rolePermissions` (`role_permissions`) with: `serial("id").primaryKey()`; `timestamp(...)` (without time zone) `.defaultNow()` for `created_at`/`updated_at`/`assigned_at`; `permissions` unique `(module_name, action)` and index on `module_name`; `role_permissions` FKs `onDelete: "cascade"`, unique `(role_id, permission_id)`, indexes on both FKs.

- [ ] **Step 3: `users.js`** exports `users`: columns per spec; `timestamp(..., { withTimezone: true }).notNull().defaultNow()`; `role_id` / `group_id` nullable integers referencing `roles.id` / `userGroups.id` with `onDelete: "set null"`; indexes on both. Short comment at the top: "Full shape of the users table."

- [ ] **Step 4: `index.js`** re-exports everything from `users.js` and `rbac.js`.

- [ ] **Step 5: `drizzle.config.js`**: `require("dotenv").config()`; `module.exports = defineConfig({ dialect: "postgresql", schema: "./src/database/schema/index.js", out: "./drizzle", dbCredentials: { host, port: Number(DB_PORT), user, password, database, ssl: false } })`.

- [ ] **Step 6: Generate**
  Run: `npx drizzle-kit generate`
  Expected: `drizzle/0000_<name>.sql` created. Open it and check it contains 5 `CREATE TABLE`, 4 FK constraints with the right `ON DELETE` actions, 2 composite `UNIQUE`s, `users.email` unique, and 5 `CREATE INDEX`.

- [ ] **Step 7: Commit**
```bash
git add package.json package-lock.json src/database/schema drizzle.config.js drizzle
git commit -m "feat(db): define schema with Drizzle and generate initial migration"
```

### Task 2: Setup scripts, local DB reset, remove old migration systems

**Files:**
- Modify: `scripts/setupDatabase.js`, `package.json` (scripts)
- Delete: `migrations/`, `src/database/migrate.js`, `src/database/migrations/`

**Interfaces:**
- Consumes: `drizzle.config.js`, `drizzle/` from Task 1.
- Produces: npm scripts `db:create`, `db:generate`, `db:migrate`, `db:studio`, `db:setup`.

- [ ] **Step 1: Trim `setupDatabase.js`** to: load `.env`, validate `DB_*`, connect to `postgres`, create `DB_NAME` if missing, disconnect. Remove the node-pg-migrate `require`, `path`, URL builder, `runner` call. Final log: `Database ready: <DB_NAME>`.

- [ ] **Step 2: Scripts**: `db:create` → `node scripts/setupDatabase.js`; `db:generate` → `drizzle-kit generate`; `db:migrate` → `drizzle-kit migrate`; `db:studio` → `drizzle-kit studio`; `db:setup` → `npm run db:create && npm run db:migrate`. `db:seed` unchanged.

- [ ] **Step 3: Reset local DB.** Developer drops `taskflow` in pgAdmin (right-click → Delete/Drop, with "force" if connections are open).

- [ ] **Step 4: Setup, twice**
  Run: `npm run db:setup`
  Expected: `Creating database: taskflow`, then drizzle-kit applies `0000` with no error. pgAdmin: 5 tables in `public`, `__drizzle_migrations` in schema `drizzle`.
  Run again. Expected: `Database already exists.`, nothing applied, no error.

- [ ] **Step 5: Schema and migrations agree**
  Run: `npm run db:generate`
  Expected: "No schema changes" and no new file in `drizzle/`.

- [ ] **Step 6: Delete old systems** (files listed above). Confirm `grep -r "node-pg-migrate\|schema_migrations" --exclude-dir=node_modules --exclude-dir=docs .` finds nothing.

- [ ] **Step 7: Commit**
```bash
git add -A scripts package.json migrations src/database
git commit -m "feat(db): run Drizzle migrations from npm scripts, remove old runners"
```

### Task 3: Queries through Drizzle

**Files:**
- Modify: `src/config/db.js`, `src/auth/auth.controller.js`, `src/database/seeders/index.js`, `src/database/seeders/permission.seeder.js`

**Interfaces:**
- Consumes: schema exports from Task 1.
- Produces: `require("../config/db")` → `{ pool, db }` where `db = drizzle(pool, { schema })` from `drizzle-orm/node-postgres`. `seedPermissions(tx)` takes a Drizzle transaction.

- [ ] **Step 1: `db.js`** exports `{ pool, db }` (keep the existing connect log).

- [ ] **Step 2: Controller** uses `db`, `users`, `eq` from `drizzle-orm`: existing-email lookup → `db.select({ id: users.id }).from(users).where(eq(users.email, normalizedEmail))`; insert → `db.insert(users).values({ name, email, password }).returning({ id, name, email })`. All validation, messages and status codes unchanged. Duplicate-key: Drizzle may wrap the pg error, so check `error.code === "23505" || error.cause?.code === "23505"`.

- [ ] **Step 3: Verify register** (`npm run dev`, then with curl/Postman to `POST /api/v1/auth/register`):
  - `{ "name": "Test", "email": "  Foo@Bar.com ", "password": "password123" }` → 201, `email: "foo@bar.com"`.
  - Same body again → 409 `An account with this email already exists`.
  - `{ "name": "Test", "email": "foo@bar.com", "password": "password123" }` → 409.
  - `{ "name": "Test", "email": "bad", "password": "password123" }` → 400 `Invalid email format`.

- [ ] **Step 4: Seeder**: `index.js` runs `db.transaction(async (tx) => seedPermissions(tx))`, then `pool.end()`; same log lines and `process.exitCode = 1` on failure. `permission.seeder.js` keeps its 8-row list and does one `tx.insert(permissions).values(list).onConflictDoUpdate({ target: [permissions.moduleName, permissions.action], set: { name: sql\`excluded.name\`, description: sql\`excluded.description\` } })`.
  Run: `npm run db:seed` twice. Expected: both print `Permissions seeded` / `All seeders completed successfully`; `permissions` has 8 rows.

- [ ] **Step 5: Commit**
```bash
git add src/config/db.js src/auth/auth.controller.js src/database/seeders
git commit -m "feat(db): query users and seed permissions through Drizzle"
```

### Task 4: Docs and env cleanup

**Files:**
- Modify: `readme.md`
- Delete: `docs/superpowers/specs/2026-11-23-node-pg-migrate-design.md`, `docs/superpowers/plans/2026-11-23-node-pg-migrate.md`

- [ ] **Step 1: README "Database" section**: `.env` keys (`DB_*` only); first time: `npm run db:setup` then `npm run db:seed`; change a table: edit `src/database/schema/*.js` → `npm run db:generate` → review the SQL → `npm run db:migrate`; `npm run db:studio`; never edit or delete an applied migration, write a new one (use `npx drizzle-kit drop` only for one not yet applied or shared).

- [ ] **Step 2:** Developer removes `DATABASE_URL` from their `.env`.

- [ ] **Step 3: Commit**
```bash
git add -A readme.md docs
git commit -m "docs: document Drizzle database workflow"
```
