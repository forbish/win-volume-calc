export const MiB = 1048576n;
export const GiB = MiB * 1024n;
export const TiB = GiB * 1024n;
export const PiB = TiB * 1024n;
export const testedCeiling = 4n * TiB;
const ntfsClusters = 2n ** 32n - 1n;
const exfatClusters = 2n ** 32n - 11n;
export const ceilDiv = (a, b) => (a + b - 1n) / b;

// Decimal text is converted using integer arithmetic, rounding upwards to a byte.
export function bytesFor(value, unit) {
  if (unit === "B") return integerBytes(value);
  const s = String(value).trim();
  if (!/^(?:\d{1,15})(?:\.\d{1,9})?$/.test(s))
    throw Error("Enter a non-negative number (up to nine decimal places).");
  const scale = { MB: MiB, GB: GiB, TB: TiB, PB: PiB }[unit];
  if (typeof scale !== "bigint") throw Error("Unknown unit.");
  const [whole, fraction = ""] = s.split(".");
  const denominator = 10n ** BigInt(fraction.length);
  return ceilDiv(BigInt(whole + fraction) * scale, denominator);
}
export function integerBytes(value) {
  if (!/^\d{1,20}$/.test(String(value).trim()))
    throw Error("Enter exact bytes as a whole number.");
  return BigInt(String(value).trim());
}
// An illustrative three-significant-digit truncation model, not a promise
// of the exact shell formatting algorithm on every Windows release.
export function preview(bytes) {
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  let i = 0,
    scale = 1n;
  while (i < units.length - 1 && bytes >= 1000n * scale) {
    scale *= 1024n;
    i++;
  }
  if (!i) return bytes + " B";
  const whole = bytes / scale;
  const digits = whole >= 100n ? 0 : whole >= 10n ? 1 : 2;
  const power = 10n ** BigInt(digits);
  // StrFormatByteSizeEx discards the fractional GiB for TB labels.
  const displayBytes = units[i] === "TB" ? (bytes / GiB) * GiB : bytes;
  const x = ((displayBytes * power) / scale).toString().padStart(digits + 1, "0");
  return (
    (digits ? x.slice(0, -digits) + "." + x.slice(-digits) : x) + " " + units[i]
  );
}
const ntfsUnits = [0.5, 1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048];
// Fresh-format usage from docs/format-capacity.csv. Each pair is
// [target MiB, used 512-byte sectors]. Usage never changes the partition input.
const freshUsage = {
  "fat3264": [[4096,384],[8192,384],[16384,384],[31744,384]],
  "fat3232": [[2048,192],[4096,192],[8192,192],[16384,192],[31744,192]],
  "fat3216": [[1024,96],[2048,96],[4096,96],[8192,96],[16384,96],[31744,96]],
  "fat328": [[512,48],[700,48],[1024,48],[2048,48],[4096,48],[8192,48],[16384,48],[31744,48]],
  "fat324": [[256,24],[512,32],[700,24],[1024,24],[2048,24],[4096,24],[8192,24]],
  "exfat32768": [[512,327680],[700,327680],[1024,327680],[8192,327680],[16384,327680],[31744,327680],[102400,327680],[256000,327680],[512000,327680],[1024000,327680],[1048576,327680],[2097152,327680],[4194304,327680]],
  "exfat16384": [[256,163840],[512,163840],[700,163840],[1024,163840],[8192,163840],[16384,163840],[31744,163840],[102400,163840],[256000,163840],[512000,163840],[1024000,163840],[1048576,163840],[2097152,163840],[4194304,163840]],
  "exfat8192": [[128,81920],[256,81920],[512,81920],[700,81920],[1024,81920],[8192,81920],[16384,81920],[31744,81920],[102400,81920],[256000,81920],[512000,81920],[1024000,81920],[1048576,81920],[2097152,81920],[4194304,81920]],
  "exfat4096": [[64,40960],[128,40960],[256,40960],[512,40960],[700,40960],[1024,40960],[8192,40960],[16384,40960],[31744,40960],[102400,40960],[256000,40960],[512000,40960],[1024000,40960],[1048576,40960],[2097152,40960],[4194304,40960]],
  "exfat2048": [[64,20480],[128,20480],[256,20480],[512,20480],[700,20480],[1024,20480],[8192,20480],[16384,20480],[31744,20480],[102400,20480],[256000,20480],[512000,20480],[1024000,20480],[1048576,20480],[2097152,20480],[4194304,20480]],
  "exfat1024": [[64,10240],[128,12288],[256,10240],[512,10240],[700,10240],[1024,10240],[8192,10240],[16384,10240],[31744,10240],[102400,10240],[256000,10240],[512000,10240],[1024000,10240],[1048576,10240],[2097152,10240],[4194304,10240]],
  "exfat512": [[64,5120],[128,5120],[256,5120],[512,5120],[700,5120],[1024,5120],[8192,6144],[16384,6144],[31744,6144],[102400,5120],[256000,5120],[512000,6144],[1024000,5120],[1048576,5120],[2097152,5120],[4194304,7168]],
  "exfat256": [[64,2560],[128,2560],[256,2560],[512,2560],[700,2560],[1024,2560],[8192,2560],[16384,2560],[31744,2560],[102400,2560],[256000,2560],[512000,2560],[1024000,3072],[1048576,3072],[2097152,4096],[4194304,6144]],
  "exfat128": [[64,1280],[128,1280],[256,1280],[512,1280],[700,1280],[1024,1280],[8192,1280],[16384,1280],[31744,1536],[102400,1280],[256000,1536],[512000,2048],[1024000,3072],[1048576,3072],[2097152,5120],[4194304,9216]],
  "exfat64": [[64,640],[128,640],[256,640],[512,640],[700,640],[1024,640],[8192,640],[16384,640],[31744,640],[102400,1024],[256000,1536],[512000,2560],[1024000,4608],[1048576,4608],[2097152,8704],[4194304,16896]],
  "exfat32": [[64,320],[128,320],[256,320],[512,320],[700,320],[1024,320],[8192,320],[16384,384],[31744,512],[102400,1088],[256000,2304],[512000,4288],[1024000,8320],[1048576,8448],[2097152,16640],[4194304,33024]],
  "exfat16": [[64,160],[128,160],[256,160],[512,160],[700,160],[1024,160],[8192,256],[16384,384],[31744,672],[102400,1728],[256000,4128],[512000,8128],[1024000,16160],[1048576,16512],[2097152,32896],[4194304,65664]],
  "exfat8": [[64,80],[128,80],[256,80],[512,96],[700,96],[1024,112],[8192,320],[16384,576],[31744,1056],[102400,3264],[256000,8064],[512000,16064],[1024000,32064],[1048576,32832],[2097152,65600],[4194304,131136]],
  "exfat4": [[64,48],[128,56],[256,64],[512,80],[700,88],[1024,112],[8192,552],[16384,1064],[31744,2024],[102400,6440],[256000,16040],[512000,32040],[1024000,64040],[1048576,65576],[2097152,131104],[4194304,262184]],
  "exfat2": [[64,36],[128,44],[256,60],[512,92],[700,112],[1024,156],[8192,1048],[16384,2072],[31744,3992],[102400,12824],[256000,32024],[512000,64024],[1024000,128024],[1048576,131096],[2097152,262168],[4194304,524316]],
  "exfat1": [[64,36],[128,52],[256,84],[512,148],[700,194],[1024,276],[8192,2066],[16384,4114],[31744,7954],[102400,25618],[256000,64018],[512000,128018],[1024000,256018],[1048576,262162],[2097152,524308]],
  "exfat0.5": [[64,48],[128,80],[256,144],[512,272],[700,366],[1024,528],[8192,4111],[16384,8207],[31744,15887],[102400,51215],[256000,128015],[512000,256013],[1024000,512013],[1048576,524304]],
  "ntfs2048": [[64,65536],[128,81920],[256,86016],[512,90112],[700,90112],[1024,94208],[8192,118784],[16384,155648],[31744,204800],[102400,245760],[256000,245760],[512000,253952],[1024000,266240],[1048576,262144],[2097152,262144],[4194304,262144]],
  "ntfs1024": [[64,49152],[128,53248],[256,55296],[512,59392],[700,59392],[1024,61440],[8192,88064],[16384,124928],[31744,174080],[102400,215040],[256000,217088],[512000,225280],[1024000,237568],[1048576,235520],[2097152,235520],[4194304,235520]],
  "ntfs512": [[64,39936],[128,39936],[256,41984],[512,45056],[700,45056],[1024,47104],[8192,73728],[16384,110592],[31744,158720],[102400,201728],[256000,203776],[512000,210944],[1024000,224256],[1048576,223232],[2097152,224256],[4194304,225280]],
  "ntfs256": [[64,34304],[128,34304],[256,35840],[512,38912],[700,39424],[1024,40960],[8192,67072],[16384,104448],[31744,152064],[102400,196096],[256000,197120],[512000,205312],[1024000,218624],[1048576,218624],[2097152,219648],[4194304,221696]],
  "ntfs128": [[64,30976],[128,30976],[256,32256],[512,35584],[700,36096],[1024,37632],[8192,64000],[16384,105472],[31744,148992],[102400,192768],[256000,194304],[512000,202496],[1024000,216576],[1048576,216576],[2097152,218624],[4194304,222720]],
  "ntfs64": [[64,29440],[128,29440],[256,30720],[512,33920],[700,34432],[1024,36096],[8192,66688],[16384,104064],[31744,147456],[102400,191616],[256000,193280],[512000,202112],[1024000,217088],[1048576,217216],[2097152,221312],[4194304,229504]],
  "ntfs32": [[64,29312],[128,29312],[256,30528],[512,33728],[700,34240],[1024,35904],[8192,66624],[16384,104064],[31744,147520],[102400,191808],[256000,194176],[512000,203904],[1024000,220992],[1048576,221184],[2097152,229376],[4194304,245760]],
  "ntfs16": [[64,29024],[128,29024],[256,30208],[512,33440],[700,33920],[1024,35648],[8192,66432],[16384,103904],[31744,147552],[102400,192384],[256000,195872],[512000,207680],[1024000,228672],[1048576,229120],[2097152,245504],[4194304,278272]],
  "ntfs8": [[64,28896],[128,28896],[256,30080],[512,33328],[700,33808],[1024,35536],[8192,66416],[16384,104016],[31744,147920],[102400,193856],[256000,199744],[512000,215536],[1024000,244544],[1048576,245376],[2097152,278144],[4194304,343680]],
  "ntfs4": [[64,28840],[128,28848],[256,30040],[512,33288],[700,33776],[1024,35512],[8192,66616],[16384,104472],[31744,148856],[102400,197008],[256000,207688],[512000,231488],[1024000,276488],[1048576,278096],[2097152,343632],[4194304,474704]],
  "ntfs2": [[64,28840],[128,28848],[256,30048],[512,33312],[700,33812],[1024,35568],[8192,67120],[16384,105488],[31744,150832],[102400,203400],[256000,223680],[512000,263480],[1024000,340480],[1048576,343624],[2097152,474696],[4194304,736840]],
  "ntfs1": [[64,28842],[128,28858],[256,30074],[512,33370],[700,33896],[1024,35690],[8192,68138],[16384,107530],[31744,154794],[102400,216194],[256000,255674],[512000,327474],[1024000,468474],[1048576,474690],[2097152,736834]],
  "ntfs0.5": [[64,28856],[128,28888],[256,30136],[512,33496],[700,34070],[1024,35944],[8192,70184],[16384,111624],[31744,162728],[102400,241792],[256000,319672],[512000,455472],[1024000,724472],[1048576,736832]],
  "fat320.5": [[64,3],[128,3],[256,3],[512,3],[700,3],[1024,3]],
  "fat321": [[64,6],[128,6],[256,6],[512,6],[700,6],[1024,6],[2048,6]],
  "fat322": [[128,12],[256,12],[512,12],[700,12],[1024,12],[2048,12],[4096,12]],
};

