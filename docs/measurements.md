# Measurement evidence

Raw logs under `.scratch/review/` are local lab records. The summary tables and CSV files in `docs/` are included with the project.

Windows 11 build 22621 rejected 1,024 MiB ReFS formats at both 4 and 64 KiB. The smallest successful capacity in this dataset is 1,792 MiB. This is a measurement boundary.

The current calculator targets total formatted capacity. See [ReFS capacity tests](refs-capacity.csv). The earlier free-space targets below are historical. Their layout and usage measurements still inform the preview.

User observations:

| Requested MiB | Reported size (bytes) | Reported free (bytes) |
| ---: | ---: | ---: |
| 1024001 | 1073742868480 | 1073601306624 |
| 1024136 | 1073884426240 | 1073742860288 |

The second observation was displayed as 0.97 TB free of 0.97 TB.
The first displayed 999 GB free of 0.97 TB. The inferred 4 KiB gap is
not a measured raw partition length; the calibration command requests the
actual partition Size to establish that difference independently.
These initial user observations predate the filesystem-specific tests below.

Suggested validation: on a Windows lab machine, create disposable dynamically
allocated virtual disks, measure freshly formatted volumes with the
read-only script, and compare the displayed Explorer value. Compare 100 GB,
250 GB, 1,000 GB, 1 TB, 2 TB and boundaries. Verify resizing on disposable
volumes only and confirm exact offsets with Get-Partition. Record Windows
version, sector/alignment details, allocation settings, raw size, total and free.


References:
- https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/create-partition-primary
- https://learn.microsoft.com/en-us/windows/win32/api/shlwapi/nf-shlwapi-strformatbytesizeex
- https://www.seagate.com/support/kb/storage-capacity-measurement-standards-194563en/

## Windows 10.0.26300.0 pilot

One approved, dynamically expanding Hyper-V VHDX, GPT, quick NTFS format.
Requested 102,400 MiB via New-Partition. Offset 16,777,216 bytes.
Logical / physical sector sizes 512 / 4,096 bytes. Allocation unit 4,096 bytes.
Image file size at measurement 104,857,600 bytes. Detach and deletion verified.

    PartitionBytes : 107374182400
    Size : 107374178304
    SizeRemaining : 107273678848

Gap 4,096 bytes. Used 100,499,456 bytes (95.84375 MiB).
The original larger example used 141,565,952 bytes. Two observations cannot
establish a scaling law. Current estimates for 1 TiB are 1,048,577 MB total
or 1,048,712 MB initially free with the larger example. Neither has been
validated on a 1 TiB partition.

## Shell comparison

The shell comparison used StrFormatByteSizeEx without elevation. The result
with flag 2 (truncate) matched the four supplied total/free labels on this build.
Flag 1 (round) returned 0.98 TB for all four. At 1,000 GiB minus one byte
truncation gave 999 GB, at 1,000 GiB it gave 0.97 TB. At 1 TiB minus one
byte it gave 0.99 TB and at 1 TiB it gave 1.00 TB.

This compares API outputs with supplied observations. Direct Explorer inspection,
Disk Management wizard entry, additional capacities, formats, allocation units
and resize cycles remain untested. Obtain fresh approval before any more disk tests.

## Follow-up matrix

Windows build 26300.0, GPT, dynamically expanding VHDX, one at a time.
NTFS completed a fresh format and two 64 MiB shrink/extend cycles at
100, 250, 500 and 1,000 GiB, and 1, 2 and 4 TiB. The seven fresh volumes
all had a 4,096-byte partition-to-volume gap.

| Requested GiB | Fresh raw bytes minus free bytes |
| ---: | ---: |
| 100 | 100503552 |
| 250 | 106192896 |
| 500 | 117190656 |
| 1000 | 140230656 |
| 1024 | 142348288 |
| 2048 | 175939584 |
| 4096 | 243048448 |

