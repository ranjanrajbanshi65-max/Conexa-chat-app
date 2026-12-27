const requiredEnv = [
  "MONGO_URI",
  "JWT_SECRET",
];

const validateEnv = () => {
  const missing = requiredEnv.filter(
    (key) => !process.env[key]
  );

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}`
    );
  }

  return {
    nodeEnv: process.env.NODE_ENV || "development",
    port: Number(process.env.PORT) || 5000,
    mongoUri: process.env.MONGO_URI,
    jwtSecret: process.env.JWT_SECRET,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
    clientUrl:
      process.env.CLIENT_URL || "http://localhost:5173",
    adminUrl:
      process.env.ADMIN_URL || "http://localhost:5174",
    maxFileSize:
      Number(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024,
  };
};

module.exports = {
  validateEnv,
};