import { Model, Schema, model } from "mongoose";
import bcrypt from "bcrypt";

/* Note:
Monthly usage counters (tokensUsedMonth, wordsTranslatedMonth) are saved into tokenUsageStats and reset to 0 on the first request of each new month, see services/settings/usage-rollover.ts (this replaced the old Atlas scheduled trigger). usageMonth ("YYYY-MM", UTC) is the month the counters belong to.
*/

export enum Role {
  User = "User",
  Admin = "Admin",
}

export interface ITokenUsageStats {
  tokensUsedMonth: number;
  wordsTranslatedMonth: number;
  documentsChangedMonth: number;
  date: Date;
}

export interface IUser {
  firstName?: string;
  lastName?: string;
  email: string;
  password?: string;
  role?: Role;
  registrationDate?: Date;
  isBlocked?: boolean;
  isDeleted?: boolean;
  tokensLimit: number;
  tokensUsedMonth: number;
  wordsTranslatedMonth: number;
  tokensUsedTotal: number;
  tokenUsageStats: Array<ITokenUsageStats>;
  usageMonth?: string;
  status: "active" | "inactive" | "blocked";
  photoUrl?: string;
  photo?: IUserPhoto;
}

export interface IUserPhoto {
  data: Buffer;
  contentType: string;
  updatedAt: Date;
}

export interface IUserMethods {
  hashPassword(): void;
  isCorrectPassword(inputPassword: string): boolean;
}

export type UserModel = Model<IUser, {}, IUserMethods>;

const schema = new Schema<IUser, UserModel, IUserMethods>({
  firstName: String,
  lastName: String,
  email: {
    type: String,
    required: true,
    unique: true,
    match: /.+\@.+\..+/,
  },
  password: { type: String, required: true },
  role: { type: String, default: Role.User },
  registrationDate: { type: Date, default: Date.now },
  isBlocked: { type: Boolean },
  isDeleted: { type: Boolean },
  tokensLimit: { type: Number, default: 0 },
  tokensUsedMonth: { type: Number, default: 0 },
  wordsTranslatedMonth: { type: Number, default: 0 },
  tokensUsedTotal: { type: Number, default: 0 },
  tokenUsageStats: [
    {
      tokensUsedMonth: Number,
      wordsTranslatedMonth: Number,
      documentsChangedMonth: Number,
      date: Date,
    },
  ],
  usageMonth: {
    type: String,
    default: () => new Date().toISOString().slice(0, 7),
  },
  status: { type: String, default: "inactive" },
  photoUrl: String, // relative url of the photo endpoint, e.g. /api/users/<id>/photo?v=<timestamp>
  // Avatar bytes (compressed to ~256x256 WebP by the client), excluded from queries unless selected explicitly with "+photo"
  photo: {
    type: {
      data: Buffer,
      contentType: String,
      updatedAt: Date,
    },
    select: false,
  },
});

schema.index({ status: 1 });

// Implement method for password hashing
schema.method("hashPassword", async function hashPassword() {
  this.password = await bcrypt.hash(this.password as string, 12);
});

// Implement method for checking hashed passwords
schema.method(
  "isCorrectPassword",
  async function isCorrectPassword(inputPassword: string) {
    return await bcrypt.compare(inputPassword, this.password as string);
  }
);

// Issue names to anonymous users
schema.pre("save", async function (next) {
  if (!this.firstName) {
    this.firstName = this.email.split("@")[0];
  }
  next();
});

// Hash user passwords before saving to the database
schema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();

  await this.hashPassword();
  next();
});

// Convert email to lowercase
schema.pre("save", async function (next) {
  if (!this.isModified("email")) return next();

  this.email = this.email.toLowerCase();
  next();
});

// Update user's status
schema.pre("save", async function (next) {
  if (!this.isModified("isBlocked") && !this.isModified("tokensUsedMonth"))
    return next();

  if (this.tokensUsedMonth > 0 && !this.isBlocked) {
    this.status = "active";
  } else if (this.isBlocked) {
    this.status = "blocked";
  } else {
    this.status = "inactive";
  }

  next();
});

const User = model<IUser, UserModel>("User", schema);

export default User;
