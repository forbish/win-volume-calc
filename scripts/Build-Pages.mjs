import {
  mkdirSync,
  copyFileSync,
  writeFileSync,
  readdirSync,
  lstatSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const source = fileURLToPath(new URL("../dist", import.meta.url));
const output = resolve(process.argv[2] || "build/pages");
const expected = [
  "app.mjs",
  "backgrounds",
  "backgrounds/dark.webp",
  "backgrounds/light.webp",
  "calc.mjs",
  "drive.svg",
  "favicon.svg",
  "icon.svg",
  "index.html",
  "style.css",
];
const entries = (dir) =>
  readdirSync(dir, { recursive: true })
    .map((p) => p.replaceAll("\\", "/"))
    .sort();
if (JSON.stringify(entries(source)) !== JSON.stringify(expected))
  throw Error("Unexpected or missing dist entries");
for (const file of expected) {
  const info = lstatSync(join(source, file));
  if (
    file === "backgrounds" ? !info.isDirectory() : !info.isFile() || !info.size
  )
    throw Error("Invalid source: " + file);
}
mkdirSync(output, { recursive: true });
if (lstatSync(output).isSymbolicLink() || entries(output).length)
  throw Error("Choose an empty output directory");
mkdirSync(join(output, "backgrounds"));
for (const file of expected)
  if (file !== "backgrounds")
    copyFileSync(join(source, file), join(output, file));
writeFileSync(join(output, ".nojekyll"), "");
console.log("Validated and staged", output);
