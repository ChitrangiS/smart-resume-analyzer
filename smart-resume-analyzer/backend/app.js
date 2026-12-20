const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const config = require("./config");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();
app.disable("x-powered-by");
app.use(cors({ origin: config.clientUrl }));
app.use(express.json({ limit: "100kb" }));

app.use("/api", require("./routes/api"));

app.get("/health", (req, res) =>
  res.json({ status: "ok", database: mongoose.connection.readyState === 1 ? "connected" : "disconnected" })
);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
