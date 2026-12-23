require("dotenv").config({ quiet: true });
const connect = require("./src/config/database");

let stage = "configuration";
async function start() {
  for (const name of ["MONGO_URI", "JWT_SECRET", "CLIENT_URL"]) {
    if (!process.env[name]?.trim()) {
      console.error("Missing", name);
      process.exit(1);
    }
  }
  stage = "database connection and user indexes";
  await connect();
  stage = "route initialization";
  const app = require("./src/app");
  stage = "HTTP listener";
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => console.log("Listening on port", port));
}

start().catch(error => {
  // Only log source locations, never exception text or connection details.
  console.error("Startup failed:", stage, error.name, error.code || "");
  for (const line of String(error.stack).split("\n").slice(1, 9)) {
    const location = line.match(/(?:\/src\/|\/node_modules\/|\/server\.js|node:internal\/)[\w@./:-]+:\d+:\d+\)?$/);
    if (location) console.error(location[0]);
  }
  process.exit(1);
});
