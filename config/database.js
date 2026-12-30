const mongoose = require("mongoose");

async function connectDatabase() {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    console.log("MongoDB URI not set. Using the included JSON starter archive.");
    return false;
  }

  try {
    await mongoose.connect(mongoUri);
    console.log("Successfully connected to MongoDB using Mongoose!");
    return true;
  } catch (error) {
    console.error(`MongoDB connection failed: ${error.message}`);
    console.log("The website will continue with the included JSON starter archive.");
    return false;
  }
}

module.exports = { connectDatabase };