The calculator selects the allowance from the next measured size at or
above the target and uses the largest tested allowance above 4 TiB.
It preserves the 4,096-byte gap separately for the total capacity preview.
These are estimates from fresh NTFS volumes with the test configuration.
Existing volumes use their supplied measurements and assume used space
and the partition-to-volume gap remain constant.

ReFS was attempted at the same sizes. Windows returned a blank filesystem
and zero capacity on volume readback. Raw partition changes in those logs
do not count as ReFS volume resize validation. A 100 GiB repeat with a
storage cache refresh returned the same result. ReFS coverage needs a
host or guest that can successfully mount the formatted test volume.

The matrix logs are in .scratch/review/windows-matrix.txt. All test VHDXs were
removed. The largest recorded dynamic image was approximately 116 MiB
at fresh NTFS measurement. Disk Management GUI entry and direct Explorer
inspection remain open.

## Windows 11 ReFS guest

Windows 11 Enterprise Evaluation build 22621 mounted ReFS successfully.
PowerShell Direct tested the calculator’s current new-volume suggestions
with one dynamic GPT VHDX at a time and 4,096-byte allocation units.
Explorer labels came from the This PC Shell namespace via Shell.Application.
Partition sizes and resize limits came from the Windows Storage cmdlets.
The Disk Management wizard itself was not opened.

| Target | Suggested MB | This PC Shell label |
| --- | ---: | --- |
| 100 GB | 102496 | 98.1 GB free of 100 GB |
| 250 GB | 256102 | 246 GB free of 250 GB |
| 500 GB | 512112 | 494 GB free of 500 GB |
| 1,000 GiB | 1024134 | 989 GB free of 0.97 TB |
| 1 TB | 1048712 | 0.98 TB free of 1.00 TB |
| 2 TB | 2097320 | 1.97 TB free of 2.00 TB |
| 4 TB | 4194536 | 3.96 TB free of 4.00 TB |

All seven raw partition lengths matched the requested MB exactly. Each
volume’s supported minimum equalled its starting size, so no shrink was
attempted. A 64 MiB extension succeeded in all seven cases, increasing
free space by approximately 32 MiB each time. The NTFS-derived allowance
missed every ReFS free-space target. These ReFS results apply to this
guest and formatting configuration.

Raw measurements are in .scratch/review/refs-guest.txt. All seven test disks were
detached and deleted after their individual runs. The largest on-disk
image measured 155,189,248 bytes. No test image is retained.

### Corrected ReFS fresh-format sizes

Starting from the first matrix, the retry added the measured free-space
shortfall divided by 0.99, rounded up to whole MiB, plus 1 MiB. The 0.99
factor was a trial allowance for overhead growth. The 1 TiB retry still
fell short by 34,115,584 bytes, so a fresh format with another 64 MiB was
tested. The following inputs all reached their exact free-byte targets.

| Target | Disk Management MB | This PC Shell label | NTFS model free-space label at the same input |
| --- | ---: | --- | --- |
| 100 GB | 104416 | 100 GB free of 101 GB | 101 GB |
| 250 GB | 259418 | 250 GB free of 253 GB | 253 GB |
| 500 GB | 517820 | 500 GB free of 505 GB | 505 GB |
| 1,000 GiB | 1035079 | 0.97 TB free of 0.98 TB | 0.98 TB |
| 1 TB | 1059885 | 1.00 TB free of 1.01 TB | 1.01 TB |
| 2 TB | 2118160 | 2.00 TB free of 2.01 TB | 2.01 TB |
| 4 TB | 4234377 | 4.00 TB free of 4.03 TB | 4.03 TB |

The NTFS column is calculated using the existing allowance. The ReFS
column comes from fresh formatting in the Windows 11 guest. Explorer
promotes 1,000 GiB to TB, so the label is expected. A single allowance
cannot hit the same round free-space labels across these tested configurations.
Keep the verified ReFS figures as a reference for this configuration.
No filesystem option or ReFS allowance was added to the calculator.

All eight test images were detached and deleted individually. Raw results
and cleanup records are in .scratch/review/refs-corrected.txt.

### Windows 11 exFAT guest

