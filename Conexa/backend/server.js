
require("dotenv").config();

// ============================================================
// CORE IMPORTS
// ============================================================

const http = require("http");
const express = require("express");
const helmet = require("helmet");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");

// ============================================================
// CONFIGURATION
// ============================================================

const { validateEnv } = require("./config/env");
const connectDB = require("./config/db");
const corsMiddleware = require("./config/cors");
const initializeSocket = require("./config/socket");

// ============================================================
// ROUTE IMPORTS
// ============================================================

const authRoutes = require("./routes/authRoutes");
const contactRoutes = require("./routes/contactRoutes");
const messageRoutes = require("./routes/messageRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const aiRoutes = require("./routes/aiRoutes");
const conversationDetailsRoutes = require("./routes/conversationDetails");
const groupRoutes = require("./routes/groupRoutes");
const inviteRoutes = require("./routes/groupInvitationRoutes");
const groupMessageRoutes = require("./routes/groupMessageRoutes");

// ============================================================
// ERROR HANDLING
// ============================================================

const {
  notFound,
  errorHandler,
} = require("./middleware/errorMiddleware");

// ============================================================
// ENVIRONMENT VALIDATION
// ============================================================

let config;

try {
  config = validateEnv();
} catch (error) {
  console.error("");
  console.error("==========================================");
  console.error(" ENVIRONMENT CONFIGURATION ERROR");
  console.error("==========================================");
  console.error(error.message);
  console.error("");

  process.exit(1);
}

// ============================================================
// EXPRESS APPLICATION
// IMPORTANT: INITIALIZE APP BEFORE app.use()
// ============================================================

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);

// ============================================================
// SECURITY
// ============================================================

app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: "cross-origin",
    },
    contentSecurityPolicy: false,
  })
);

// ============================================================
// LOGGING
// ============================================================

if (config.nodeEnv === "development") {
  app.use(morgan("dev"));
} else {
  app.use(morgan("combined"));
}

// ============================================================
// CORS
// ============================================================

app.use(corsMiddleware);

// ============================================================
// BODY PARSERS
// ============================================================

app.use(
  express.json({
    limit: "10mb",
  })
);

app.use(
  express.urlencoded({
    extended: true,
    limit: "10mb",
  })
);

// ============================================================
// COOKIE PARSER
// ============================================================

app.use(cookieParser());

// ============================================================
// REQUEST METADATA
// ============================================================

app.use((req, res, next) => {
  req.requestTime = new Date();
  next();
});
//=============================================================
//ACCOUNT SECTION
//=============================================================
app.use("/api/account", require("./routes/accountRoutes"));

// ============================================================
// ROOT ROUTE
// ============================================================

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to Conexa API",
    application: "Conexa",
    version: "1.0.0",
    environment: config.nodeEnv,

    endpoints: {
      health: "/api/health",
      auth: "/api/auth",
      register: "/api/auth/register",
      login: "/api/auth/login",
      currentUser: "/api/auth/me",
      refresh: "/api/auth/refresh",
      logout: "/api/auth/logout",
      contacts: "/api/contacts",
      messages: "/api/messages",
      conversations: "/api/conversations",
      dashboard: "/api/dashboard",
      ai: "/api/ai",
      groups: "/api/groups",
      invites: "/api/invites",
    },

    timestamp: new Date().toISOString(),
  });
});

// ============================================================
// HEALTH CHECK
// ============================================================

app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Conexa API is running",
    environment: config.nodeEnv,
    service: "conexa-backend",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  });
});

// ============================================================
// API STATUS
// ============================================================

app.get("/api", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Conexa API",
    status: "online",

    modules: {
      authentication: true,
      contacts: true,
      messages: true,
      conversations: true,
      dashboard: true,
      ai: true,
      groups: true,
      invitations: true,
      socketIO: true,
    },

    timestamp: new Date().toISOString(),
  });
});

// ============================================================
// API ROUTES
// All routes are registered AFTER app initialization.
// ============================================================

// AUTHENTICATION
app.use("/api/auth", authRoutes);

// CONTACTS
app.use("/api/contacts", contactRoutes);

// FRIEND SUGGETIONS
app.use("/api/suggestions", require("./routes/suggestionRoutes"));

// MESSAGES
app.use("/api/messages", messageRoutes);

// DASHBOARD
app.use("/api/dashboard", dashboardRoutes);

// AI
app.use("/api/ai", aiRoutes);

// CONVERSATION DETAILS
app.use("/api/conversations", conversationDetailsRoutes);

// GROUPS
app.use("/api/groups", groupRoutes);

// GROUP INVITATIONS
app.use("/api/invites", inviteRoutes);
//=========================================================
//MASSAGE ROUTES
//=========================================================
app.use("/api/group-messages", groupMessageRoutes);

//=============================================================
//SETTING
//=============================================================
app.use(
  "/api/settings",
  require("./routes/settingsRoutes")
);

app.use("/api/account", require("./routes/accountRoutes"));   

//=============================================================
//Extra Features
//=============================================================
app.use("/api/extra", require("./routes/extraRoutes"));

//=============================================================
//Workspace
//=============================================================
app.use("/api/workspace", require("./routes/workspaceRoutes"));
app.use("/api/teams", require("./routes/teamRoutes"));