function freshVolume(goal, inputMiB, total, fs, kib) {
  const samples = freshUsage[fs + kib];
  const i = samples.findIndex(([size]) => BigInt(size) * MiB >= goal);
  const [size, sectors] = samples.at(i);
  const measured = BigInt(size) * MiB === goal;
  let used = BigInt(sectors) * 512n;
  if (i < 0 && goal > testedCeiling) used = used * goal / (BigInt(size) * MiB);
  if (!measured && i > 0) {
    const [lower, prior] = samples[i - 1];
    used += BigInt(prior - sectors) * 512n * (BigInt(size) * MiB - goal) / (BigInt(size - lower) * MiB);
  }
  return {goal, inputMiB, total, free: total > used ? total - used : 0n, measured};
}
// Capacity includes filesystem usage. Free-space measurements inform only the preview.
// Allocation KiB, capacity MiB, used bytes from docs/refs-capacity.csv
const refsCapacity = [
  [4, 1792n, 1091837952n],
  [4, 2112n, 1091833856n],
  [4, 2368n, 1091833856n],
  [4, 8192n, 1360240640n],
  [4, 16384n, 1427382272n],
  [4, 31744n, 1494487040n],
  [4, 32768n, 1494454272n],
  [4, 65536n, 1702219776n],
  [4, 102400n, 1991086080n],
  [4, 256000n, 3440644096n],
  [4, 512000n, 5923672064n],
  [4, 1048576n, 11663888384n],
  [4, 2097152n, 21766180864n],
  [4, 4194304n, 41558478848n],
  [64, 1792n, 1096941568n],
  [64, 2112n, 1096941568n],
  [64, 2368n, 1096941568n],
  [64, 8192n, 1365442560n],
  [64, 16384n, 1365377024n],
  [64, 31744n, 1365377024n],
  [64, 32768n, 1365377024n],
  [64, 65536n, 1371799552n],
  [64, 102400n, 1526398976n],
  [64, 256000n, 2304901120n],
  [64, 512000n, 3579969536n],
  [64, 1048576n, 6837108736n],
  [64, 2097152n, 12040470528n],
  [64, 4194304n, 22514302976n],
];

