import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

const SALT_ROUNDS = Math.max(10, Number(process.env.BCRYPT_SALT_ROUNDS) || 12);

// Valid bcrypt hash used for constant-time login comparison when a user is not found
export const DUMMY_PASSWORD_HASH =
  "$2b$10$CwTycUXWue0Thq9StjUM0uJ8hN6/2fG9z1X8Y9N5Q8Q9X5Y9N5Q8K";

export const hashPassword = async (password) => {
  const salt = await bcrypt.genSalt(SALT_ROUNDS);
  return bcrypt.hash(String(password), salt);
};

export const comparePassword = async (password, hashedPassword) => {
  if (!password || !hashedPassword) return false;
  return bcrypt.compare(String(password), String(hashedPassword));
};

export const generateToken = (user) =>
  jwt.sign(
    { id: user._id, email: user.email, role: user.role },
    process.env.JWT_SECRET || "dev-secret",
    { expiresIn: "7d" },
  );
