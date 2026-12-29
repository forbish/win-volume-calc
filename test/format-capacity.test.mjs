import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createVolume, defaultUnit, MiB, preview } from "../dist/calc.mjs";

const csv = readFileSync(new URL("../docs/format-capacity.csv", import.meta.url), "utf8");

test("Windows format results match inputs, byte readings and This PC capacity", () => {
  const keys = new Set();
  let oneTB = 0;
  for (const row of csv.trim().split(/\r?\n/).slice(1)) {
    const [fs, target, kib, input, capacity, free, label] = row.split(",");
    const key = [fs, target, kib].join("/");
    assert.ok(!keys.has(key), key);
    keys.add(key);
    const calculate = () => createVolume(target, "MB", fs, Number(kib));
    if (!capacity) {
      assert.throws(calculate, /clusters|too small|FAT32 targets/, key);
      continue;
    }
    const r = calculate();
    assert.equal(r.inputMiB, BigInt(input), key);
    assert.equal(r.total, BigInt(capacity), key);
    assert.equal(r.free, BigInt(free), key);
    assert.ok(r.total >= r.goal, key);
    assert.equal(preview(r.total), label, key);
    if (target === "1048576") {
      assert.equal(label, "1.00 TB", key);
      oneTB++;
    }
  }
  assert.equal(keys.size, 568);
  assert.equal(oneTB, 30);
});

test("small FAT32 formats and exFAT table boundaries", () => {
  for (const [size, kib] of [[64, 0.5], [128, 1], [256, 2], [512, 4]]) {
    assert.equal(defaultUnit("fat32", BigInt(size) * MiB), kib);
    assert.equal(createVolume(size, "MB", "fat32").total, BigInt(size) * MiB);
  }
  assert.equal(createVolume(1000, "GB", "exfat", 0.5).inputMiB, 1032065n);
});
