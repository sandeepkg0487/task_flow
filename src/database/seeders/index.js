const { pool, db } = require("../../config/db");
const seedPermissions = require("./permission.seeder");

const runSeeders = async () => {
  try {
    // All seeders run in one transaction: if one fails, nothing is saved.
    await db.transaction(async (tx) => {
      await seedPermissions(tx);
    });

    console.log("All seeders completed successfully");
  } catch (error) {
    console.error("Seeder failed:", error.message);

    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

runSeeders();
