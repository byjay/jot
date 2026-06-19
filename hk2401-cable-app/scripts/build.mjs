import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "dist");

if (existsSync(dist)) {
  rmSync(dist, { recursive: true, force: true });
}

mkdirSync(dist, { recursive: true });

for (const entry of ["index.html", "css", "js", "data", "assets", "functions"]) {
  cpSync(join(root, entry), join(dist, entry), { recursive: true });
}

console.log(`Built standalone HK2401 Cable app to ${dist}`);
