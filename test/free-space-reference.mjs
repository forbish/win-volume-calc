// Historical free-space model for the original VM evidence. Never loaded by the app.
import { MiB, GiB, TiB, ceilDiv, bytesFor, integerBytes } from "../dist/calc.mjs";

export function calculate({
  amount,
  unit,
  target = "total",
  gap = 4096n,
  used = 141565952n,
  reserve = MiB,
  mode = "create",
  current = 0n,
  minimumMiB = 0n,
}) {
  if (!["total", "free"].includes(target)) throw Error("Unknown target.");
  if (mode === "resize" && current <= gap)
    throw Error("Current partition bytes must exceed the volume gap.");
  const goal = bytesFor(amount, unit);
  if (goal <= 0n || gap < 0n || used < 0n || reserve < 0n)
    throw Error("Size must be positive; allowances cannot be negative.");
  const ideal = goal + gap + (target === "free" ? used : 0n);
  const rounded = ceilDiv(ideal, MiB);
  const createMiB = rounded < minimumMiB ? minimumMiB : rounded;
  let inputMiB = createMiB,
    raw = createMiB * MiB;
  if (mode === "release") inputMiB = createMiB + ceilDiv(reserve, MiB);
  else if (mode === "resize") {
    if (current >= ideal) {
      inputMiB = (current - ideal) / MiB;
      raw = current - inputMiB * MiB;
    } else {
      inputMiB = ceilDiv(ideal - current, MiB);
      raw = current + inputMiB * MiB;
    }
  } else if (mode !== "create") throw Error("Unknown operation.");
  const total = raw - gap;
  // Bound the calculator to unsigned 32-bit whole MB inputs and capacities.
  const limit = 4294967295n;
  if (inputMiB > limit || raw > limit * MiB || current > limit * MiB)
    throw Error("Calculator limit exceeded (4,294,967,295 MB).");
  const free = (mode === "resize" && target === "total") || used > total ? null : total - used;
  return {
    goal,
    ideal,
    createMiB,
    inputMiB,
    raw,
    total,
    free,
    operation:
      mode === "resize"
        ? inputMiB === 0n
          ? "No resize needed"
          : current >= ideal
            ? "Shrink volume"
            : "Extend volume"
        : mode === "release"
          ? "Shrink volume to release space"
          : "New Simple Volume",
  };
}

export function calibration(text) {
  const field = (name) => {
    const lines = text
      .split(/\r?\n/)
      .filter(
        (line) =>
          line.trim().split(/[:\s]/)[0].toLowerCase() === name.toLowerCase(),
      );
    if (lines.length !== 1)
      throw Error("Provide exactly one " + name + " reading.");
    const parts = lines[0].split(":");
    if (
      parts.length !== 2 ||
      parts[0].trim().toLowerCase() !== name.toLowerCase()
    )
      throw Error("Invalid " + name + " reading.");
    return integerBytes(parts[1]);
  };
  const raw = field("PartitionBytes"),
    total = field("Size"),
    free = field("SizeRemaining");
  if (raw < total || total < free || !total)
    throw Error("Expected partition size ≥ volume size ≥ free space.");
  return { gap: raw - total, used: total - free, raw, total, free };
}

// Rows are [target MiB, partition MiB, volume bytes, free bytes].
// See docs/allocation.csv for the actual format and Explorer readings.

