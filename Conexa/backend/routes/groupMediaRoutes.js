const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const mongoose = require("mongoose");
const multer = require("multer");

const Group = require("../models/Group");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, "..", "uploads", "group-media");

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MAX_FILE_BYTES = 50 * 1024 * 1024;
const ALLOWED_MIME = /^(image|video|audio)\//;

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),

  filename: (req, file, cb) => {
    const safeExt = path
      .extname(file.originalname || "")
      .toLowerCase()
      .replace(/[^a-z0-9.]/g, "")
      .slice(0, 8);

    cb(
      null,
      `${Date.now()}-${crypto.randomBytes(12).toString("hex")}${safeExt}`
    );
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_BYTES,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME.test(file.mimetype || "")) {
      return cb(
        new Error("Only photo, video, GIF or audio files are allowed.")
      );
    }

    return cb(null, true);
  },
});

const getUserId = (req) =>
  String(
    req.user?.userId ||
      req.user?.id ||
      req.user?._id ||
      req.userId ||
      ""
  );

// Only active members (not banned, group not deleted) can upload.
const requireGroupMember = async (req, res, next) => {
  try {
    const userId = getUserId(req);
    const { groupId } = req.params;

    if (
      !mongoose.Types.ObjectId.isValid(groupId) ||
      !mongoose.Types.ObjectId.isValid(userId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid group or user ID.",
      });
    }

    const group = await Group.findById(groupId).select(
      "isActive members.user members.banned"
    );

    const isMember =
      Boolean(group) &&
      group.isActive !== false &&
      group.members.some(
        (member) =>
          String(member.user) === userId && !member.banned
      );

    if (!isMember) {
      return res.status(404).json({
        success: false,
        message: "Group not found or access denied.",
      });
    }

    return next();
  } catch (error) {
    console.error("Group media access error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not verify group access.",
    });
  }
};

const handleSingleUpload = (req, res, next) => {
  upload.single("file")(req, res, (error) => {
    if (!error) return next();

    const tooLarge = error.code === "LIMIT_FILE_SIZE";

    return res.status(tooLarge ? 413 : 400).json({
      success: false,
      message: tooLarge
        ? "File is larger than 50 MB."
        : error.message || "Upload failed.",
    });
  });
};

const getKind = (mimetype) => {
  if (mimetype === "image/gif") return "gif";
  if (mimetype.startsWith("image/")) return "image";
  if (mimetype.startsWith("video/")) return "video";
  return "audio";
};

// POST /api/group-media/:groupId/upload
router.post(
  "/:groupId/upload",
  authMiddleware,
  requireGroupMember,
  handleSingleUpload,
  (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file received.",
      });
    }

    const duration = Math.min(
      Math.max(Number(req.body?.duration) || 0, 0),
      3600
    );

    return res.status(201).json({
      success: true,
      attachment: {
        url: `/uploads/group-media/${req.file.filename}`,
        kind: getKind(req.file.mimetype),
        mimeType: req.file.mimetype,
        name: String(req.file.originalname || "").slice(0, 255),
        size: req.file.size,
        duration,
      },
    });
  }
);

module.exports = router;