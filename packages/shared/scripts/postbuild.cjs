const fs = require("fs");
const path = require("path");

const cjsDir = path.join(__dirname, "..", "dist", "cjs");
const pkgJsonPath = path.join(cjsDir, "package.json");

fs.mkdirSync(cjsDir, { recursive: true });
fs.writeFileSync(pkgJsonPath, JSON.stringify({ type: "commonjs" }, null, 2));
