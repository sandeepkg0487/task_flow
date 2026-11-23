// Role-based access control tables.
// A role has many permissions (through role_permissions); users point to one role and one group.

const {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  timestamp,
  unique,
  index,
} = require("drizzle-orm/pg-core");

const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

const userGroups = pgTable("user_groups", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Permissions are grouped by module, e.g. module "Tasks" + action "create".
const permissions = pgTable(
  "permissions",
  {
    id: serial("id").primaryKey(),
    moduleName: varchar("module_name", { length: 100 }).notNull(),
    name: varchar("name", { length: 100 }).notNull(),
    action: varchar("action", { length: 50 }).notNull(),
    description: text("description"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => [
    unique("permissions_module_name_action_unique").on(table.moduleName, table.action),
    index("idx_permissions_module").on(table.moduleName),
  ]
);

// Many-to-many link between roles and permissions.
const rolePermissions = pgTable(
  "role_permissions",
  {
    id: serial("id").primaryKey(),
    roleId: integer("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: integer("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
    assignedAt: timestamp("assigned_at").defaultNow(),
  },
  (table) => [
    unique("role_permissions_role_id_permission_id_unique").on(table.roleId, table.permissionId),
    index("idx_role_permissions_role").on(table.roleId),
    index("idx_role_permissions_permission").on(table.permissionId),
  ]
);

module.exports = { roles, userGroups, permissions, rolePermissions };