Fresh exFAT volumes in Windows 11 Enterprise Evaluation build 22621 used
default allocation units from 128 KiB to 2 MiB. A first resize attempt
returned Not Supported and the image was cleaned up. The validation
matrix then focused on fresh formats. The allocation size was the same
for each baseline and its corrected rerun.

| Target | Verified input MB | Allocation bytes | This PC free-space label |
| --- | ---: | ---: | --- |
| 100 GB | 102406 | 131072 | 100 GB |
| 250 GB | 256010 | 131072 | 250 GB |
| 500 GB | 512018 | 131072 | 500 GB |
| 1,000 GiB | 1024019 | 262144 | 0.97 TB |
| 1 TB | 1048589 | 524288 | 1.00 TB |
| 2 TB | 2097167 | 1048576 | 2.00 TB |
| 4 TB | 4194326 | 2097152 | 4.00 TB |

All seven corrected sizes reached the byte target. Each of the fifteen
exFAT attempts used a single dynamic image that was detached and deleted.
Raw baseline and retest records are in .scratch/review/exfat-guest.txt and
.scratch/review/exfat-corrected.txt.

The filesystem selector now uses the NTFS, ReFS and exFAT measurements.
For ReFS and exFAT, exact tested targets return the verified MB inputs.
Custom sizes through 4 TB use overhead from the next tested capacity.
Resize continues to use the existing volume measurements.

### Resize from Disk Management values in the Windows 11 guest

Three fresh NTFS and three fresh ReFS volumes around 100 GB, 500 GB and
1 TB were tested on Windows 11 build 22621 with 4 KiB allocation units.
PowerShell supplied the inputs corresponding to the wizard's whole-MB
partition size and available shrink space, along with the exact free
bytes. Replaying those measurements through resizeFromWizard confirmed
the 64 MB adjustment and predicted free-space byte count for each case.
The Disk Management GUI was not opened.

NTFS completed a 64 MiB shrink, restore, and further 64 MiB extension
at each size. Five of nine free-byte predictions were exact. The other
four differed by 4,096 bytes. ReFS reported zero shrink space and the
calculator correctly flagged the proposed shrink in all three cases.
Each 64 MiB ReFS extension yielded 33,619,968 additional free bytes
(about 32 MiB), which was 33,488,896 bytes below the estimate. Do not
assume this ratio holds for other extension sizes or configurations.

Actual free bytes after a resize can differ because filesystem overhead
can also change. All six dynamic images were detached and deleted one
at a time. See .scratch/review/resize-comparison.jsonl and the two guest logs.

### ReFS extension sizing

Fourteen fresh dynamic VHDXs were tested one at a time on Windows 11
build 22621 with 4 KiB ReFS allocation units. The 1, 16, 128 and
1,024 MiB extensions were tested around both 100 GiB and 1 TiB. The
32, 96, 192, 256, 512 and 4,096 MiB extensions were tested around
100 GiB. Each image was independently detached and deleted.

| Partition extension (MB) | Observed gain in free space (approx. MiB) |
| ---: | ---: |
| 1, 16, 32 | 0 |
| 64 (prior resize matrix), 96 | 32 |
| 128 | 64 |
| 192 | 128 |
| 256 | 192 |
| 512 | 448 |
| 1024 | 960 |
| 4096 | 4032 |

Select the existing filesystem in Resize. For ReFS, the calculator
uses the 64 MiB extension for a deficit up to 32 MiB. For larger
deficits, it rounds the deficit up to a 64 MiB boundary, then adds
64 MiB. Its predicted gain rounds the observed gains down to whole
MiB. Intermediate multiples are estimates. Extensions beyond 4 GiB
are marked as extrapolations. The rule is based on this guest and
freshly formatted volumes, so verify the result on the actual volume.
Raw readings are in .scratch/review/refs-extension-matrix.txt.

### End-to-end ReFS recommendations and third-party exFAT resize

