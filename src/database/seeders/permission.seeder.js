const { sql } = require("drizzle-orm");
const { permissions: permissionsTable } = require("../schema");

const permissions = [
  // TASKS MODULE
  {
    module_name: "Tasks",
    name: "Create Task",
    action: "create",
    description: "Create new tasks",
  },
  {
    module_name: "Tasks",
    name: "View Task",
    action: "view",
    description: "View tasks",
  },
  {
    module_name: "Tasks",
    name: "Update Task",
    action: "update",
    description: "Update tasks",
  },
  {
    module_name: "Tasks",
    name: "Delete Task",
    action: "delete",
    description: "Delete tasks",
  },

  // USERS MODULE
  {
    module_name: "Users",
    name: "Create User",
    action: "create",
    description: "Create new users",
  },
  {
    module_name: "Users",
    name: "View User",
    action: "view",
    description: "View users",
  },
  {
    module_name: "Users",
    name: "Update User",
    action: "update",
    description: "Update users",
  },
  {
    module_name: "Users",
    name: "Delete User",
    action: "delete",
    description: "Delete users",
  },
];

// Insert all permissions; if (module, action) already exists, update its name and description.
const seedPermissions = async (tx) => {
  await tx
    .insert(permissionsTable)
    .values(
      permissions.map((p) => ({
        moduleName: p.module_name,
        name: p.name,
        action: p.action,
        description: p.description,
      }))
    )
    .onConflictDoUpdate({
      target: [permissionsTable.moduleName, permissionsTable.action],
      set: {
        name: sql`excluded.name`,
        description: sql`excluded.description`,
      },
    });

  console.log("Permissions seeded");
};

module.exports = seedPermissions;
