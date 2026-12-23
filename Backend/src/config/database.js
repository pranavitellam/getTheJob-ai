const mongoose = require("mongoose");
mongoose.set("bufferCommands", false);
mongoose.connection.on("disconnected", () => console.warn("MongoDB disconnected"));
mongoose.connection.on("error", err => console.error("MongoDB", err.name, err.code));
module.exports = async function connect() {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  await require("../models/user.model").init();
  console.log("MongoDB ready");
};