export const allocationSizes = { ntfs: [4, 64], refs: [4, 64], exfat: [64, 128], fat32: [8, 16] };
const profiles = {
  exfat0: [
    [64n, 65n, 67960832n, 67936256n],
    [128n, 129n, 135004160n, 134975488n],
    [256n, 257n, 269352960n, 269189120n],
    [512n, 513n, 537722880n, 537559040n],
    [700n, 701n, 734855168n, 734691328n],
    [1024n, 1025n, 1074528256n, 1074364416n],
    [8192n, 8196n, 8590983168n, 8590786560n],
    [16384n, 16389n, 17180917760n, 17180688384n],
    [31744n, 31750n, 33287045120n, 33286750208n],
    [102400n, 102406n, 107375230976n, 107374575616n],
    [256000n, 256010n, 268436504576n, 268435718144n],
    [512000n, 512018n, 536871960576n, 536870912000n],
    [1024000n, 1024019n, 1073743921152n, 1073742348288n],
    [1048576n, 1048589n, 1099514773504n, 1099512152064n],
    [2097152n, 2097167n, 2199028498432n, 2199023255552n],
    [4194304n, 4194326n, 4398056996864n, 4398046511104n],
  ],
  exfat128: [
    [64n, 65n, 67895296n, 67239936n],
    [128n, 129n, 135004160n, 134348800n],
    [256n, 257n, 269221888n, 268566528n],
    [512n, 513n, 537657344n, 537001984n],
    [700n, 701n, 734789632n, 734134272n],
    [1024n, 1025n, 1074528256n, 1073872896n],
    [8192n, 8195n, 8590983168n, 8590327808n],
    [16384n, 16387n, 17180917760n, 17180262400n],
    [31744n, 31747n, 33287045120n, 33286389760n],
    [102400n, 102406n, 107375230976n, 107374575616n],
    [256000n, 256010n, 268436504576n, 268435718144n],
    [512000n, 512018n, 536871960576n, 536870912000n],
    [1048576n, 1048612n, 1099513724928n, 1099512020992n],
    [2097152n, 2097221n, 2199026401280n, 2199023648768n],
    [4194304n, 4194440n, 4398052802560n, 4398047952896n],
  ],
  exfat64: [
    [64n, 65n, 68026368n, 67698688n],
    [128n, 129n, 135135232n, 134807552n],
    [256n, 257n, 269352960n, 268959744n],
    [512n, 513n, 537788416n, 537460736n],
    [700n, 701n, 734920704n, 734593024n],
    [1024n, 1025n, 1074593792n, 1074266112n],
    [8192n, 8195n, 8590983168n, 8590655488n],
    [16384n, 16388n, 17180917760n, 17180590080n],
    [31744n, 31748n, 33287045120n, 33286717440n],
    [102400n, 102409n, 107375230976n, 107374706688n],
    [256000n, 256018n, 268436504576n, 268435718144n],
    [512000n, 512035n, 536873009152n, 536871698432n],
    [1048576n, 1048645n, 1099514773504n, 1099512348672n],
    [2097152n, 2097287n, 2199028498432n, 2199023976448n],
    [4194304n, 4194571n, 4398055948288n, 4398047232000n],
  ],
  fat320: [
    [8192n, 8205n, 8590983168n, 8590958592n],
    [16384n, 16397n, 17180917760n, 17180868608n],
    [31744n, 31765n, 33291239424n, 33291190272n],
  ],
  fat3216: [
    [8192n, 8205n, 8595177472n, 8595128320n],
    [16384n, 16397n, 17180917760n, 17180868608n],
    [31744n, 31765n, 33291239424n, 33291190272n],
  ],
  fat328: [
    [8192n, 8205n, 8590983168n, 8590958592n],
    [16384n, 16405n, 17180917760n, 17180893184n],
    [31744n, 31781n, 33291239424n, 33291214848n],
  ],
  ntfs4: [
    [64n, 79n, 82833408n, 68067328n],
    [128n, 143n, 149942272n, 135172096n],
    [256n, 271n, 284160000n, 268632064n],
    [512n, 529n, 554692608n, 537632768n],
    [700n, 717n, 751824896n, 734515200n],
    [1024n, 1042n, 1092612096n, 1074397184n],
    [8192n, 8225n, 8624533504n, 8590393344n],
    [16384n, 16436n, 17234391040n, 17180835840n],
    [31744n, 31817n, 33362538496n, 33286225920n],
    [102400n, 102497n, 107475890176n, 107375022080n],
    [256000n, 256102n, 268542406656n, 268436070400n],
    [512000n, 512114n, 536990445568n, 536871923712n],
    [1024000n, 1024136n, 1073884426240n, 1073742860288n],
    [1048576n, 1048712n, 1099654230016n, 1099511840768n],
    [2097152n, 2097320n, 2199199412224n, 2199023468544n],
    [4194304n, 4194536n, 4398289776640n, 4398046724096n],
  ],
  ntfs64: [
    [64n, 79n, 82771968n, 67698688n],
    [128n, 143n, 149880832n, 134807552n],
    [256n, 272n, 285147136n, 269287424n],
    [512n, 529n, 554631168n, 537264128n],
    [700n, 717n, 751763456n, 734134272n],
    [1024n, 1042n, 1092550656n, 1074069504n],
    [8192n, 8225n, 8624472064n, 8590262272n],
    [16384n, 16436n, 17234329600n, 17180983296n],
    [31744n, 31817n, 33362477056n, 33286848512n],
    [102400n, 102494n, 107472683008n, 107374575616n],
    [256000n, 256095n, 268535005184n, 268436045824n],
    [512000n, 512099n, 536974655488n, 536871174144n],
    [1024000n, 1024107n, 1073853956096n, 1073742807040n],
    [1048576n, 1048683n, 1099623759872n, 1099512545280n],
    [2097152n, 2097261n, 2199137484800n, 2199024173056n],
    [4194304n, 4194417n, 4398164934656n, 4398047428608n],
  ],
  refs4: [
    [700n, 1792n, 1879048192n, 787210240n],
    [1024n, 2112n, 2214592512n, 1122758656n],
    [8192n, 9536n, 9999220736n, 8638951424n],
    [16384n, 17792n, 18656264192n, 17228918784n],
    [31744n, 33216n, 34829500416n, 33335013376n],
    [32768n, 34240n, 35903242240n, 34408755200n],
    [65536n, 67200n, 70464307200n, 68755075072n],
    [102400n, 104416n, 109454557184n, 107388104704n],
    [256000n, 259418n, 271992225792n, 268470165504n],
    [512000n, 517820n, 542910709760n, 536895565824n],
    [1024000n, 1035079n, 1085351657472n, 1073811517440n],
    [1048576n, 1059840n, 1111322787840n, 1099544539136n],
    [2097152n, 2118160n, 2221034962944n, 2199046451200n],
    [4194304n, 4234377n, 4440056659968n, 4398296854528n],
  ],
  refs64: [
    [700n, 1792n, 1879048192n, 782106624n],
    [1024n, 2112n, 2214592512n, 1117650944n],
    [8192n, 9536n, 9999220736n, 8633843712n],
    [16384n, 17728n, 18589155328n, 17223909376n],
    [31744n, 33088n, 34695282688n, 33329905664n],
    [32768n, 34112n, 35769024512n, 34403647488n],
    [65536n, 66880n, 70128762880n, 68751327232n],
    [102400n, 103936n, 108984795136n, 107451973632n],
    [256000n, 258304n, 270851375104n, 268469731328n],
    [512000n, 515520n, 540561899520n, 536900075520n],
    [1024000n, 1030528n, 1080586928128n, 1073825513472n],
    [1048576n, 1055232n, 1106490949632n, 1099625922560n],
    [2097152n, 2108736n, 2211169959936n, 2199080796160n],
    [4194304n, 4216000n, 4420796416000n, 4398191017984n],
  ],
};

