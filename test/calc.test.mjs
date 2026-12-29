import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calculate,
  calibration,
  creationAllowance,
  resizeFromWizard,
} from "./free-space-reference.mjs";
import {
  bytesFor,
  preview,
  MiB,
  GiB,
  TiB,
} from "../dist/calc.mjs";
test("binary sizes", () => {
  assert.equal(bytesFor("1", "TB"), TiB);
  assert.equal(bytesFor("1000", "GB"), 1000n * GiB);
  assert.equal(bytesFor("0.5", "TB"), TiB / 2n);
});
test("one-TiB total target", () => {
  const r = calculate({ amount: "1", unit: "TB" });
  assert.equal(r.inputMiB, 1048577n);
  assert.equal(preview(r.total), "1.00 TB");
});
test("one-TiB free target with example", () => {
  const r = calculate({ amount: "1", unit: "TB", target: "free" });
  assert.equal(r.inputMiB, 1048712n);
  assert.ok(r.free >= TiB);
  assert.equal(preview(r.free), "1.00 TB");
});
test("observed free/total readings", () => {
  assert.equal(preview(1073884426240n), "0.97 TB");
  assert.equal(preview(1073742860288n), "0.97 TB");
  assert.equal(preview(1073601306624n), "999 GB");
});
test("custom calibration", () => {
  let c = calibration(
    "PartitionBytes : 1073884430336\nSize : 1073884426240\nSizeRemaining : 1073742860288",
  );
  assert.equal(c.gap, 4096n);
  assert.equal(c.used, 141565952n);
});
test("shrink with reserve and create independently", () => {
  const r = calculate({ amount: "250", unit: "GB", mode: "release" });
  assert.equal(r.inputMiB, r.createMiB + 1n);
});
test("existing resize retains minimum goal", () => {
  for (const current of [500n * GiB + 512n, 100n * GiB]) {
    const r = calculate({ amount: "250", unit: "GB", mode: "resize", current });
    assert.ok(r.total >= 250n * GiB);
    assert.ok(r.total < 250n * GiB + MiB);
  }
});
test("invalid input rejected", () => {
  for (const s of ["-1", "NaN", "1e3", ""])
    assert.throws(() => bytesFor(s, "TB"));
  assert.throws(() => calibration("Size : 1"));
  assert.throws(() => calculate({ amount: "0", unit: "TB" }));
});
test("precision ceiling", () =>
  assert.equal(bytesFor("0.000000001", "GB"), 2n));

test("Windows 26300 truncated shell boundaries", () => {
  for (const [bytes, label] of [
    [1000n * GiB - 1n, "999 GB"],
    [1000n * GiB, "0.97 TB"],
    [1073742868480n, "0.97 TB"],
    [TiB - 1n, "0.99 TB"],
    [TiB, "1.00 TB"],
  ])
    assert.equal(preview(bytes), label);
});
test("100 GiB pilot independently measured raw length", () => {
  const sample = calibration(
    "PartitionBytes : 107374182400\r\nSize : 107374178304\r\nSizeRemaining : 107273678848",
  );
  assert.equal(sample.gap, 4096n);
  assert.equal(sample.used, 100499456n);
  assert.equal(
    calculate({ amount: "100", unit: "GB", ...sample }).inputMiB,
    102401n,
  );
  assert.equal(
    calculate({ amount: "100", unit: "GB", ...sample, target: "free" })
      .inputMiB,
    102496n,
  );
});
test("reject ambiguous and malformed readings", () => {
  const valid = "PartitionBytes:100\nSize:90\nSizeRemaining:80";
  for (const text of [
    valid + "\nsize:10",
    valid + "\nSize : bad",
    valid.replace("90", "101"),
    valid.replace("90", "79"),
    valid.replace("90", "\n90"),
  ])
    assert.throws(() => calibration(text));
});
test("resize is total-only and preserves non-MiB offsets", () => {
  const base = { amount: "1", unit: "TB", mode: "resize" };
  for (const delta of [-MiB - 1n, -1n, 0n, 1n, MiB - 1n, MiB, MiB + 1n]) {
    const current = TiB + 4096n + delta;
    const r = calculate({ ...base, current });
    assert.equal(r.free, null);
    assert.equal(r.raw % MiB, current % MiB);
    assert.ok(r.total >= TiB && r.total < TiB + MiB);
    assert.equal(r.inputMiB === 0n, delta >= 0n && delta < MiB);
  }
  const r = calculate({ ...base, current: TiB, target: "free", used: 100n * MiB });
  assert.equal(r.inputMiB, 101n);
  assert.ok(r.free >= TiB);
});
test("bounds and invalid choices", () => {
  const base = { amount: "1", unit: "TB" };
  for (const change of [
    { amount: "4096" },
    { mode: "release", reserve: 2n ** 60n },
    { target: "typo" },
    { unit: "constructor" },
    { gap: -1n },
    { mode: "resize", current: 1n },
  ])
    assert.throws(() => calculate({ ...base, ...change }));
  assert.equal(calculate({ ...base, used: 2n * TiB }).free, null);
});
test("smallest whole MB reaches each target with measured allowances", () => {
  for (const [amount, unit] of [
    ["100", "GB"],
    ["250", "GB"],
    ["500", "GB"],
    ["1000", "GB"],
    ["1", "TB"],
    ["2", "TB"],
    ["4", "TB"],
    ["0.123456789", "TB"],
  ]) {
    for (const target of ["total", "free"]) {
      const r = calculate({ amount, unit, target });
      const bytes = r[target];
      assert.ok(bytes >= r.goal && bytes - MiB < r.goal);
    }
  }
});

