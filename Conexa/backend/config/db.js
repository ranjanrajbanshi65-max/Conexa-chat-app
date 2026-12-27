const mongoose = require("mongoose");
const dns = require("dns");

// ============================================================
// MONGODB DNS CONFIGURATION
// ============================================================

// Your system is currently giving Node:
// 127.0.0.1
//
// That local DNS resolver is refusing MongoDB Atlas SRV queries.
// Use public DNS resolvers for Node's MongoDB SRV lookup.

dns.setServers([
  "8.8.8.8",
  "1.1.1.1",
]);

// ============================================================
// DATABASE CONNECTION
// ============================================================

const connectDB = async () => {
  try {
    console.log("==========================================");
    console.log("       CONNECTING TO MONGODB ATLAS");
    console.log("==========================================");

    if (!process.env.MONGO_URI) {
      throw new Error(
        "MONGO_URI is missing from the environment variables."
      );
    }

    // --------------------------------------------------------
    // Connect to MongoDB Atlas
    // --------------------------------------------------------

    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 15000,
      connectTimeoutMS: 15000,
      socketTimeoutMS: 45000,
      maxPoolSize: 10,
      minPoolSize: 2,
      retryWrites: true,
    });

    console.log("");
    console.log("==========================================");
    console.log("       MONGODB CONNECTION SUCCESS");
    console.log("==========================================");

    console.log(
      `Database : ${
        mongoose.connection.name || "Conexa"
      }`
    );

    console.log(
      `Host     : ${
        mongoose.connection.host || "MongoDB Atlas"
      }`
    );

    console.log(
      `ReadyState : ${mongoose.connection.readyState}`
    );

    console.log("==========================================");
    console.log("");
  } catch (error) {
    console.error("");
    console.error("==========================================");
    console.error("       MONGODB CONNECTION FAILED");
    console.error("==========================================");

    console.error("Name:", error.name);
    console.error("Message:", error.message);

    if (error.code) {
      console.error("Code:", error.code);
    }

    if (error.reason) {
      console.error("Reason:", error.reason);
    }

    console.error("==========================================");
    console.error("");

    throw error;
  }
};

// ============================================================
// MONGOOSE CONNECTION EVENTS
// ============================================================

mongoose.connection.on("connected", () => {
  console.log("MongoDB event: connected");
});

mongoose.connection.on("error", (error) => {
  console.error(
    "MongoDB connection error:",
    error.message
  );
});

mongoose.connection.on("disconnected", () => {
  console.log("MongoDB event: disconnected");
});

// ============================================================
// EXPORT
// ============================================================

module.exports = connectDB;