The earlier ReFS rule reached targets of 1, 33, 65, 5,000 and 8,192
additional MiB. Its 12,288 MiB target missed by 7.625 MiB. The calculator
now uses a 128 MiB reserve above a 4,032 MiB free-space deficit, retaining
the tested smaller-extension rule. The revised recommendations all met
their free-byte targets on fresh 100 GB-class ReFS volumes.

| Target free gain (MiB) | Recommended extension (MB) | Measured free gain (MiB) |
| ---: | ---: | ---: |
| 5000 | 5184 | 5120.03125 |
| 8192 | 8320 | 8255.984375 |
| 12288 | 12416 | 12344.0625 |

The app flags recommendations above the largest tested extension, 12,416
MB, as extrapolations. Raw results are in .scratch/review/refs-extension-end-to-end.txt
and .scratch/review/refs-extension-revised.txt.

exfat-resize 2.1.2 used its Windows partition and filesystem operations
on 100 GB- and 1 TB-class exFAT volumes. Each 64 MiB shrink, restore
and extension changed the partition by exactly 64 MiB in the requested
direction and preserved a test file's SHA-256. For each operation, actual
free space ended one allocation unit below the simple prediction. This
was 128 KiB on the smaller volume and 512 KiB on the larger volume.
The resize estimate therefore remains approximate for exFAT. The UI
directs exFAT users to an exFAT-aware tool and asks them to verify free
space afterward. No full filesystem integrity check was performed.
Results are in .scratch/review/exfat-resize-end-to-end.txt.

All eleven test VHDXs were detached and deleted individually. The temporary
exFAT executable was removed from the guest and its downloaded archive
and extraction directory were removed from the host.

### exFAT integrity checks and resize allowance

Using exfat-resize 2.1.2 in the Windows 11 guest, the 100 GB-class
volume completed separate 1, 16 and 256 MiB shrink, restore and extend
cycles. The 1 TB-class volume completed a 1,024 MiB cycle. In all twelve
operations the partition changed by the requested amount, the sentinel
file retained its SHA-256, and read-only CHKDSK exited zero and reported
no problems. Eleven free-space changes matched the raw change exactly.
The 1 MiB restore on the smaller volume yielded 128 KiB less free space.
Earlier 64 MiB tests observed a shortfall of up to 512 KiB per operation
on the 1 TB-class volume.

The calculator now reserves 512 KiB per exFAT resize, the largest
observed shortfall, before rounding an extension up or a shrink down.
This is based on the tested 128 KiB and 512 KiB allocation units.
Other layouts and tools may use different overhead. The UI explains
which values to get from an exFAT-aware resize tool.

PowerShell Direct disconnected after some detachments and the disposable
guest was restarted during recovery. The four test images and the
temporary executable copies were verified absent after testing.
Full CHKDSK output and byte readings are in .scratch/review/exfat-resize-integrity.txt.

### FAT32 fresh-format validation and lab retirement

Windows 11 Enterprise Evaluation build 22621 quick-formatted all six
FAT32 test partitions. The tested recommendations are shown below.
Custom FAT32 targets from 8 through 31 GB use the overhead of the next
tested size. The app does not produce FAT32 resize recommendations.

| Target | Verified Disk Management MB | Allocation bytes | This PC free space |
| --- | ---: | ---: | --- |
| 8 GB | 8205 | 8192 | 8.00 GB |
| 16 GB | 16397 | 16384 | 16.0 GB |
| 31 GB | 31765 | 16384 | 31.0 GB |

All six FAT32 images were detached and deleted one at a time. The
disposable guest, its dedicated OS disk and automatic checkpoint
disk, and the saved credential were removed. Raw measurements remain
in .scratch/review/fat32-baseline.txt and .scratch/review/fat32-corrected.txt. The tests
cover the recorded builds, format settings and resize tools. They do
not establish byte-exact results for every Windows filesystem layout.

### Allocation unit size and partition style