export function creationAllowance(goal, fileSystem = "ntfs", allocationKiB = 0) {
  if (!Object.hasOwn(allocationSizes, fileSystem)) throw Error("Choose a supported filesystem.");
  if (allocationKiB !== 0 && !allocationSizes[fileSystem].includes(allocationKiB))
    throw Error("Unsupported allocation unit size.");
  if (fileSystem === "fat32" && (goal < 8n * GiB || goal > 31n * GiB))
    throw Error("FAT32 estimates cover targets from 8 to 31 GB.");
  if (goal > 4n * TiB) throw Error("Measured estimates are available up to 4 TB.");
  const key = allocationKiB || (["ntfs", "refs"].includes(fileSystem) ? 4 : 0);
  const rows = profiles[fileSystem + key];
  if (goal < rows[0][0] * MiB || goal > rows.at(-1)[0] * MiB)
    throw Error("Tested range for this allocation size is " + preview(rows[0][0] * MiB) +
      " to " + preview(rows.at(-1)[0] * MiB) + ".");
  const i = rows.findIndex(([target]) => goal <= target * MiB);
  const [target, input, total, free] = rows[i];
  if (target * MiB === goal)
    return { gap: input * MiB - total, used: total - free, minimumMiB: input, verifiedSize: true };

  const [last, , priorTotal, priorFree] = rows[i - 1];
  const priorUsed = priorTotal - priorFree;
  const growth = total - free - priorUsed;
  const used = priorUsed + (growth * (goal - last * MiB)) / ((target - last) * MiB);
  // ReFS reports volume size in complete 64 MiB steps on the tested layouts.
  if (fileSystem === "refs")
    return { gap: 0n, used, minimumMiB: ceilDiv(goal + used, 64n * MiB) * 64n, verifiedSize: false };
  const gap = input * MiB - total;
  return { gap, used, verifiedSize: false };
}

