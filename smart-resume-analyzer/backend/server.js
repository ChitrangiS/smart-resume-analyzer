const mongoose = require("mongoose");
const config = require("./config");
const app = require("./app");

// Keep trying to reach MongoDB in the background; DB routes return 503 until it is connected.
async function connectWithRetry() {
  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
    console.log("MongoDB connected");
  } catch (err) {
    console.error(`MongoDB connection failed (${err.message}). Retrying in 5s...`);
    setTimeout(connectWithRetry, 5000);
  }
}

app.listen(config.port, () => {
  console.log(`Backend running at http://localhost:${config.port}`);
  if (!config.llm.apiKey) console.warn("ANTHROPIC_API_KEY is not set: AI feedback will be disabled.");
});
connectWithRetry();
