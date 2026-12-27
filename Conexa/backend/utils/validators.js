const validator = require("validator");

// ============================================================
// NAME
// ============================================================

const validateName = (name) => {
  if (!name || typeof name !== "string") {
    return "Name is required";
  }

  const value = name.trim();

  if (value.length < 2) {
    return "Name must contain at least 2 characters";
  }

  if (value.length > 80) {
    return "Name cannot exceed 80 characters";
  }

  return null;
};

// ============================================================
// USERNAME
// ============================================================

const validateUsername = (username) => {
  if (!username || typeof username !== "string") {
    return "Username is required";
  }

  const value = username.trim().toLowerCase();

  if (value.length < 3) {
    return "Username must contain at least 3 characters";
  }

  if (value.length > 30) {
    return "Username cannot exceed 30 characters";
  }

  if (!/^[a-z0-9_]+$/.test(value)) {
    return "Username can contain only letters, numbers and underscores";
  }

  return null;
};

// ============================================================
// EMAIL
// ============================================================

const validateEmail = (email) => {
  if (!email || typeof email !== "string") {
    return "Email is required";
  }

  const value = email.trim().toLowerCase();

  if (!validator.isEmail(value)) {
    return "Please provide a valid email address";
  }

  if (value.length > 150) {
    return "Email cannot exceed 150 characters";
  }

  return null;
};

// ============================================================
// PASSWORD
// ============================================================

const validatePassword = (password) => {
  if (!password || typeof password !== "string") {
    return "Password is required";
  }

  if (password.length < 6) {
    return "Password must contain at least 6 characters";
  }

  if (password.length > 128) {
    return "Password cannot exceed 128 characters";
  }

  return null;
};

// ============================================================
// REGISTRATION VALIDATION
// ============================================================

const validateRegistration = ({
  name,
  username,
  email,
  password,
}) => {
  const errors = {};

  const nameError = validateName(name);
  const usernameError = validateUsername(username);
  const emailError = validateEmail(email);
  const passwordError = validatePassword(password);

  if (nameError) {
    errors.name = nameError;
  }

  if (usernameError) {
    errors.username = usernameError;
  }

  if (emailError) {
    errors.email = emailError;
  }

  if (passwordError) {
    errors.password = passwordError;
  }

  return errors;
};

// ============================================================
// LOGIN VALIDATION
// ============================================================

const validateLogin = ({
  email,
  password,
}) => {
  const errors = {};

  const emailError = validateEmail(email);
  const passwordError = validatePassword(password);

  if (emailError) {
    errors.email = emailError;
  }

  if (passwordError) {
    errors.password = passwordError;
  }

  return errors;
};

module.exports = {
  validateName,
  validateUsername,
  validateEmail,
  validatePassword,
  validateRegistration,
  validateLogin,
};