Available at your primary URL https://task-flow-umjo.onrender.com

test url https://task-flow-umjo.onrender.com/api/v1/info1

## Database

PostgreSQL with [Drizzle ORM](https://orm.drizzle.team). Tables are defined in
`src/database/schema/`; migrations are generated from them into `drizzle/`.

### `.env`

```
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_password
DB_NAME=taskflow
```

### First-time setup

```bash
npm run db:setup   # create the database (if missing) and apply all migrations
npm run db:seed    # insert the default permissions
```

### Changing a table

1. Edit the table in `src/database/schema/*.js`.
2. `npm run db:generate` creates a new SQL file in `drizzle/`. Read it.
3. `npm run db:migrate` applies it.

Commit the schema change and the generated `drizzle/` files together.

### Rules

- Never edit or delete a migration that has been applied or pushed. To undo a change, change the
  schema back and generate a new migration.
- To discard a migration you generated but have not applied or shared: `npx drizzle-kit drop`.
  Don't delete files in `drizzle/` by hand.

### Browse the data

```bash
npm run db:studio
```