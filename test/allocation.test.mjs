import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { allocationSizes, calculate, creationAllowance } from "./free-space-reference.mjs";
import { preview, MiB } from "../dist/calc.mjs";

const rows = readFileSync(new URL("../docs/allocation.csv", import.meta.url), "utf8")
  .trim().split(/\r?\n/).slice(1).map(line => line.split(","));

test("each selected Windows format meets the free-byte target and matches Explorer", () => {
  for (const [fs, style, cluster, , input, total, free, explorer, target] of rows) {
    if (!target) continue;
    const goal = BigInt(target) * MiB;
    const label = [fs, style, cluster, input].join(" ");
    assert.ok(BigInt(free) >= goal, label);
    const sizes = allocationSizes[fs.toLowerCase()];
    const kib = Number(cluster) / 1024;
    const allowance = creationAllowance(goal, fs.toLowerCase(), sizes.includes(kib) ? kib : 0);
    const result = calculate({amount: target, unit: "MB", target: "free", ...allowance});
    assert.equal(allowance.verifiedSize, true, label);
    assert.equal(result.inputMiB, BigInt(input), label);
    if (style === "GPT") {
      assert.equal(result.free, BigInt(free), label);
      assert.equal(result.total, BigInt(total), label);
    }
    assert.equal(preview(result.free) + " free of " + preview(result.total), explorer, label);
  }
});

test("custom targets use estimates and stay within measured ranges", () => {
  for (const [fs, sizes] of Object.entries(allocationSizes)) {
    for (const kib of [0, ...sizes]) {
      const goal = 12500n * MiB;
      const allowance = creationAllowance(goal, fs, kib);
      assert.equal(allowance.verifiedSize, false);
      const result = calculate({amount: 12500, unit: "MB", target: "free", ...allowance});
      assert.ok(result.free >= goal);
      if (fs === "refs") assert.equal(result.inputMiB % 64n, 0n);
    }
  }
});

test("every applicable preset has a measured format for each allocation option", () => {
  for (const [fs, sizes] of Object.entries(allocationSizes)) {
    const targets = fs === "fat32" ? [8192, 16384, 31744] :
      [700, 1024, 8192, 16384, 31744, 102400, 256000, 512000, 1048576, 2097152, 4194304];
    for (const kib of [0, ...sizes]) {
      for (const target of targets) {
        const a = creationAllowance(BigInt(target) * MiB, fs, kib);
        assert.equal(a.verifiedSize, true, [fs, kib, target].join(" "));
        assert.ok(rows.some(([name, style, bytes, , input, , , , goal]) =>
          name.toLowerCase() === fs && style === "GPT" && Number(goal) === target &&
          (!kib || Number(bytes) === kib * 1024) && BigInt(input) === a.minimumMiB));
      }
    }
  }
});

test("paired MBR and GPT formats agree on capacity and Explorer text", () => {
  const pairs = rows.filter(r => r[1] === "MBR");
  assert.equal(pairs.length, 54);
  for (const m of pairs) {
    const g = rows.find(r => r[1] === "GPT" && r[0] === m[0] && r[2] === m[2] && r[4] === m[4]);
    assert.ok(g);
    assert.equal(m[5], g[5]);
    assert.equal(m[7], g[7]);
    assert.ok(Math.abs(Number(m[6]) - Number(g[6])) <= 192 * 1024);
  }
});
