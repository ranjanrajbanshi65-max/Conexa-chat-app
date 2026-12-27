const User = require("../models/User");

const {
  hashPassword,
  comparePassword,
} = require("../utils/password");

const {
  generateToken,
} = require("../utils/generateToken");

const {
  validateRegistration,
  validateLogin,
} = require("../utils/validators");

// ============================================================
// COOKIE CONFIGURATION
// ============================================================

const getCookieOptions = () => {
  const isProduction =
    process.env.NODE_ENV === "production";

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  };
};

// ============================================================
// SET AUTH COOKIE
// ============================================================

const setAuthCookie = (res, token) => {
  res.cookie(
    "conexaToken",
    token,
    getCookieOptions()
  );
};

// ============================================================
// CLEAR AUTH COOKIE
// ============================================================

const clearAuthCookie = (res) => {
  res.clearCookie(
    "conexaToken",
    getCookieOptions()
  );
};

// ============================================================
// SAFE USER RESPONSE
// ============================================================

const getSafeUser = (user) => {
  if (!user) {
    return null;
  }

  if (
    typeof user.toSafeObject === "function"
  ) {
    return user.toSafeObject();
  }

  const safeUser =
    typeof user.toObject === "function"
      ? user.toObject()
      : { ...user };

  delete safeUser.password;
  delete safeUser.googleId;
  delete safeUser.facebookId;
  delete safeUser.emailVerificationToken;
  delete safeUser.emailVerificationExpires;
  delete safeUser.passwordResetToken;
  delete safeUser.passwordResetExpires;
  delete safeUser.failedLoginAttempts;
  delete safeUser.lockedUntil;
  delete safeUser.passwordChangedAt;
  delete safeUser.lastLoginIp;
  delete safeUser.deletedAt;

  return safeUser;
};

// ============================================================
// REGISTER
// ============================================================

const register = async (req, res, next) => {
  try {
    const {
      name,
      username,
      email,
      password,
    } = req.body || {};

    // --------------------------------------------------------
    // VALIDATE REGISTRATION
    // --------------------------------------------------------

    const errors = validateRegistration({
      name,
      username,
      email,
      password,
    });

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message:
          "Please correct the registration errors",
        errors,
      });
    }

    // --------------------------------------------------------
    // NORMALIZE DATA
    // --------------------------------------------------------

    const normalizedName =
      name.trim();

    const normalizedUsername =
      username.trim().toLowerCase();

    const normalizedEmail =
      email.trim().toLowerCase();

    // --------------------------------------------------------
    // CHECK EMAIL
    // --------------------------------------------------------

    const existingEmail =
      await User.findOne({
        email: normalizedEmail,
      });

    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message:
          "An account with this email already exists",
        field: "email",
      });
    }

    // --------------------------------------------------------
    // CHECK USERNAME
    // --------------------------------------------------------

    const existingUsername =
      await User.findOne({
        username: normalizedUsername,
      });

    if (existingUsername) {
      return res.status(409).json({
        success: false,
        message:
          "This username is already taken",
        field: "username",
      });
    }

    // --------------------------------------------------------
    // HASH PASSWORD
    // --------------------------------------------------------

    const hashedPassword =
      await hashPassword(password);

    // --------------------------------------------------------
    // CREATE USER
    // --------------------------------------------------------

    const user =
      await User.create({
        name: normalizedName,
        username: normalizedUsername,
        email: normalizedEmail,
        password: hashedPassword,
        role: "user",
        status: "active",
        emailVerified: false,
        online: true,
        lastLoginAt: new Date(),
        lastLoginIp: req.ip || null,
      });

    // --------------------------------------------------------
    // GENERATE JWT
    // --------------------------------------------------------

    const token =
      generateToken(user);

    // --------------------------------------------------------
    // SET COOKIE
    // --------------------------------------------------------

    setAuthCookie(res, token);

    // --------------------------------------------------------
    // RESPONSE
    // --------------------------------------------------------

    return res.status(201).json({
      success: true,
      message:
        "Conexa account created successfully",
      user: getSafeUser(user),
      token,
    });
  } catch (error) {
    // --------------------------------------------------------
    // DUPLICATE KEY
    // --------------------------------------------------------

    if (
      error &&
      error.code === 11000
    ) {
      const duplicateField =
        Object.keys(
          error.keyPattern || {}
        )[0];

      if (
        duplicateField === "email"
      ) {
        return res.status(409).json({
          success: false,
          message:
            "An account with this email already exists",
          field: "email",
        });
      }

      if (
        duplicateField === "username"
      ) {
        return res.status(409).json({
          success: false,
          message:
            "This username is already taken",
          field: "username",
        });
      }

      return res.status(409).json({
        success: false,
        message:
          "An account with these details already exists",
        field:
          duplicateField || null,
      });
    }

    // --------------------------------------------------------
    // MONGOOSE VALIDATION
    // --------------------------------------------------------

    if (
      error &&
      error.name === "ValidationError"
    ) {
      const errors = {};

      Object.keys(
        error.errors || {}
      ).forEach((field) => {
        errors[field] =
          error.errors[field]?.message ||
          "Invalid value";
      });

      return res.status(400).json({
        success: false,
        message:
          "User data validation failed",
        errors,
      });
    }

    // --------------------------------------------------------
    // UNKNOWN ERROR
    // --------------------------------------------------------

    console.error(
      "REGISTER ERROR:",
      error
    );

    return next(error);
  }
};

// ============================================================
// LOGIN
// ============================================================

