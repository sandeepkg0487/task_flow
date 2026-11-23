// Full shape of the users table.

const {
  pgTable,
  uuid,
  varchar,
  integer,
  timestamp,
  index,
} = require("drizzle-orm/pg-core");
const { roles, userGroups } = require("./rbac");

const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 100 }).notNull(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    password: varchar("password", { length: 255 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),

    // Each user can have one role (what they may do) and one group (their team). Both optional.
    roleId: integer("role_id").references(() => roles.id, { onDelete: "set null" }),
    groupId: integer("group_id").references(() => userGroups.id, { onDelete: "set null" }),
  },
  (table) => [
    index("idx_users_role").on(table.roleId),
    index("idx_users_group").on(table.groupId),
  ]
);

module.exports = { users };
