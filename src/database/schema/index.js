// Every table in the database. drizzle-kit reads this file to generate migrations.

module.exports = {
  ...require("./users"),
  ...require("./rbac"),
};