export function resizeFromWizard({ goal, currentMiB = null, availableMiB = 0n, freeBytes, fileSystem = "ntfs" }) {
  const limit = 4294967295n;
  if (goal <= 0n || (currentMiB !== null && (currentMiB <= 0n || currentMiB > limit)))
    throw Error("Enter a positive target and current size within the calculator limit.");
  if (availableMiB < 0n || (currentMiB !== null && availableMiB > currentMiB))
    throw Error("Available shrink space must be between zero and the current size.");
  if (freeBytes < 0n || (currentMiB !== null && freeBytes >= (currentMiB + 1n) * MiB))
    throw Error("Free bytes exceed the current size. Check that the readings are from the same drive.");
  if (fileSystem === "fat32") throw Error("FAT32 resize has not been validated.");
  const delta = goal - freeBytes;
  const shrink = delta < 0n;
  if (shrink && fileSystem === "refs") throw Error("ReFS shrink is unavailable.");
  if (shrink && currentMiB === null) throw Error("Enter the current partition size before shrinking.");
  let inputMiB = shrink ? -delta / MiB : ceilDiv(delta, MiB);
  let freeChange = (shrink ? -inputMiB : inputMiB) * MiB;
  if (fileSystem === "exfat" && delta !== 0n) {
    // Largest observed free-space loss per operation on the tested exFAT layouts.
    const overhead = MiB / 2n;
    inputMiB = shrink
      ? (-delta > overhead ? (-delta - overhead) / MiB : 0n)
      : ceilDiv(delta + overhead, MiB);
    freeChange = inputMiB === 0n ? 0n : (shrink ? -inputMiB : inputMiB) * MiB - overhead;
  }
  if (fileSystem === "refs" && delta > 0n) {
    // Windows 11 build 22621. Round down the observed gains to whole MiB.
    // A 64 MiB extension yielded 32 MiB free; tested larger 64 MiB
    // multiples yielded their size minus approximately 64 MiB.
    // A 12 GiB free-space target fell short with a single 64 MiB reserve.
    const reserveMiB = delta > 4032n * MiB ? 128n : 64n;
    inputMiB = delta <= 32n * MiB ? 64n : ceilDiv(delta, 64n * MiB) * 64n + reserveMiB;
    freeChange = (inputMiB === 64n ? 32n : inputMiB - reserveMiB) * MiB;
  }
  const finalMiB = currentMiB === null ? null : currentMiB + (shrink ? -inputMiB : inputMiB);
  if (inputMiB > limit || (finalMiB !== null && (finalMiB > limit || finalMiB <= 0n)))
    throw Error("Estimated partition size is outside the calculator limit.");
  const free = freeBytes + freeChange;
  return {
    goal, inputMiB, finalMiB, free,
    exceedsShrinkLimit: shrink && inputMiB > availableMiB,
    operation: inputMiB === 0n ? "No resize needed" : shrink ? "Shrink volume" : "Extend volume",
  };
}