export const formatUnits = {
  ntfs: ntfsUnits,
  refs: [4, 64],
  fat32: ntfsUnits.slice(0, 8),
  exfat: [...ntfsUnits, 4096, 8192, 16384, 32768],
};

export function defaultUnit(fs, goal) {
  if (fs === "refs") return 4;
  if (fs === "ntfs") {
    // The rounded partition must still leave room for the one-cluster gap.
    return ntfsUnits.find(kib => kib >= 4 && goal <= ntfsMax(kib)) ?? null;
  }
  if (fs === "fat32") {
    if (goal < 64n * MiB) return null;
    if (goal < 128n * MiB) return 0.5;
    if (goal < 256n * MiB) return 1;
    if (goal < 512n * MiB) return 2;
    if (goal < 8n * GiB) return 4;
    if (goal < 16n * GiB) return 8;
    if (goal <= 32747n * MiB) return 16;
    if (goal < 32n * GiB) return 32;
    return null;
  }
  if (goal > testedCeiling) {
    // Continue the observed doubling pattern up to the largest exFAT unit.
    return formatUnits.exfat.find(kib => kib >= 2048 && goal < BigInt(kib) * 4n * GiB) ?? 32768;
  }
  return goal < 256n * MiB ? 4 : goal < 32n * GiB ? 32 : goal < 512n * GiB ? 128
    : goal < TiB ? 256 : goal < 2n * TiB ? 512 : goal < 4n * TiB ? 1024 : 2048;
}