[Format readings](allocation.csv) include failed sizing candidates alongside
successful ones. TargetMiB marks the rows selected for the calculator. The
other rows are comparisons. Earlier GPT readings for ReFS, FAT32 and exFAT
are included alongside the new Windows 11 build 22621 runs. All sizes are
binary. The virtual disks have 512-byte logical and 4096-byte physical sectors.
Windows placed GPT partitions at 16 MiB and MBR partitions at 1 MiB. The
tests used Format-Volume and read back the partition, mounted volume,
allocation size and Explorer shell details. They did not automate the GUI.

The earlier calculator targeted at least the requested free bytes. Explorer's total
includes allocated filesystem metadata. At 16 GiB raw, ReFS showed 14.6 GB
free with 4 KiB units and 14.7 GB with 64 KiB units. The respective inputs
17,792 and 17,728 MiB showed 16.0 GB free of 17.3 GB.

The previous 1,059,869 MiB ReFS candidate assumed a constant 45 MiB gap.
The actual gap was 29 MiB. At 4 KiB, 1,059,839 MiB produced a volume of
1,059,776 MiB with less than 1 TiB free. The very next input produced
1,059,840 MiB of capacity and showed 1.00 TB free of 1.01 TB. The 64 KiB
format at 1,055,232 MiB showed 1.00 TB free of 1.00 TB. The latter is a
tested input, not a claim of minimum size.

The selector covers the tested profiles. NTFS and ReFS default to 4 KiB
in this range. FAT32 and exFAT defaults use their own measured rows because
Windows changes allocation sizes with partition size. Intermediate sizes
are estimates. Format thresholds and metadata allocations can cause jumps.
Resize measurements remain separate and apply to the previously tested
layouts. The allocation control only affects creation.

The 239 new formats and 18 earlier readings give 257 rows. All 54 matched
GPT/MBR pairs had identical volume capacities and Explorer labels. The largest
absolute difference in free bytes was 196,608 bytes. Repeated GPT formats
also varied slightly. No partition-style correction was justified by the
paired data. This does not establish equivalence on other sector layouts or
beyond MBR addressing limits. Larger cases used GPT only.

In both ReFS profiles the inputs one MiB below the selected 700 MiB, 1 GiB,
8 GiB and 16 GiB inputs all missed their free-byte goals. The 64 MiB step
can give 1.04 GB free when targeting 1 GB. At 16 GiB the next smaller input
gave 15.9 GB free in both cases.

## NTFS allocation units

At 16 GiB, all 13 NTFS options produced a partition-to-capacity gap of one allocation unit. Windows rejected 2 KiB on the 4096-byte physical sector test disk. The three smallest options were verified on 512-byte physical sectors. See .scratch/review/ntfs-units.txt. The capacity sweep below supplies fresh-format usage samples across all 13 allocation units.

## Allocation unit retest

The Windows 11 build 22621 GPT sweep recorded 501 cases. A further 207 tests covered automatic allocation, FAT32 boundaries and corrected partition inputs. The retest recorded 110 successful exFAT formats, 63 successful FAT32 formats and 34 FAT32 rejections. A successful format alone does not establish that the requested capacity was reached.

For a 59,637 MiB exFAT partition, Windows Settings displayed **Default (4 KB)** in the supplied screenshot. In the VM, omitting the allocation unit in PowerShell selected 128 KiB. Explicit 128 KiB produced the same capacity of 62,530,781,184 bytes. Explicit 4 KiB produced 62,471,012,352 bytes. The screenshot documents the Settings label only.

Local records are in `.scratch/review/units.jsonl` and `.scratch/review/unit-retest.jsonl`.

## Capacity replay and follow-up

The 708 attempts include 654 mounted volumes and 54 formatter rejections. The first pass had 22 below-target exFAT volumes. The second pass included 101 corrected inputs (88 exFAT, 13 FAT32), 64 small FAT32 combinations, three larger FAT32 probes, 37 automatic formats and two explicit Settings comparisons. Of the 101 corrections, 100 reached the byte target. The remaining exFAT correction was one MiB short.

At a 1,000 GiB target and 512-byte exFAT allocation units, a partition of 1,032,064 MiB yielded 1,073,740,775,424 bytes. Including the two reserved FAT entries required one more MiB. A fresh test at 1,032,065 MiB returned exactly 1,073,741,824,000 bytes. Explorer changed from 999 GB to 0.97 TB.

