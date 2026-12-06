import mongoose from "mongoose";
import { hashPassword } from "../utils/helpers.js";

const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, minlength: 6 },
    role: {
      type: String,
      enum: ["investor", "advisor", "admin"],
      default: "investor",
    },
    phone: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
    avatar: { type: String, default: "" },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.password;
        return ret;
      },
    },
  },
);

// Guarantee password is always bcrypt-hashed before saving to MongoDB
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  if (this.password && !this.password.startsWith("$2")) {
    this.password = await hashPassword(this.password);
  }
});

const User = mongoose.model("User", userSchema);

export default User;
