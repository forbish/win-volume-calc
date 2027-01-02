import { checkPreset } from "../scripts/Check-Preset.mjs";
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

test("Footer links to the calculator and displays its package version", () => {
  const { version } = JSON.parse(readFileSync("package.json", "utf8"));
  const footer = readFileSync("dist/index.html", "utf8").match(/<footer[^]*?<\/footer>/)[0];
  assert.match(footer, /href="https:\/\/github.com\/forbish\/win-volume-calc"/);
  assert.ok(footer.includes("forbish/win-volume-calc - v" + version + "</span>"));
});

test("Standalone release verification rejects partial updates and conflicting policy", async () => {
  const html = readFileSync("dist/index.html", "utf8").replaceAll(/GlassKitPreset@v[\d.]+/g, "GlassKitPreset@v2.0.0");
  const href = html.match(/href="(https:\/\/cdn[^"]+)"/)[1];
  const integrity = html.match(/integrity="([^"]+)"/)[1];
  const release = version => {
    assert.equal(version, "2.0.0");
    return { href, integrity };
  };
  await checkPreset(html, release);
  await assert.rejects(checkPreset(html.replace(integrity, "stale"), release));
  await assert.rejects(checkPreset(html.replace("style-src-elem", "style-src-elem *"), release));
  await assert.rejects(checkPreset(html.replace("</head>", '<meta http-equiv="Content-Security-Policy" content="style-src none"></head>'), release));
});