// GPT, logical sectors of 512 bytes. Align each table using the partition
// length including the table itself. A single pass misses large FATs.
function fatLayout(goal, fs, kib) {
  const cluster = BigInt(kib * 1024);
  const fat32 = fs === "fat32";
  const clusters = ceilDiv(goal, cluster);
  if (fat32 && clusters < 65527n)
    throw inputError("allocation", "Too few FAT32 clusters. Choose a smaller allocation unit.");
  if (fat32 && clusters > 4177917n)
    throw inputError("allocation", "Too many FAT32 clusters for this capacity. Choose a larger allocation unit.");
  if (!fat32 && clusters > exfatClusters)
    throw inputError("allocation", "Too many exFAT clusters for this capacity. Choose a larger allocation unit.");
  if (!fat32 && clusters < 14n)
    throw inputError("allocation", "This exFAT volume is too small for that allocation unit. Choose a smaller unit.");
  const data = clusters * cluster;
  let raw = ceilDiv(data, MiB) * MiB;
  for (let pass = 0; pass < 12; pass++) {
    const boundary = raw < 2n * GiB ? 65536n : MiB;
    const alignment = cluster > boundary ? cluster : boundary;
    const gap = fat32
      ? ceilDiv((raw + 2n * cluster) * 8n, cluster * 4n * MiB) * 4n * MiB
      // Include both reserved FAT entries, even at an exact alignment boundary.
      : alignment + ceilDiv((raw + 2n * cluster) * 4n, cluster * alignment) * alignment;
    const next = ceilDiv(data + gap, MiB) * MiB;
    if (next === raw) {
      if (fat32 && raw > 32n * GiB) throw inputError("allocation", "Partition exceeds 32 GB. Choose a larger allocation unit.");
      if (!fat32 && (raw - gap) / cluster > exfatClusters)
        throw inputError("allocation", "Too many exFAT clusters after rounding. Choose a larger allocation unit.");
      return {inputMiB: raw / MiB, total: raw - gap};
    }
    raw = next;
  }
  throw Error("Could not determine the allocation table size for this volume.");
}

