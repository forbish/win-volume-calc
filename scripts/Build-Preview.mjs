import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

const read = file => readFileSync("dist/" + file, "utf8").replaceAll("\r\n", "\n");
const hash = text => "'sha256-" + createHash("sha256").update(text).digest("base64") + "'";
const asset = path => {
  const mime = path.endsWith(".svg") ? "svg+xml" : "webp";
  return "data:image/" + mime + ";base64," + readFileSync("dist/" + path).toString("base64");
};
const css = read("style.css").replace(/\.\/(backgrounds\/\w+\.webp)/g, (_, path) => asset(path));
const script = read("calc.mjs") + "\n" + read("app.mjs").replace(/^import\s*\{[^}]+\}\s*from "[^"]+";/, "");
const html = read("index.html")
  .replace(/<link rel="stylesheet" href="https:[^>]+>/, "")
  .replace(/ style-src-elem [^;"]+;?/, "")
  .replace(/\.\/(\w+\.svg)(?:\?v=\w+)?/g, (_, path) => asset(path))
  .replace(/<link rel="stylesheet"[^>]+>/, () => "<style>" + css + "</style>")
  .replace(/<script type="module"[^>]+><\/script>/, () => '<script type="module">' + script + '</script>')
  .replace("script-src 'self'", "script-src " + hash(script))
  .replace("style-src 'self'", "style-src " + hash(css))
  .replace("img-src 'self'", "img-src data:");
mkdirSync("build/preview", { recursive: true });
writeFileSync("build/preview/preview.html", html);
