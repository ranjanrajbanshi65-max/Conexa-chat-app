const UserSettings = require("../models/UserSettings");

exports.getSettings = async (req, res) => {
  try {
    let settings = await UserSettings.findOne({ userId: req.user._id });
    if (!settings) {
      settings = await UserSettings.create({ userId: req.user._id });
    }
    res.json(settings);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch settings" });
  }
};

exports.updateSettings = async (req, res) => {
  try {
    const updates = req.body;
    let settings = await UserSettings.findOneAndUpdate(
      { userId: req.user._id },
      { $set: updates },
      { new: true, upsert: true }
    );
    res.json({ message: "Settings updated successfully", settings });
  } catch (err) {
    res.status(500).json({ error: "Failed to update settings" });
  }
};

exports.exportUserData = async (req, res) => {
  try {
    const settings = await UserSettings.findOne({ userId: req.user._id });
    res.setHeader("Content-Disposition", "attachment; filename=conexa-data-export.json");
    res.setHeader("Content-Type", "application/json");
    res.send(JSON.stringify(settings, null, 2));
  } catch (err) {
    res.status(500).json({ error: "Data export failed" });
  }
};