function ntfsMax(kib) {
  const cluster = BigInt(kib * 1024);
  return ntfsClusters * cluster;
}

// Microsoft lists 35 PB for ReFS. Use a conservative decimal bound aligned to 64 MiB.
const refsStep = 64n;
const refsMax = 35000000000000000n / (refsStep * MiB) * (refsStep * MiB);
const filesystemRules = {
  ntfs:  { name: "NTFS",  min: 64n * MiB, max: ntfsMax(2048), shrink: true,  expand: true },
  refs:  { name: "ReFS",  min: 1792n * MiB, max: refsMax, shrink: false, expand: true },
  exfat: { name: "exFAT", min: 64n * MiB, max: exfatClusters * 32n * MiB, shrink: true,  expand: true },
  fat32: { name: "FAT32", min: 64n * MiB, max: 32756n * MiB, shrink: false, expand: false },
};

export function supportsOperation(fs, mode) {
  return Object.hasOwn(filesystemRules, fs) &&
    (mode === "create" || filesystemRules[fs][mode] === true);
}

export function createVolume(amount, unit, fs, allocationKiB = 0) {
  return formatCapacity(bytesFor(amount, unit), fs, allocationKiB);
}

// Fresh free bytes by filesystem, KiB per cluster and whole TiB target.
// Capacity and partition length are independently checked against docs/large-capacity.csv.
const largeFree = {
  "ntfs/4/8": 8795716800512n,
  "exfat/4096/8": 8796067856384n,
  "refs/4/8": 8731650453504n,
  "refs/64/8": 8752564142080n,
  "ntfs/8/16": 17591809794048n,
  "exfat/8192/16": 17592144101376n,
  "refs/4/16": 17482109448192n,
  "refs/64/16": 17506694791168n,
  "ntfs/16/32": 35183995764736n,
  "exfat/16384/32": 35184288202752n,
  "refs/4/32": 34982960492544n,
  "refs/64/32": 35015023198208n,
  "ntfs/16/48": 52776047591424n,
  "exfat/16384/48": 52776474247168n,
  "refs/4/48": 52483811205120n,
  "refs/64/48": 52523352260608n,
  "ntfs/16/63": 69268596178944n,
  "exfat/16384/63": 69269148663808n,
  "refs/4/63": 68890989096960n,
  "refs/64/63": 68939638505472n,
  "ntfs/64/200": 219901797990400n,
  "exfat/32768/200": 219902157783040n,
};

