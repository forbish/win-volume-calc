import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const html = readFileSync("dist/index.html", "utf8");
const version = html.match(/GlassKitPreset@v(\d+\.\d+\.\d+)\//)?.[1];
assert.ok(version, "Expected a versioned GlassKitPreset stylesheet");
const { href, integrity } = JSON.parse(
  execFileSync(process.execPath, [process.argv[2], "release", version], { encoding: "utf8" }),
);
const policy = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)?.[1];
assert.deepEqual(policy?.split(";").map(s => s.trim()).filter(s => s.startsWith("style-src")),
  ["style-src 'self'", `style-src-elem 'self' ${href}`]);
assert.equal(html.split(href).length, 3);
const link = html.match(/<link\s+rel="stylesheet"\s+href="(https:[^"]+)"\s+integrity="([^"]+)"\s+crossorigin="anonymous"\s+referrerpolicy="no-referrer">/);
assert.deepEqual(link?.slice(1), [href, integrity]);