// ============================================================
// HTTP SERVER
// ============================================================

const server = http.createServer(app);

// ============================================================
// SOCKET.IO
// ============================================================

let io = null;

try {
  io = initializeSocket(server);

  if (!io) {
    throw new Error(
      "Socket.IO initialization returned no instance."
    );
  }

  // Available to controllers through req.app.get("io").
  app.set("io", io);

  console.log("Socket.IO initialized successfully.");
} catch (error) {
  console.error("");
  console.error("==========================================");
  console.error(" SOCKET.IO INITIALIZATION ERROR");
  console.error("==========================================");
  console.error(error.message);
  console.error("");

  process.exit(1);
}

// ============================================================
// 404 HANDLER
// Keep this AFTER all API routes.
// ============================================================

app.use(notFound);

// ============================================================
// GLOBAL ERROR HANDLER
// Keep this AFTER the 404 handler.
// ============================================================

app.use(errorHandler);

// ============================================================
// SERVER STATE
// ============================================================

let isShuttingDown = false;


// ============================================================
// START SERVER
// ============================================================

const startServer = async () => {
  try {
    console.log("");
    console.log("==========================================");
    console.log("       CONEXA BACKEND STARTING");
    console.log("==========================================");
    console.log("");

    // DATABASE
    console.log("Checking MongoDB connection...");

    await connectDB();

    console.log("MongoDB connection successful.");

    // START HTTP SERVER
    server.listen(config.port, "0.0.0.0", () => {
      console.log("");
      console.log("==========================================");
      console.log("        CONEXA BACKEND READY");
      console.log("==========================================");
      console.log("");

      console.log(`Environment   : ${config.nodeEnv}`);
      console.log(`Port          : ${config.port}`);
      console.log(`API           : http://localhost:${config.port}`);
      console.log(`Health        : http://localhost:${config.port}/api/health`);
      console.log(`Register      : http://localhost:${config.port}/api/auth/register`);
      console.log(`Login         : http://localhost:${config.port}/api/auth/login`);
      console.log(`Current User  : http://localhost:${config.port}/api/auth/me`);
      console.log(`Messages      : http://localhost:${config.port}/api/messages`);
      console.log(`Conversations : http://localhost:${config.port}/api/conversations`);
      console.log(`Groups        : http://localhost:${config.port}/api/groups`);
      console.log(`Invitations   : http://localhost:${config.port}/api/invites`);
      console.log("Socket.IO     : Ready");
      console.log("MongoDB       : Connected");

      console.log("");
      console.log("Active modules:");
      console.log("  ✓ Authentication");
      console.log("  ✓ Contacts");
      console.log("  ✓ Messages");
      console.log("  ✓ Conversations");
      console.log("  ✓ Dashboard");
      console.log("  ✓ AI");
      console.log("  ✓ Groups");
      console.log("  ✓ Group invitations");
      console.log("  ✓ Socket.IO");
      console.log("");
      console.log("==========================================");
      console.log("");
    });
  } catch (error) {
    console.error("");
    console.error("==========================================");
    console.error(" CONEXA BACKEND STARTUP FAILED");
    console.error("==========================================");
    console.error("");
    console.error("Error:", error.message);

    if (error.stack) {
      console.error("");
      console.error(error.stack);
    }

    console.error("");
    process.exit(1);
  }
};

// ============================================================
// GRACEFUL SHUTDOWN
// ============================================================

const shutdown = async (signal) => {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  console.log("");
  console.log("==========================================");
  console.log(`${signal} RECEIVED`);
  console.log("==========================================");
  console.log("");
  console.log("Stopping Conexa backend...");

  try {
    // CLOSE HTTP SERVER
    if (server.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }

          console.log("HTTP server closed.");
          resolve();
        });
      });
    }

    // CLOSE SOCKET.IO
    if (io) {
      await new Promise((resolve) => {
        io.close(() => {
          console.log("Socket.IO closed.");
          resolve();
        });
      });
    }

    // CLOSE MONGODB
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
      console.log("MongoDB connection closed.");
    }

    console.log("");
    console.log("Conexa backend stopped successfully.");
    console.log("");

    process.exit(0);
  } catch (error) {
    console.error("");
    console.error("Shutdown error:", error.message);
    console.error("");

    process.exit(1);
  }
};

// ============================================================
// PROCESS SIGNALS
// ============================================================

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

// ============================================================
// UNHANDLED PROMISE REJECTION
// ============================================================

process.on("unhandledRejection", (reason) => {
  console.error("");
  console.error("==========================================");
  console.error(" UNHANDLED PROMISE REJECTION");
  console.error("==========================================");
  console.error("");
  console.error(reason);
  console.error("");
});

// ============================================================
// UNCAUGHT EXCEPTION
// ============================================================

process.on("uncaughtException", (error) => {
  console.error("");
  console.error("==========================================");
  console.error("       UNCAUGHT EXCEPTION");
  console.error("==========================================");
  console.error("");
  console.error(error);
  console.error("");

  shutdown("UNCAUGHT_EXCEPTION");
});

// ============================================================
// START APPLICATION
// ============================================================

startServer();

// ============================================================
// EXPORTS
// ============================================================

module.exports = {
  app,
  server,
  get io() {
    return io;
  },
};
