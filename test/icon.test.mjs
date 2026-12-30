import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";

test("the standalone site uses the project icon", () => {
  const read = path => readFileSync(new URL(path, import.meta.url), "utf8").replaceAll("\r\n", "\n");
  assert.equal(read("../dist/icon.svg"), read("../assets/icon.svg"));
});

test("README opens with the centred 320px social preview", () => {
  const jpeg = readFileSync(new URL("../assets/social-preview.jpg", import.meta.url));
  assert.equal(jpeg.readUInt16BE(0), 0xffd8);
  const frame = jpeg.indexOf(Buffer.from([0xff, 0xc0]));
  assert.ok(frame > 0, "expected a baseline JPEG");
  assert.deepEqual([jpeg.readUInt16BE(frame + 7), jpeg.readUInt16BE(frame + 5)], [1280, 640]);
  assert.ok(jpeg.length < 1_000_000);
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  assert.match(readme, /^<p align="center">\s*<img src="assets\/social-preview\.jpg" height="320" alt="">\s*<\/p>\s*# Windows Volume Calculator/);
});
