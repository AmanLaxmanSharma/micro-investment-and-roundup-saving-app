import {
  comparePassword,
  DUMMY_PASSWORD_HASH,
  generateToken,
  hashPassword,
} from "../utils/helpers.js";
import {
  createUser,
  findUserByEmail,
  serializeUser,
} from "../utils/authStore.js";
import { sendSuccess } from "../utils/responseHelper.js";
import CustomError from "../utils/customError.js";

export const register = async (req, res, next) => {
  try {
    const { firstName, lastName, email, password, role } = req.body;

    const existingUser = await findUserByEmail(email);
    if (existingUser) {
      throw new CustomError("Email already registered", 409);
    }

    const user = await createUser({
      firstName,
      lastName,
      email: email.toLowerCase(),
      password: await hashPassword(password),
      role: role || "investor",
    });

    const token = generateToken(user);

    sendSuccess(
      res,
      "User registered successfully",
      {
        token,
        user: {
          id: user._id || user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          role: user.role,
        },
      },
      201,
    );
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password, role } = req.body;

    const user = await findUserByEmail(email);

    if (!user) {
      // Constant-time mitigation against email-enumeration timing attacks
      await comparePassword(password, DUMMY_PASSWORD_HASH);
      throw new CustomError("Invalid credentials", 401);
    }

    const isMatch = await comparePassword(password, user.password);

    if (!isMatch) {
      throw new CustomError("Invalid credentials", 401);
    }

    if (role && user.role !== role) {
      throw new CustomError(
        `This account is registered as ${user.role}. Please select the ${user.role} role to sign in.`,
        403,
      );
    }

    const token = generateToken(user);

    sendSuccess(res, "Login successful", {
      token,
      user: {
        id: user._id || user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getProfile = async (req, res, next) => {
  try {
    sendSuccess(res, "User profile retrieved successfully", {
      user: serializeUser(req.user),
    });
  } catch (error) {
    next(error);
  }
};