const login = async (req, res, next) => {
  try {
    const {
      email,
      password,
    } = req.body || {};

    // --------------------------------------------------------
    // VALIDATE LOGIN
    // --------------------------------------------------------

    const errors =
      validateLogin({
        email,
        password,
      });

    if (
      Object.keys(errors).length > 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Please provide a valid email and password",
        errors,
      });
    }

    // --------------------------------------------------------
    // NORMALIZE EMAIL
    // --------------------------------------------------------

    const normalizedEmail =
      email.trim().toLowerCase();

    // --------------------------------------------------------
    // FIND USER
    // --------------------------------------------------------

    const user =
      await User.findOne({
        email: normalizedEmail,
      }).select(
        "+password +failedLoginAttempts +lockedUntil"
      );

    // --------------------------------------------------------
    // USER NOT FOUND
    // --------------------------------------------------------

    if (!user) {
      return res.status(401).json({
        success: false,
        message:
          "Invalid email or password",
      });
    }

    // --------------------------------------------------------
    // ACCOUNT STATUS
    // --------------------------------------------------------

    if (
      user.status === "banned"
    ) {
      return res.status(403).json({
        success: false,
        message:
          "This account has been banned",
      });
    }

    if (
      user.status === "suspended"
    ) {
      return res.status(403).json({
        success: false,
        message:
          "This account has been suspended",
      });
    }

    if (
      user.status === "inactive"
    ) {
      return res.status(403).json({
        success: false,
        message:
          "This account is inactive",
      });
    }

    // --------------------------------------------------------
    // LOGIN LOCK
    // --------------------------------------------------------

    if (
      typeof user.isLocked === "function" &&
      user.isLocked()
    ) {
      return res.status(423).json({
        success: false,
        message:
          "Too many failed login attempts. Please try again later.",
      });
    }

    // --------------------------------------------------------
    // CHECK PASSWORD
    // --------------------------------------------------------

    const passwordMatches =
      await comparePassword(
        password,
        user.password
      );

    if (!passwordMatches) {
      const attempts =
        Number(
          user.failedLoginAttempts || 0
        ) + 1;

      user.failedLoginAttempts =
        attempts;

      if (attempts >= 5) {
        user.lockedUntil =
          new Date(
            Date.now() +
              15 * 60 * 1000
          );
      }

      await user.save();

      return res.status(401).json({
        success: false,
        message:
          "Invalid email or password",
      });
    }

    // --------------------------------------------------------
    // RESET LOGIN STATE
    // --------------------------------------------------------

    user.failedLoginAttempts = 0;
    user.lockedUntil = null;

    user.lastLoginAt =
      new Date();

    user.lastLoginIp =
      req.ip || null;

    user.online = true;

    await user.save();

    // --------------------------------------------------------
    // GENERATE JWT
    // --------------------------------------------------------

    const token =
      generateToken(user);

    // --------------------------------------------------------
    // SET COOKIE
    // --------------------------------------------------------

    setAuthCookie(res, token);

    // --------------------------------------------------------
    // RESPONSE
    // --------------------------------------------------------

    return res.status(200).json({
      success: true,
      message:
        "Login successful",
      user: getSafeUser(user),
      token,
    });
  } catch (error) {
    console.error(
      "LOGIN ERROR:",
      error
    );

    return next(error);
  }
};

// ============================================================
// LOGOUT
// ============================================================

const logout = async (req, res, next) => {
  try {
    if (req.user) {
      req.user.online = false;
      req.user.lastSeen =
        new Date();

      await req.user.save();
    }

    clearAuthCookie(res);

    return res.status(200).json({
      success: true,
      message:
        "Logged out successfully",
    });
  } catch (error) {
    console.error(
      "LOGOUT ERROR:",
      error
    );

    return next(error);
  }
};

// ============================================================
// GET CURRENT USER
// ============================================================
// IMPORTANT:
// authMiddleware sets req.user.
// Therefore we use req.user here instead of req.userId.
// ============================================================

const getCurrentUser = async (
  req,
  res,
  next
) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message:
          "Authentication required",
      });
    }

    const user = req.user;

    if (
      user.status !== "active"
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Account is not active",
      });
    }

    return res.status(200).json({
      success: true,
      user: getSafeUser(user),
    });
  } catch (error) {
    console.error(
      "GET CURRENT USER ERROR:",
      error
    );

    return next(error);
  }
};

// ============================================================
// REFRESH TOKEN
// ============================================================
// IMPORTANT:
// authMiddleware sets req.user.
// Therefore we use req.user here too.
// ============================================================

const refreshToken = async (
  req,
  res,
  next
) => {
  try {
    if (!req.user) {
      clearAuthCookie(res);

      return res.status(401).json({
        success: false,
        message:
          "Authentication required",
      });
    }

    const user = req.user;

    if (
      user.status !== "active"
    ) {
      clearAuthCookie(res);

      return res.status(403).json({
        success: false,
        message:
          "Account is not active",
      });
    }

    // --------------------------------------------------------
    // GENERATE NEW TOKEN
    // --------------------------------------------------------

    const token =
      generateToken(user);

    // --------------------------------------------------------
    // UPDATE COOKIE
    // --------------------------------------------------------

    setAuthCookie(
      res,
      token
    );

    // --------------------------------------------------------
    // RESPONSE
    // --------------------------------------------------------

    return res.status(200).json({
      success: true,
      message:
        "Token refreshed successfully",
      user: getSafeUser(user),
      token,
    });
  } catch (error) {
    console.error(
      "REFRESH TOKEN ERROR:",
      error
    );

    return next(error);
  }
};

// ============================================================
// EXPORT
// ============================================================

module.exports = {
  register,
  login,
  logout,
  getCurrentUser,
  refreshToken,
};