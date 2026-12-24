const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const app = express();
const origins = process.env.CLIENT_URL.split(",").map(value => new URL(value.trim()).origin);

app.disable("x-powered-by");
app.use((req, res, next) => {
  const origin = req.get("Origin");
  if (origin && !origins.includes(origin)) {
    return res.status(403).json({message: "Origin not allowed"});
  }
  next();
});
app.use(cors({ origin: origins, credentials: true }));
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({message: "Database unavailable. Please retry shortly."});
  }
  next();
});
app.get("/health", (req,res) => res.json({ready:true}));
app.use(express.json());
app.use(require("cookie-parser")());
app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/interview", require("./routes/interview.routes"));
app.use("/api/tracker", require("./routes/tracker.routes"));
app.use("/api/alerts", require("./routes/alerts.routes"));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  console.error(req.method, req.path, err.name, err.code);
  if (err.code === 11000) return res.status(409).json({message:"Username or email already registered"});
  if (err.code === "LIMIT_FILE_SIZE") return res.status(413).json({message:"PDF exceeds 3 MB"});
  if (err.status === 429 || err.response?.status === 429) return res.status(429).json({message:"AI quota reached. Try again later."});
  if (err.status === 400 || ["MulterError","CastError","ValidationError"].includes(err.name))
    return res.status(400).json({message:"Invalid request data"});
  if (/Mongo(Network|ServerSelection)|Mongoose/.test(err.name))
    return res.status(503).json({message:"Database unavailable. Please retry shortly."});
  res.status(500).json({message:"Service error. Please try again later."});
});
module.exports = app;
