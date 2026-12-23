require("dotenv").config({ quiet: true });
const connect = require("./src/config/database");

async function start() {
  for (const name of ["MONGO_URI", "JWT_SECRET", "CLIENT_URL"]) {
    if (!process.env[name]?.trim()) throw new Error("Missing " + name);
  }
  const app = require("./src/app");
  await connect();
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => console.log("Listening on port", port));
}

start().catch(error => {
  console.error("Startup failed:", error.message?.startsWith("Missing ") ?
    error.message.split(" ").slice(0,2).join(" ") : error.name, error.code || "");
  process.exit(1);
});
