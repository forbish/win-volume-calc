import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

if (import.meta.main) {
  await checkPreset(readFileSync("dist/index.html", "utf8"), version =>
    JSON.parse(execFileSync(process.execPath, [process.argv[2], "release", version], { encoding: "utf8" })));
}

export async function checkPreset(html, releaseLink) {
  const version = html.match(/GlassKitPreset@v([1-9]\d*\.\d+\.\d+)\//)?.[1];
  assert.ok(version, "Expected a stable GlassKitPreset stylesheet");
  const { href, integrity } = await releaseLink(version);
  assert.equal(html.match(/content-security-policy/gi)?.length, 1);
  const policy = html.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)?.[1];  assert.deepEqual(policy?.split(";").map(s => s.trim()).filter(s => s.startsWith("style-src")),    ["style-src 'self'", `style-src-elem 'self' ${href}`]);  assert.equal(html.split(href).length, 3);  const link = html.match(/<link\s+rel="stylesheet"\s+href="(https:[^"]+)"\s+integrity="([^"]+)"\s+crossorigin="anonymous"\s+referrerpolicy="no-referrer">/);  assert.deepEqual(link?.slice(1), [href, integrity]);
}
