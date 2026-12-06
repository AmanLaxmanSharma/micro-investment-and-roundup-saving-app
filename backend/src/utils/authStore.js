import User from "../models/User.js";
import { isMongoAvailable } from "../config/db.js";
import { hashPassword } from "./helpers.js";

const memoryUsers = [];

export const sanitizeUser = (user) => {
  if (!user) return null;
  const plainUser = user.toObject ? user.toObject() : { ...user };
  delete plainUser.password;

  if (plainUser._id && !plainUser.id) {
    plainUser.id = plainUser._id.toString();
  }

  const fullName = `${plainUser.firstName || ""} ${plainUser.lastName || ""}`.trim();
  plainUser.name = plainUser.name || (fullName.length > 0 ? fullName : null) || plainUser.email?.split("@")[0] || "Financial Advisor";

  return plainUser;
};

export const findUserByEmail = async (email) => {
  const normalizedEmail = email.toLowerCase();

  if (isMongoAvailable()) {
    return User.findOne({ email: normalizedEmail });
  }

  return memoryUsers.find((user) => user.email === normalizedEmail) || null;
};

export const createUser = async (userData) => {
  if (isMongoAvailable()) {
    return User.create(userData);
  }

  const user = {
    _id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    ...userData,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  memoryUsers.push(user);
  return user;
};

export const findUserById = async (id) => {
  if (isMongoAvailable()) {
    const user = await User.findById(id).select("-password");
    return user ? sanitizeUser(user) : null;
  }

  const user = memoryUsers.find((u) => u._id.toString() === id.toString() || u.id === id);
  return user ? sanitizeUser(user) : null;
};

export const listUsersByRole = async (role) => {
  let users = [];
  if (isMongoAvailable()) {
    users = await User.find({ role }).select("-password");
  } else {
    users = memoryUsers.filter((user) => user.role === role);
  }
  return users.map((u) => sanitizeUser(u));
};

const DEFAULT_SEED_USERS = [
  {
    firstName: "Demo",
    lastName: "Investor",
    email: "user@sikka.com",
    role: "investor",
    phone: "+91 98000 11111",
    password: "Password123!",
  },
  {
    firstName: "Demo",
    lastName: "Advisor",
    email: "advisor@sikka.com",
    role: "advisor",
    phone: "+91 98000 22222",
    password: "Password123!",
  },
  {
    firstName: "Dr. Rajesh",
    lastName: "Sharma, CFP®",
    email: "rajesh.sharma@sikka.advisory.in",
    role: "advisor",
    phone: "+91 98110 44210",
    password: "Password@123",
  },
  {
    firstName: "Ananya",
    lastName: "Verma, SEBI RIA",
    email: "ananya.verma@sikka.advisory.in",
    role: "advisor",
    phone: "+91 98220 55320",
    password: "Password@123",
  },
  {
    firstName: "Vikram",
    lastName: "Malhotra, CFA",
    email: "vikram.malhotra@sikka.advisory.in",
    role: "advisor",
    phone: "+91 98330 66430",
    password: "Password@123",
  },
];

export const seedAdvisors = async () => {
  try {
    if (isMongoAvailable()) {
      for (const seedUser of DEFAULT_SEED_USERS) {
        const exists = await User.exists({ email: seedUser.email.toLowerCase() });
        if (!exists) {
          const hashedPassword = await hashPassword(seedUser.password);
          await User.create({
            ...seedUser,
            email: seedUser.email.toLowerCase(),
            password: hashedPassword,
          });
        }
      }
    } else {
      for (const [idx, seedUser] of DEFAULT_SEED_USERS.entries()) {
        const normalizedEmail = seedUser.email.toLowerCase();
        const exists = memoryUsers.some((u) => u.email === normalizedEmail);
        if (!exists) {
          const hashedPassword = await hashPassword(seedUser.password);
          memoryUsers.push({
            _id: `seed_user_${idx + 1}`,
            ...seedUser,
            email: normalizedEmail,
            password: hashedPassword,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        }
      }
    }
  } catch (err) {
    console.warn("Seeding users warning:", err.message);
  }
};

export const serializeUser = (user) => sanitizeUser(user);
export const getMemoryUsers = () => memoryUsers;
