
const bcrypt = require("bcryptjs");
const { eq } = require("drizzle-orm");
const { db } = require("../config/db");
const { users } = require("../database/schema");

const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // 1. Validate required fields
    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    // 2. Normalize email
    const normalizedEmail = email.trim().toLowerCase();

    // 3. Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({
        message: "Invalid email format",
      });
    }

    // 4. Validate password length
    if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({
        message: "Password must be between 8 characters and 72 bytes",
      });
    }

    // 5. Check existing user
    const existingUser = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existingUser.length > 0) {
      return res.status(409).json({
        message: "An account with this email already exists",
      });
    }

    // 6. Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // 7. Insert user into PostgreSQL
    const [user] = await db
      .insert(users)
      .values({
        name: typeof name === "string" && name.trim() ? name.trim() : null,
        email: normalizedEmail,
        password: hashedPassword,
      })
      .returning({ id: users.id, name: users.name, email: users.email });

    // 8. Send response
    return res.status(201).json({
      message: "Registration successful",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    });

  } catch (error) {
    console.error("Registration error:", error);

    // 23505 = unique violation. Drizzle wraps pg errors, so the code may be on error.cause.
    if (error.code === "23505" || error.cause?.code === "23505") {
      return res.status(409).json({
        message: "An account with this email already exists",
      });
    }

    return res.status(500).json({
      message: "Unable to register user",
      error:error,
    });
  }
};

module.exports = { register };
