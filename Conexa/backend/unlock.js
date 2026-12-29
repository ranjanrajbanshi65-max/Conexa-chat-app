require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const User = require("./models/User");
const { hashPassword } = require("./utils/password");

(async () => {
  await connectDB();

  const update = { failedLoginAttempts: 0, lockedUntil: null };

  // New password has change when you can give commande
  const newPassword = process.argv[2];
  if (newPassword) update.password = await hashPassword(newPassword);

  const result = await User.updateOne(
    { email: "ranjanrajbanshi65@gmail.com" },
    { $set: update }
  );

  console.log(result.matchedCount ? "Unlocked" : "email not found");
  await mongoose.disconnect();
  process.exit(0);
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});