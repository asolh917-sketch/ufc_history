require("dotenv").config();
const mongoose = require("mongoose");
const readline = require("readline");
const Admin = require("../models/Admin");

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (question) => new Promise((resolve) => rl.question(question, resolve));
(async () => {
  try {
    const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/ufc_history";
    await mongoose.connect(uri);
    const username = (await ask("Administrator username: ")).trim();
    const displayName = (await ask("Display name: ")).trim() || "Archive administrator";
    const password = await ask("Password (at least 10 characters): ");
    if (!username || password.length < 10) throw new Error("A username and a password with at least 10 characters are required.");
    const admin = new Admin({ username, displayName, role: "admin", active: true });
    await Admin.register(admin, password);
    console.log(`Administrator '${username}' created. Sign in at /admin/login.`);
  } catch (error) {
    console.error(`Could not create administrator: ${error.message}`);
    process.exitCode = 1;
  } finally {
    rl.close();
    await mongoose.connection.close();
  }
})();
