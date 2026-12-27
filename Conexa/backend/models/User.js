const mongoose = require("mongoose");

// ============================================================
// USER SCHEMA
// ============================================================

const userSchema = new mongoose.Schema(
  {
    // ==========================================================
    // BASIC INFORMATION
    // ==========================================================

    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: [2, "Name must contain at least 2 characters"],
      maxlength: [80, "Name cannot exceed 80 characters"],
    },

    username: {
      type: String,
      required: [true, "Username is required"],
      unique: true,
      trim: true,
      lowercase: true,
      minlength: [3, "Username must contain at least 3 characters"],
      maxlength: [30, "Username cannot exceed 30 characters"],
      match: [
        /^[a-z0-9_]+$/,
        "Username can contain only letters, numbers and underscores",
      ],
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: [150, "Email cannot exceed 150 characters"],
    },

    // ==========================================================
    // AUTHENTICATION
    // ==========================================================

    password: {
      type: String,
      required: function () {
        return !this.googleId && !this.facebookId;
      },
      minlength: [6, "Password must contain at least 6 characters"],
      select: false,
    },

    googleId: {
      type: String,
      unique: true,
      sparse: true,
      select: false,
    },

    facebookId: {
      type: String,
      unique: true,
      sparse: true,
      select: false,
    },

    // ==========================================================
    // PROFILE
    // ==========================================================

    avatar: {
      type: String,
      default: "",
      trim: true,
    },

    phone: {
      type: String,
      default: "",
      trim: true,
      maxlength: [30, "Phone number is too long"],
    },

    bio: {
      type: String,
      default: "",
      trim: true,
      maxlength: [500, "Bio cannot exceed 500 characters"],
    },

    // ==========================================================
    // ACCOUNT STATUS
    // ==========================================================

    role: {
      type: String,
      enum: ["user", "admin", "superadmin"],
      default: "user",
    },

    status: {
      type: String,
      enum: [
        "active",
        "inactive",
        "suspended",
        "banned",
        "pending",
      ],
      default: "active",
    },

    // ==========================================================
    // EMAIL VERIFICATION
    // ==========================================================

    emailVerified: {
      type: Boolean,
      default: false,
    },

    emailVerificationToken: {
      type: String,
      default: null,
      select: false,
    },

    emailVerificationExpires: {
      type: Date,
      default: null,
      select: false,
    },

    // ==========================================================
    // PASSWORD RESET
    // ==========================================================

    passwordResetToken: {
      type: String,
      default: null,
      select: false,
    },

    passwordResetExpires: {
      type: Date,
      default: null,
      select: false,
    },

    // ==========================================================
    // ONLINE / PRESENCE
    // ==========================================================

    online: {
      type: Boolean,
      default: false,
    },

    lastSeen: {
      type: Date,
      default: null,
    },

        discovery: {
      enabled: { type: Boolean, default: false },
      location: {
        type: { type: String, enum: ["Point"], select: false },
        coordinates: { type: [Number], default: undefined, select: false },
      },
      updatedAt: { type: Date, default: null },
      hidden: {
        type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
        select: false,
      },
    },

    // ==========================================================
    // PRIVACY
    // ==========================================================

    privacy: {
      profileVisibility: {
        type: String,
        enum: ["public", "contacts", "private"],
        default: "public",
      },

      lastSeenVisibility: {
        type: String,
        enum: ["everyone", "contacts", "nobody"],
        default: "everyone",
      },

      onlineStatusVisibility: {
        type: String,
        enum: ["everyone", "contacts", "nobody"],
        default: "everyone",
      },
    },

    // ==========================================================
    // NOTIFICATION SETTINGS
    // ==========================================================

    notifications: {
      messages: {
        type: Boolean,
        default: true,
      },

      friendRequests: {
        type: Boolean,
        default: true,
      },

      calls: {
        type: Boolean,
        default: true,
      },

      groups: {
        type: Boolean,
        default: true,
      },

      ai: {
        type: Boolean,
        default: true,
      },
    },

    // ==========================================================
    // SECURITY
    // ==========================================================

    failedLoginAttempts: {
      type: Number,
      default: 0,
    },

    lockedUntil: {
      type: Date,
      default: null,
      select: false,
    },

    passwordChangedAt: {
      type: Date,
      default: null,
      select: false,
    },

    // ==========================================================
    // LAST ACTIVITY
    // ==========================================================

    lastLoginAt: {
      type: Date,
      default: null,
    },

    lastLoginIp: {
      type: String,
      default: null,
      select: false,
    },

    // ==========================================================
    // ACCOUNT DELETION
    // ==========================================================

    deletedAt: {
      type: Date,
      default: null,
      select: false,
    },
  },
  {
    timestamps: true,
  }
);


// ============================================================
// INDEXES
// ============================================================

// username and email indexes are automatically created
// through unique: true in their schema definitions.

// Account status index
userSchema.index({
  status: 1,
});

// Online users and last-seen queries
userSchema.index({
  online: 1,
  lastSeen: -1,
});

// Discovery geolocation index
userSchema.index({
  "discovery.location": "2dsphere",
});

// ============================================================
// HIDE SENSITIVE DATA
// ============================================================

userSchema.methods.toSafeObject = function () {
  const user = this.toObject();

  delete user.password;
  delete user.googleId;
  delete user.facebookId;
  delete user.emailVerificationToken;
  delete user.emailVerificationExpires;
  delete user.passwordResetToken;
  delete user.passwordResetExpires;
  delete user.failedLoginAttempts;
  delete user.lockedUntil;
  delete user.passwordChangedAt;
  delete user.lastLoginIp;
  delete user.deletedAt;

  return user;
};

// ============================================================
// ACCOUNT LOCK CHECK
// ============================================================

userSchema.methods.isLocked = function () {
  return (
    this.lockedUntil &&
    this.lockedUntil.getTime() > Date.now()
  );
};

// ============================================================
// EXPORT
// ============================================================

const User = mongoose.model("User", userSchema);

module.exports = User;