test("verified filesystem sizes reach the target and preserve their tested MB inputs", () => {
  const targets = [100, 250, 500, 1000, 1024, 2048, 4096];
  for (const [fileSystem, expected] of [
    ["refs", [104416, 259418, 517820, 1035079, 1059840, 2118160, 4234377]],
    ["exfat", [102406, 256010, 512018, 1024019, 1048589, 2097167, 4194326]],
  ]) {
    targets.forEach((size, index) => {

      const goal = BigInt(size) * GiB;
      const allowance = creationAllowance(goal, fileSystem);
      const options = {amount: size, unit: "GB", target: "free", ...allowance};
      const created = calculate(options);
      assert.equal(created.inputMiB, BigInt(expected[index]));
      assert.ok(created.free >= goal);
      assert.equal(calculate({...options, mode: "release"}).inputMiB, created.inputMiB + 1n);
    });
    assert.throws(() => creationAllowance(4097n * GiB, fileSystem), /4 TB/);
  }
});

test("wizard resize rounds in whole MB and respects available shrink space", () => {
  const reading = {currentMiB: 302508n, availableMiB: 57397n, freeBytes: 70000n * MiB + 1n};
  const atLimit = resizeFromWizard({...reading, goal: 12603n * MiB});
  assert.equal(atLimit.inputMiB, 57397n);
  assert.equal(atLimit.finalMiB, 245111n);
  assert.equal(atLimit.exceedsShrinkLimit, false);
  assert.equal(resizeFromWizard({...reading, goal: 12602n * MiB}).exceedsShrinkLimit, true);
  assert.equal(resizeFromWizard({...reading, goal: reading.freeBytes + 1n}).inputMiB, 1n);
  assert.equal(resizeFromWizard({...reading, goal: reading.freeBytes - 1n}).inputMiB, 0n);
  assert.throws(() => resizeFromWizard({...reading, goal: MiB, availableMiB: 302509n}), /Available shrink/);
});

test("ReFS extension uses measured free-space gains and rounds to 64 MB steps", () => {
  const freeBytes = 100n * GiB;
  for (const [needed, extension, estimated] of [[1n,64n,32n],[32n,64n,32n],[33n,128n,64n],[64n,128n,64n],[65n,192n,128n],[960n,1024n,960n],[5000n,5184n,5056n],[8192n,8320n,8192n],[12288n,12416n,12288n]]) {
    const result = resizeFromWizard({goal: freeBytes + needed * MiB, currentMiB: 104416n, availableMiB: 0n, freeBytes, fileSystem: "refs"});
    assert.equal(result.inputMiB, extension);
    assert.equal(result.free, freeBytes + estimated * MiB);
  }
});

test("exFAT resize budgets measured overhead in both directions", () => {
  const freeBytes = 100n * GiB;
  const options = {currentMiB: 102406n, availableMiB: 64n, freeBytes, fileSystem: "exfat"};
  const extend = resizeFromWizard({...options, goal: freeBytes + MiB});
  assert.equal(extend.inputMiB, 2n);
  assert.equal(extend.free, freeBytes + 3n * MiB / 2n);
  const shrink = resizeFromWizard({...options, goal: freeBytes - 16n * MiB});
  assert.equal(shrink.inputMiB, 15n);
  assert.ok(shrink.free >= freeBytes - 16n * MiB);
  assert.equal(resizeFromWizard({...options, goal: freeBytes - MiB}).inputMiB, 0n);
  assert.equal(resizeFromWizard({...options, goal: freeBytes}).free, freeBytes);
});

test("FAT32 creation uses its verified whole-MB sizes", () => {
  for (const [amount, expected] of [[8,8205n],[16,16397n],[31,31765n]]) {
    const goal = BigInt(amount) * GiB;
    const result = calculate({amount, unit:"GB", target:"free", ...creationAllowance(goal,"fat32")});
    assert.equal(result.inputMiB, expected);
    assert.ok(result.free >= goal);
  }
  assert.throws(() => creationAllowance(32n * GiB, "fat32"), /8 to 31 GB/);
  assert.throws(() => resizeFromWizard({goal: 8n * GiB, currentMiB: 8205n, availableMiB: 0n, freeBytes: 8n * GiB, fileSystem: "fat32"}), /not been validated/);
});

test("ReFS targets use measured cluster-specific layouts", () => {
  for (const [amount, unit, kib, input, total] of [
    [16, "GB", 4, 17792n, "17.3 GB"],
    [16, "GB", 64, 17728n, "17.3 GB"],
    [1, "TB", 0, 1059840n, "1.01 TB"],
    [1, "TB", 64, 1055232n, "1.00 TB"],
  ]) {
    const goal = bytesFor(amount, unit);
    const allowance = creationAllowance(goal, "refs", kib);
    assert.equal(allowance.verifiedSize, true);
    const result = calculate({amount, unit, target: "free", ...allowance});
    assert.equal(result.inputMiB, input);
    assert.ok(result.free >= goal);
    assert.equal(preview(result.total), total);
    assert.equal(preview(result.free), preview(goal));
  }
  assert.throws(() => creationAllowance(TiB, "refs", 8), /allocation unit/i);
  assert.throws(() => resizeFromWizard({fileSystem: "refs", goal: GiB, freeBytes: 2n * GiB}), /ReFS shrink/);
});