export function formatCapacity(goal, fs, allocationKiB = 0) {
  const result = calculateFormat(goal, fs, allocationKiB);
  if (goal <= testedCeiling || goal % TiB !== 0n) return result;
  const kib = allocationKiB || defaultUnit(fs, goal);
  const free = largeFree[[fs, kib, goal / TiB].join("/")];
  return free === undefined ? result : {...result, free, measured: true};
}

function calculateFormat(goal, fs, allocationKiB) {
  if (!supportsOperation(fs, "create")) throw Error("Choose a supported filesystem.");
  const {name, min, max} = filesystemRules[fs];
  if (goal < min || goal > max) {
    const lower = preview(min).replace(/\.0+ /, " ");
    const upper = (max / MiB).toLocaleString("en-US") + " MB";
    throw inputError("amount", name + " targets must be between " + lower + " and " + upper + ".");
  }
  const kib = allocationKiB || defaultUnit(fs, goal);
  if (!formatUnits[fs].includes(kib)) throw Error("Unsupported allocation unit size.");

  if (fs === "refs") return refsVolume(goal, kib);
  if (fs === "ntfs") {
    const cluster = BigInt(kib * 1024);
    const inputMiB = ceilDiv((ceilDiv(goal, cluster) + 1n) * cluster, MiB);
    const total = inputMiB * MiB - cluster;
    if (total / cluster > ntfsClusters) throw inputError("allocation", "Choose a larger allocation unit for this NTFS volume.");
    return freshVolume(goal, inputMiB, total, fs, kib);
  }
  // Windows automatic FAT32 switches from 16 to 32 KiB at exactly 32 GiB.
  // Use its measured partition here so automatic formatting selects that unit.
  if (fs === "fat32" && !allocationKiB && kib === 32)
    return freshVolume(goal, 32768n, 32756n * MiB, fs, kib);
  const {inputMiB, total} = fatLayout(goal, fs, kib);
  return freshVolume(goal, inputMiB, total, fs, kib);
}

function refsVolume(goal, kib) {
  const inputMiB = ceilDiv(goal, refsStep * MiB) * refsStep;
  const total = inputMiB * MiB;
  const index = refsCapacity.findIndex(([unit, size]) => unit === kib && size >= inputMiB);
  if (index < 0) {
    const [, last, usage] = refsCapacity.findLast(([unit]) => unit === kib);
    return {goal, inputMiB, total, free: total - usage * inputMiB / last, measured: false};
  }
  const [, size, used] = refsCapacity[index];
  if (size === inputMiB) return {goal, inputMiB, total, free: total - used, measured: true};
  const [, lower, prior] = refsCapacity[index - 1];
  const estimate = prior + (used - prior) * (inputMiB - lower) / (size - lower);
  return {goal, inputMiB, total, free: total - estimate, measured: false};
}

function inputError(field, message) {
  return Object.assign(new Error(message), {field});
}

function checkShrinkInputs(currentMiB, availableMiB, maxMiB) {
  if (currentMiB <= 0n) throw inputError("current", "Size before shrink must be greater than zero.");
  if (currentMiB > maxMiB) throw inputError("current", "Size before shrink exceeds the filesystem limit. Check that you entered MB.");
  if (availableMiB < 0n) throw inputError("available", "Available shrink space cannot be negative.");
  if (availableMiB > currentMiB)
    throw inputError("available", "Available shrink space (" + availableMiB.toLocaleString("en-US") +
      " MB) exceeds the size before shrink (" + currentMiB.toLocaleString("en-US") +
      " MB). Check both values.");
}

