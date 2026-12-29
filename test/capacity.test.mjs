import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createVolume, resizeCapacity, supportsOperation, previewFree, preview, MiB, GiB, TiB, PiB, defaultUnit, formatUnits } from "../dist/calc.mjs";

test("ReFS inputs and both Explorer numbers match actual capacities", () => {
  const csv = readFileSync(new URL("../docs/refs-capacity.csv", import.meta.url), "utf8");
  for (const line of csv.trim().split(/\r?\n/).slice(1)) {
    const [kib, input, total, free, label] = line.split(",");
    const r = createVolume(input, "MB", "refs", Number(kib));
    assert.equal(r.inputMiB, BigInt(input));
    assert.equal(r.total, BigInt(total));
    assert.equal(r.total, r.goal);
    assert.equal(r.free, BigInt(free));
    assert.equal(preview(r.free) + " free of " + preview(r.total), label);
  }
  assert.throws(() => createVolume(1, "GB", "refs"), /1.75 GB/);
  assert.equal(createVolume(16385, "MB", "refs").inputMiB, 16448n);
});

test("capacity excludes the partition gap and includes filesystem usage", () => {
  for (const fs of ["ntfs","refs","exfat","fat32"]) {
    const r = createVolume(16, "GB", fs);
    assert.ok(r.total >= r.goal && r.total < r.goal + MiB);
    assert.ok(r.free < r.total);
  }
  const current = {capacity: 16n * GiB, fileSystem: "refs"};
  assert.equal(resizeCapacity({...current, goal: 17n * GiB}).inputMiB, 1024n);
  assert.equal(resizeCapacity({...current, goal: 16n * GiB}).inputMiB, 0n);
});

test("NTFS allocation boundaries and cluster limits", () => {
  assert.equal(createVolume(16, "GB", "ntfs", 2048).inputMiB, 16386n);
  assert.equal(createVolume(16385, "MB", "ntfs", 2048).inputMiB, 16388n);
  assert.equal(createVolume(1, "TB", "ntfs", 0.5).total, 1024n * GiB + MiB - 512n);
  assert.throws(() => createVolume(2, "TB", "ntfs", 0.5), /larger allocation/);
});

test("operation availability and resize validation agree", () => {
  for (const [fs, shrink, expand] of [
    ["ntfs", true, true], ["refs", false, true], ["exfat", true, true], ["fat32", false, false],
  ]) {
    assert.ok(supportsOperation(fs, "create"));
    assert.equal(supportsOperation(fs, "shrink"), shrink);
    assert.equal(supportsOperation(fs, "expand"), expand);
    const args = {fileSystem: fs, goal: 100n * GiB};
    const reduce = () => resizeCapacity({...args, currentMiB: 102402n, availableMiB: 2n});
    const grow = () => resizeCapacity({...args, capacity: args.goal - MiB});
    if (shrink) {
      const r = reduce();
      assert.equal(r.inputMiB, fs === "ntfs" ? 1n : 2n);
      assert.equal(previewFree(r, fs), (2n - r.inputMiB) * MiB);
    } else assert.throws(reduce, /support/);
    if (expand) assert.equal(grow().inputMiB, fs === "refs" ? 64n : 1n);
    else assert.throws(grow, /support/);
  }
});

test("invalid shrink readings identify the field to correct", () => {
  const args = {goal: GiB, fileSystem: "ntfs", currentMiB: 2048n, availableMiB: 2049n};
  assert.throws(() => resizeCapacity(args), {field: "available"});
  assert.throws(() => resizeCapacity({...args, currentMiB: 0n}), {field: "current"});
  assert.throws(() => resizeCapacity({...args, availableMiB: 1n}), {field: "amount"});
});

test("NTFS adjusts the suggested allocation before exhausting its cluster count", () => {
  assert.equal(defaultUnit("ntfs", 8n * TiB), 4);
  assert.equal(defaultUnit("ntfs", 16n * TiB), 8);
  for (const kib of formatUnits.ntfs) {
    const cluster = BigInt(kib * 1024);
    const limit = (2n ** 32n - 1n) * cluster;
    assert.equal(createVolume(limit, "B", "ntfs", kib).total, limit);
    assert.throws(() => createVolume(limit + 1n, "B", "ntfs", kib));
  }
});

test("large capacities retain whole-MB precision and enforce format limits", () => {
  for (const fs of ["ntfs", "refs", "exfat"]) {
    for (const goal of [4n * TiB + 1n, 8n * TiB, 24n * TiB, PiB, 5n * PiB]) {
      const r = createVolume(goal, "B", fs);
      assert.ok(r.total >= goal && r.total <= r.inputMiB * MiB);
      assert.ok(r.free > 0n && r.free < r.total);
      assert.equal(r.measured, goal === 8n * TiB);
    }
  }
  for (const kib of [4, 64]) {
    const lastMiB = 33378601024n; // Last whole 64 MiB step below 35 decimal PB.
    assert.equal(createVolume(lastMiB, "MB", "refs", kib).inputMiB, lastMiB);
    assert.throws(() => createVolume(lastMiB + 1n, "MB", "refs", kib));
  }
  const last = (2n ** 32n - 11n) * 32n;
  assert.equal(createVolume(last, "MB", "exfat").total, last * MiB);
  assert.throws(() => createVolume(last + 1n, "MB", "exfat"));
  assert.throws(() => createVolume(16, "TB", "exfat", 4), /clusters/);
  const fat = createVolume(32756, "MB", "fat32");
  assert.equal(fat.inputMiB, 32768n);
  assert.equal(fat.total, 32756n * MiB);
  assert.throws(() => createVolume(32757, "MB", "fat32"));
});

test("expansion rounds to each filesystem step above the old 32-bit MB guard", () => {
  const args = {capacity: 5n * PiB, goal: 5n * PiB + 1n};
  for (const fileSystem of ["ntfs", "exfat", "refs"]) {
    const r = resizeCapacity({...args, fileSystem});
    assert.equal(r.inputMiB, fileSystem === "refs" ? 64n : 1n);
    assert.ok(previewFree(r, fileSystem) <= r.total);
  }
});

test("large Windows formats reproduce the partition, capacity, fresh space and Explorer label", () => {
  const csv = readFileSync(new URL("../docs/large-capacity.csv", import.meta.url), "utf8");
  for (const line of csv.trim().split(/\r?\n/).slice(1)) {
    const [fs, kib, target, input, total, free, , label] = line.split(",");
    const result = createVolume(target, "TB", fs, Number(kib));
    assert.equal(result.inputMiB, BigInt(input), line);
    assert.equal(result.total, BigInt(total), line);
    assert.equal(result.free, BigInt(free), line);
    assert.equal(result.measured, true, line);
    assert.equal(preview(result.total), label, line);
    assert.equal(preview(result.goal), label, line);
  }
  assert.equal(createVolume(8, "TB", "ntfs", 8).measured, false);
  assert.equal(createVolume(8n * TiB + 1n, "B", "refs").measured, false);
});
