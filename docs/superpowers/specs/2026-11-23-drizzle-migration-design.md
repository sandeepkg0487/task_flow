# Convert the database layer to Drizzle ORM — design

Supersedes `2026-11-23-node-pg-migrate-design.md`.

## Intent
The developer is studying with this project and wants the Django-style workflow: describe the
tables in one schema file, have the tool generate migrations, apply them. Drizzle was chosen over
Prisma (keeps SQL visible and lets the app keep `pg`) and over node-pg-migrate (hand-written
migrations, schema spread across files).

## Goals
- Every table (`users`, `roles`, `user_groups`, `permissions`, `role_permissions`) is defined once,
  in JS, in `src/database/schema/`.
- Migrations are generated from the schema (`drizzle-kit generate`) as readable `.sql` files and
  applied with `drizzle-kit migrate`.
- App code and the seeder query through Drizzle instead of raw `pool.query`.
- One connection config: built from the existing `DB_*` variables. `DATABASE_URL` is no longer needed.

## Non-goals
- No change to API behaviour, routes, validation or responses.
- The in-memory projects module stays as it is.
- No down/rollback migrations (Drizzle does not generate them; the convention is fix-forward with a
  new migration).

## Anti-goals
- Two migration systems or two tracking tables.
- A table shape described anywhere other than the schema files.

## Current state (what this touches)
- `src/config/db.js`: `pg` Pool, used by `src/auth/auth.controller.js` (2 queries) and
  `src/database/seeders/` (permission upsert in a transaction).
- `scripts/setupDatabase.js`: creates the database, then runs node-pg-migrate (currently broken by
  `require` of an ESM-only package).
- `migrations/` (node-pg-migrate JS, uncommitted 002), `src/database/migrate.js` +
  `src/database/migrations/002_create_rbac_tables.sql` (custom runner, `schema_migrations`).
- Project is CommonJS (`"type": "commonjs"`).

## Approaches considered
1. **Drizzle ORM + drizzle-kit** (chosen by the developer): schema in JS, generated SQL migrations,
   query builder on top of the existing `pg` Pool, `drizzle-kit studio` to browse data.
2. **Prisma**: closest to Django ORM and most common in jobs; replaces `pg` queries with its own
   client, hides more SQL, schema in its own language.
3. **node-pg-migrate**: keeps raw SQL, but migrations are hand-written and a table's shape is spread
   across files (the problem the developer raised).

## Design
**Packages:** add `drizzle-orm` (dependency) and `drizzle-kit` (devDependency). Remove `node-pg-migrate`.

**Schema** (CommonJS, `drizzle-orm/pg-core`), same columns/types/constraints as today:
- `src/database/schema/users.js`: `users` — uuid `id` pk `defaultRandom()`, `name` varchar(100)
  notNull, `email` varchar(255) notNull unique, `password` varchar(255) notNull, `created_at`/
  `updated_at` timestamptz notNull `defaultNow()`, `role_id` → roles (set null), `group_id` →
  user_groups (set null), indexes on `role_id`, `group_id`.
- `src/database/schema/rbac.js`: `roles`, `user_groups` (serial id, unique name, description,
  timestamps), `permissions` (unique `(module_name, action)`, index on `module_name`),
  `role_permissions` (FKs cascade, unique `(role_id, permission_id)`, indexes on both FKs).
- `src/database/schema/index.js`: re-exports all tables.
Reading `users.js` shows the whole `users` table, including its role and group links.

**Connection:** `src/config/db.js` keeps the Pool and also exports `db = drizzle(pool, { schema })`.
Exports become `{ pool, db }`.

**drizzle-kit config:** `drizzle.config.js` at the root: dialect `postgresql`, schema
`./src/database/schema/index.js`, out `./drizzle`, `dbCredentials` from `DB_HOST`, `DB_PORT`,
`DB_USER`, `DB_PASSWORD`, `DB_NAME`, `ssl: false`.

**Migrations:** generated into `drizzle/` (SQL files + `meta/` journal, all committed). The first
one, `0000_*.sql`, creates all five tables. Tracking table: Drizzle's `drizzle.__drizzle_migrations`.

**npm scripts:**
| Script | Runs |
|---|---|
| `db:create` | `scripts/setupDatabase.js`, trimmed to only create the database if missing |
| `db:generate` | `drizzle-kit generate` (after editing the schema) |
| `db:migrate` | `drizzle-kit migrate` (apply pending) |
| `db:studio` | `drizzle-kit studio` (browse tables in the browser) |
| `db:setup` | `db:create` then `db:migrate` |
| `db:seed` | unchanged command, seeder rewritten to Drizzle |

**Code changes:**
- `auth.controller.js`: existing-email check → `db.select({ id: users.id }).from(users).where(eq(users.email, …))`;
  insert → `db.insert(users).values({...}).returning({ id, name, email })`. Same responses and the
  same `23505` handling.
- `permission.seeder.js`: `db.insert(permissions).values(list).onConflictDoUpdate({ target:
  [module_name, action], set: { name, description } })`. `seeders/index.js` uses `db.transaction`.

**Removed:** `migrations/`, `src/database/migrate.js`, `src/database/migrations/`,
`node-pg-migrate`, `DATABASE_URL` from `.env`, the node-pg-migrate spec and plan (superseded).

**Local DB transition:** the first generated migration creates `users`, which may already exist
locally from earlier attempts, alongside `pgmigrations` / `schema_migrations`. The local `taskflow`
database is dropped and recreated with `npm run db:setup` (dev data only).

**README:** "Database" section: `.env` keys, first-time setup, the edit-schema → generate → migrate
loop, `db:studio`, never edit an applied migration.

## Calls made by Claude (check these)
- Schema split into `users.js` and `rbac.js` under `src/database/schema/`.
- `db` exported from the existing `src/config/db.js` next to `pool`.
- Migrations folder `drizzle/` (the tool's default).
- Script names above; `db:migrate` now means Drizzle's migrate.

## Noticed, out of scope
- `auth.controller.js` inserts `name = null` when no name is sent, but `users.name` is NOT NULL, so
  registration without a name returns 500. Unchanged by this work.

## Left to the builder
- Current stable versions of `drizzle-orm` / `drizzle-kit`, and that drizzle-kit loads a CommonJS
  `drizzle.config.js` and `.js` schema files (verify at install).
