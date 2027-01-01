import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("Renovate captures both preset URLs and integrity in one replacement", () => {
  const config = JSON.parse(readFileSync(".github/renovate.json5", "utf8"));
  const html = readFileSync("dist/index.html", "utf8");
  const manager = config.customManagers.find(m => m.depNameTemplate === "forbish/GlassKitPreset");
  const matches = [...html.matchAll(new RegExp(manager.matchStrings[0], "g"))];
  assert.equal(matches.length, 1);
  const { currentValue, currentDigest } = matches[0].groups;
  assert.equal(matches[0][0].split("GlassKitPreset@" + currentValue + "/").length, 3);
  assert.equal(matches[0][0].split(currentDigest).length, 2);
});