[Format results](format-capacity.csv) retain the final input per explicit filesystem, target and allocation unit. Empty capacity fields indicate a rejected format. Automatic and Settings probes are excluded. All 518 accepted combinations reached the byte target. The calculator reproduced all 518 measured capacities and corresponding Explorer capacity labels. Of these, 494 labels matched the requested display. Eleven NTFS and ten exFAT cases at 64 MiB landed between displayed values due to whole-MiB input. Three exFAT combinations at 700 MiB required 704 MiB of data clusters. Fresh usage samples inform the free-space estimate only. Between samples usage is interpolated, with the nearest sample used beyond either endpoint.

The 1 TiB tests returned **1.00 TB** for 13 NTFS and 17 exFAT allocation sizes, plus the two separate [ReFS profiles](refs-capacity.csv). A five-format follow-up repeated both ReFS profiles at 1,048,576 MiB, exFAT at 1,049,603 MiB with 4 KiB clusters and both sides of the exFAT correction above. Each test used a single dynamic GPT VHDX with 512-byte logical sectors. Local records are in `.scratch/review/capacity-followup.jsonl`.

## Large volumes

The [large-volume sweep](large-capacity.csv) extends the original 4 TiB matrix. Windows 11 build 22621 quick-formatted GPT partitions at the calculator's whole-MiB inputs. Each target used the suggested NTFS and exFAT units and both 4 and 64 KiB ReFS units. Tests captured capacity, fresh free bytes and the This PC capacity label. Each dynamic VHDX was detached and deleted before the next test.

All 20 direct formats at 8, 16, 32, 48 and 63 TiB matched the predicted capacity byte for byte. To exceed the [64 TB VHDX limit](https://learn.microsoft.com/windows-server/administration/performance-tuning/role/hyper-v-server/storage-io-performance), the guest used a 201 TiB thin Storage Spaces disk backed by one dynamic 64 GiB VHDX. NTFS (64 KiB) and exFAT (32 MiB) matched at 200 TiB. Each result used 512-byte logical sectors.

The sweep covered fresh formats only.

Above 4 TiB the calculator marks untested configurations and resize results **Estimated**. The allocation unit is a suggestion for explicit formatting. Fresh free space is a sample for exact matches and an extrapolation elsewhere. It does not determine partition length. Check the formatter and OS limits before use.

- [NTFS](https://learn.microsoft.com/en-us/windows-server/storage/file-server/ntfs-overview) permits up to 2³² − 1 clusters on supported modern Windows versions. The one-cluster gap makes a 16 TiB capacity target too large for 4 KiB clusters. The suggested size steps up to 8 KiB. The largest supported 2 MiB clusters give an 8 PiB minus 2 MiB ceiling.
- [ReFS](https://learn.microsoft.com/en-us/windows-server/storage/refs/refs-overview) lists 35 PB. The model conservatively interprets this as 35 × 10¹⁵ bytes, rounded down to a whole 64 MiB step. Applying the observed step above the measured range is an assumption.
- [exFAT](https://learn.microsoft.com/en-us/windows/win32/fileio/exfat-specification#94-volume-size-limits) allows 2³² − 11 data clusters. At 32 MiB per cluster that is just under 128 PiB. This is a structural bound. The specification recommends at most 2²⁴ − 2 clusters (about 512 TiB with 32 MiB clusters). The tested Windows table alignment model may differ from other formatters.
- FAT32 uses the tested 32,768 MiB partition ceiling on Windows build 22621. At that partition size the VM returned 32,756 MiB of capacity with 32 KiB clusters. This is a formatter boundary, not a universal FAT32 limit.

Resize calculations enforce filesystem-wide capacity bounds. They cannot infer an existing allocation unit or the maximum adjustment accepted by a particular tool. The NTFS shrink model assumes a 4 KiB gap. Check tool-specific limits before applying any adjustment, particularly values above 4,294,967,295 MiB.