export function resizeCapacity({goal, capacity, fileSystem, allocationKiB = 4, currentMiB = null, availableMiB = 0n}) {
  const shrink = currentMiB !== null;
  let step = fileSystem === "refs" ? refsStep : 1n;
  if (!supportsOperation(fileSystem, shrink ? "shrink" : "expand"))
    throw Error("This filesystem does not support the selected operation.");

  const {max} = filesystemRules[fileSystem];
  if (shrink) {
    checkShrinkInputs(currentMiB, availableMiB, ceilDiv(max, MiB));
    // NTFS wizard reports partition length. exFAT takes formatted capacity.
    capacity = currentMiB * MiB;
  }
  if (fileSystem === "ntfs") {
    if (!formatUnits.ntfs.includes(allocationKiB))
      throw inputError("allocation", "Choose the existing NTFS allocation unit size.");
    const cluster = BigInt(allocationKiB * 1024);
    if (shrink) capacity = (capacity - 1n) / cluster * cluster;
    if (capacity > ntfsMax(allocationKiB))
      throw inputError("allocation", "Check the allocation unit size for this volume.");
    // Two successive 1 MiB extensions on 2 MiB clusters gained 2 MiB, then zero.
    if (cluster > MiB) step = cluster / MiB;
  }
  if (capacity <= 0n) throw inputError("capacity-bytes", "Current capacity must be greater than zero.");
  if (goal <= 0n) throw inputError("amount", "Target capacity must be greater than zero.");
  if (capacity > max) throw inputError("capacity-bytes", "Current capacity exceeds the filesystem limit.");
  if (goal > max) throw inputError("amount", "Target capacity exceeds the filesystem limit.");
  if (shrink && goal > capacity) throw inputError("amount", "Target capacity exceeds current capacity. Choose Expand Volume.");
  if (!shrink && goal < capacity) {
    if (!supportsOperation(fileSystem, "shrink"))
      throw inputError("amount", "ReFS cannot shrink. Choose a target at or above current capacity.");
    throw inputError("amount", "Target capacity is below current capacity. Choose Shrink Volume.");
  }

  const inputMiB = shrink ? (capacity - goal) / (step * MiB) * step : ceilDiv(goal - capacity, step * MiB) * step;
  const total = capacity + (shrink ? -inputMiB : inputMiB) * MiB;
  if (fileSystem === "ntfs" && total > ntfsMax(allocationKiB))
    throw inputError("allocation", "The target exceeds the NTFS limit for this allocation unit size.");
  if (total > max) throw Error("Estimated capacity exceeds the filesystem limit after rounding.");
  if (shrink && inputMiB > availableMiB) {
    if (!availableMiB) throw inputError("available", "No shrink space is available.");
    throw inputError("amount", "The target requires " + inputMiB.toLocaleString("en-US") +
      " MB of shrink space. The available shrink space is " + availableMiB.toLocaleString("en-US") +
      " MB. Choose a larger target.");
  }
  return {goal, inputMiB, total, availableMiB: shrink ? availableMiB : null};
}

// A preview can never affect the adjustment. Existing usage is unknown.
export function previewFree(result, fs) {
  const {availableMiB} = result;
  if (result.free != null) return result.free;
  if (availableMiB != null) {
    const remaining = (availableMiB - result.inputMiB) * MiB;
    return remaining > result.total ? result.total : remaining;
  }
  const {min, max} = filesystemRules[fs];
  if (result.goal < min || result.goal > max) return result.total;
  const fresh = formatCapacity(result.goal, fs);
  const used = fresh.total - fresh.free;
  return result.total > used ? result.total - used : 0n;
}
