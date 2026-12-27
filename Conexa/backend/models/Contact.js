const mongoose = require("mongoose");

const contactSchema = new mongoose.Schema(
  {
    // User who owns this contact relationship
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // The other user
    contact: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Contact relationship state
    status: {
      type: String,
      enum: ["pending", "accepted", "rejected", "blocked"],
      default: "pending",
      index: true,
    },

    // Who originally sent the request
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Optional nickname for this contact
    nickname: {
      type: String,
      trim: true,
      maxlength: 80,
      default: "",
    },

    // Optional note
    note: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    acceptedAt: {
      type: Date,
      default: null,
    },

    rejectedAt: {
      type: Date,
      default: null,
    },

    blockedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate relationship records
contactSchema.index(
  {
    user: 1,
    contact: 1,
  },
  {
    unique: true,
  }
);

contactSchema.index({
  user: 1,
  status: 1,
});

contactSchema.index({
  contact: 1,
  status: 1,
});

module.exports = mongoose.model("Contact", contactSchema);