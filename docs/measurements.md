# Measurement evidence

The calculator targets **formatted capacity**. Free bytes inform the preview only. The [earlier free-space experiments](#free-space-experiments) explain why the two figures can differ substantially.

## Method

Tests used one disposable dynamic VHDX at a time, detached and deleted before the next run. Unless otherwise noted, the guest ran Windows 11 Enterprise Evaluation build 22621. PowerShell Direct ran the Storage cmdlets. Measurements came from the partition, mounted volume and **This PC** Shell namespace (`Shell.Application`). The tests did not automate the Disk Management wizard.

Sizes are binary. Tables preserve Windows labels and whole-MB inputs (1 MB = 1 MiB). The repository includes summary CSVs. Raw logs are private to the original lab under `.scratch/review/`.

## Formatted capacity

### Allocation units and partition style

At 16 GiB, all 13 NTFS options produced a partition-to-capacity gap of one allocation unit. Windows rejected 2 KiB on the 4096-byte physical sector test disk. The three smallest options were verified on 512-byte physical sectors.

Windows rejected 1,024 MiB ReFS partitions with both 4 and 64 KiB allocation units. The smallest successful [ReFS capacity](refs-capacity.csv) measured was 1,792 MiB.

The [allocation comparison](allocation.csv) combines 239 formats and 18 earlier GPT readings. It includes failed candidates. `TargetMiB` identifies the selected inputs for the earlier free-space tests. With 512-byte logical and 4,096-byte physical sectors, GPT partitions started at 16 MiB and MBR partitions at 1 MiB.

All 54 matched GPT/MBR pairs had identical capacities and Explorer labels. Free space differed by at most 196,608 bytes and also varied across repeated GPT formats. These results support using the same calculation for both styles on this sector layout. Tests beyond MBR addressing limits used GPT only.

### Capacity replay and follow-up

Of 708 attempts, 654 mounted and 54 failed during formatting. The first 501 cases included 22 below-target exFAT volumes. The 207 retests comprised 101 corrected inputs (88 exFAT, 13 FAT32), 64 small FAT32 combinations, three larger FAT32 probes, 37 automatic formats and two explicit Settings comparisons. Of those retests, 110 exFAT and 63 FAT32 formats succeeded and 34 FAT32 formats failed.

For a 59,637 MiB exFAT partition, Windows Settings displayed **Default (4 KB)** in the supplied screenshot. In the VM, omitting the allocation unit in PowerShell selected 128 KiB. Explicit 128 KiB produced the same capacity of 62,530,781,184 bytes. Explicit 4 KiB produced 62,471,012,352 bytes. The screenshot documents the Settings label only.

Of the 101 corrected inputs, 100 reached the byte target. The remaining exFAT case fell short by 1 MiB.

At a 1,000 GiB target and 512-byte exFAT allocation units, a partition of 1,032,064 MiB yielded 1,073,740,775,424 bytes. Including the two reserved FAT entries required one more MiB. A fresh test at 1,032,065 MiB returned exactly 1,073,741,824,000 bytes. Explorer changed from 999 GB to 0.97 TB.

[Format results](format-capacity.csv) retain the final input per explicit filesystem, target and allocation unit. Empty capacity fields indicate a rejected format. Automatic and Settings probes are excluded. All 518 accepted combinations reached the byte target. The calculator reproduced all 518 measured capacities and corresponding Explorer capacity labels. Of these, 494 labels matched the requested display. Eleven NTFS and ten exFAT cases at 64 MiB landed between displayed values due to whole-MiB input. Three exFAT combinations at 700 MiB required 704 MiB of data clusters.

The 1 TiB tests returned **1.00 TB** for 13 NTFS and 17 exFAT allocation sizes, plus the two separate [ReFS profiles](refs-capacity.csv). A five-format follow-up repeated both ReFS profiles at 1,048,576 MiB, exFAT at 1,049,603 MiB with 4 KiB clusters and both sides of the exFAT correction above.

### NTFS shrink

Windows build 26300.0 tested all 13 allocation sizes from 512 bytes to 2 MiB on a dynamic GPT VHDX with 512-byte logical and physical sectors. For each size, PowerShell formatted a new 1,024 MiB partition and requested successive partition lengths of 960, 959 and 898 MiB.

All 37 successful shrinks left exactly one cluster between partition length and formatted capacity. Replaying the measurements through the calculator reproduced every adjustment and capacity. With 2 MiB clusters, Windows accepted the first 64 MiB shrink but rejected the next 1 MiB shrink as an invalid parameter. That run stopped before the 898 MiB step. The calculator rounds the shrink amount down to a whole cluster when clusters exceed 1 MiB.

### NTFS expansion

On build 26300.0, each of the 13 allocation sizes started with an 896 MiB NTFS partition on a dynamic GPT VHDX with 512-byte logical and physical sectors. Windows accepted all 65 extensions. The 12 sizes through 1 MiB gained exactly the requested amount in all 60 cases.

| Extension sequence (MiB) | 64 | 1 | 1 | 63 | 1 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Capacity gain with 2 MiB clusters (MiB) | 64 | 2 | 0 | 64 | 0 |

With 2 MiB clusters, formatted capacity alone does not reveal whether the partition ends on a cluster boundary. The calculator rounds extensions up to a multiple of 2 MiB. Both pairs of odd extensions reached the predicted combined capacity.

## Large volumes

The [large-volume sweep](large-capacity.csv) extends the original 4 TiB matrix. Windows 11 build 22621 quick-formatted GPT partitions at the calculator's whole-MiB inputs. Each target used the suggested NTFS and exFAT units and both 4 and 64 KiB ReFS units. Tests captured capacity, fresh free bytes and the This PC capacity label.

All 20 direct formats at 8, 16, 32, 48 and 63 TiB matched the predicted capacity byte for byte. To exceed the [64 TB VHDX limit](https://learn.microsoft.com/windows-server/administration/performance-tuning/role/hyper-v-server/storage-io-performance), the guest used a 201 TiB thin Storage Spaces disk backed by one dynamic 64 GiB VHDX. NTFS (64 KiB) and exFAT (32 MiB) matched at 200 TiB. Each result used 512-byte logical sectors.

The sweep covered fresh formats only. Above 4 TiB the calculator marks untested configurations and resize results **Estimated**. Use the suggested allocation unit when formatting and check the limits of your formatter and OS.

- [NTFS](https://learn.microsoft.com/en-us/windows-server/storage/file-server/ntfs-overview) permits up to 2³² − 1 clusters on supported modern Windows versions. The one-cluster gap makes a 16 TiB capacity target too large for 4 KiB clusters. The suggested size steps up to 8 KiB. The largest supported 2 MiB clusters give an 8 PiB minus 2 MiB ceiling.
- [ReFS](https://learn.microsoft.com/en-us/windows-server/storage/refs/refs-overview) lists 35 PB. The model conservatively interprets this as 35 × 10¹⁵ bytes, rounded down to a whole 64 MiB step. Applying the observed step above the measured range is an assumption.
- [exFAT](https://learn.microsoft.com/en-us/windows/win32/fileio/exfat-specification#94-volume-size-limits) allows 2³² − 11 data clusters. At 32 MiB per cluster that is just under 128 PiB. This is a structural bound. The specification recommends at most 2²⁴ − 2 clusters (about 512 TiB with 32 MiB clusters). The tested Windows table alignment model may differ from other formatters.
- FAT32 uses the tested 32,768 MiB partition ceiling on Windows build 22621. At that partition size the VM returned 32,756 MiB of capacity with 32 KiB clusters. This is a formatter boundary, not a universal FAT32 limit.

Resize calculations enforce filesystem-wide capacity bounds. They cannot infer an existing allocation unit or the maximum adjustment accepted by a particular tool. NTFS shrink models a one-cluster gap using the selected allocation unit. Check tool-specific limits before applying any adjustment, particularly values above 4,294,967,295 MiB.

## Early NTFS observations

| Requested MiB | Reported size (bytes) | Reported free (bytes) |
| ---: | ---: | ---: |
| 1024001 | 1073742868480 | 1073601306624 |
| 1024136 | 1073884426240 | 1073742860288 |

Explorer showed 999 GB free of 0.97 TB for the first volume and 0.97 TB free of 0.97 TB for the second. The inferred 4 KiB gap relied on requested sizes. The pilot measured partition length directly.

### Shell comparison

The shell comparison used StrFormatByteSizeEx without elevation. The result
with flag 2 (truncate) matched the four supplied total/free labels on this build.
Flag 1 (round) returned 0.98 TB for all four. At 1,000 GiB minus one byte
truncation gave 999 GB, at 1,000 GiB it gave 0.97 TB. At 1 TiB minus one
byte it gave 0.99 TB and at 1 TiB it gave 1.00 TB.

### Windows build 26300.0

The GPT pilot used a quick NTFS format with 4 KiB clusters, a 16 MiB offset and 512-byte logical / 4,096-byte physical sectors. `New-Partition` requested 102,400 MiB. The VHDX occupied 104,857,600 bytes.

    PartitionBytes : 107374182400
    Size : 107374178304
    SizeRemaining : 107273678848

Gap 4,096 bytes. Used 100,499,456 bytes (95.84375 MiB).
In the first observation, the requested partition size exceeded free space by 141,565,952 bytes, including the inferred 4 KiB gap.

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

The largest dynamic image at fresh format occupied about 116 MiB. ReFS readback returned a blank filesystem and zero capacity at the same sizes, including a 100 GiB retry after refreshing the storage cache. Only the build 22621 guest supplied valid ReFS results.

## Free-space experiments

These historical tests targeted **free bytes**. Their partition sizes and resize allowances are not current recommendations.

### ReFS fresh formats

The first run applied NTFS allowances to GPT partitions with 4 KiB ReFS clusters. Every partition matched its requested length and every volume fell short of the free-space target.

| Target | Suggested MB | This PC Shell label |
| --- | ---: | --- |
| 100 GB | 102496 | 98.1 GB free of 100 GB |
| 250 GB | 256102 | 246 GB free of 250 GB |
| 500 GB | 512112 | 494 GB free of 500 GB |
| 1,000 GiB | 1024134 | 989 GB free of 0.97 TB |
| 1 TB | 1048712 | 0.98 TB free of 1.00 TB |
| 2 TB | 2097320 | 1.97 TB free of 2.00 TB |
| 4 TB | 4194536 | 3.96 TB free of 4.00 TB |

All seven volumes reported minimum sizes equal to their starting sizes. Each 64 MiB extension added about 32 MiB free. The largest image occupied 155,189,248 bytes.

Starting from the first matrix, the retry added the measured free-space
shortfall divided by 0.99, rounded up to whole MiB, plus 1 MiB. The 0.99
factor was a trial allowance for overhead growth. The 1 TiB retry still
fell short by 34,115,584 bytes, so a fresh format with another 64 MiB was
tested. The following inputs met or exceeded their free-byte targets.

| Target | Disk Management MB | This PC Shell label | NTFS model free-space label at the same input |
| --- | ---: | --- | --- |
| 100 GB | 104416 | 100 GB free of 101 GB | 101 GB |
| 250 GB | 259418 | 250 GB free of 253 GB | 253 GB |
| 500 GB | 517820 | 500 GB free of 505 GB | 505 GB |
| 1,000 GiB | 1035079 | 0.97 TB free of 0.98 TB | 0.98 TB |
| 1 TB | 1059885 | 1.00 TB free of 1.01 TB | 1.01 TB |
| 2 TB | 2118160 | 2.00 TB free of 2.01 TB | 2.01 TB |
| 4 TB | 4234377 | 4.00 TB free of 4.03 TB | 4.03 TB |

The NTFS column is a calculation. The ReFS labels came from the guest. At 1,000 GiB, Explorer switches to TB.

At 16 GiB raw, ReFS showed 14.6 GB
free with 4 KiB units and 14.7 GB with 64 KiB units. The respective inputs
17,792 and 17,728 MiB showed 16.0 GB free of 17.3 GB.

An earlier 1,059,869 MiB ReFS candidate assumed a constant 45 MiB gap.
The actual gap was 29 MiB. At 4 KiB, 1,059,839 MiB produced a volume of
1,059,776 MiB with less than 1 TiB free. The very next input produced
1,059,840 MiB of capacity and showed 1.00 TB free of 1.01 TB. The 64 KiB
format at 1,055,232 MiB showed 1.00 TB free of 1.00 TB. The latter is a
tested input, not a claim of minimum size.

In both ReFS profiles the inputs one MiB below the selected 700 MiB, 1 GiB,
8 GiB and 16 GiB inputs all missed their free-byte goals. The 64 MiB step
can give 1.04 GB free when targeting 1 GB. At 16 GiB the next smaller input
gave 15.9 GB free in both cases.

### exFAT fresh formats

Windows returned `Not Supported` on the first resize attempt. The baseline and corrected formats used matching default allocation units. All seven corrected inputs reached the free-byte target across 15 attempts including the resize probe.

| Target | Verified input MB | Allocation bytes | This PC free-space label |
| --- | ---: | ---: | --- |
| 100 GB | 102406 | 131072 | 100 GB |
| 250 GB | 256010 | 131072 | 250 GB |
| 500 GB | 512018 | 131072 | 500 GB |
| 1,000 GiB | 1024019 | 262144 | 0.97 TB |
| 1 TB | 1048589 | 524288 | 1.00 TB |
| 2 TB | 2097167 | 1048576 | 2.00 TB |
| 4 TB | 4194326 | 2097152 | 4.00 TB |

### FAT32 fresh formats

Six quick formats covered the baseline and corrected inputs for three targets.

| Target | Verified Disk Management MB | Allocation bytes | This PC free space |
| --- | ---: | ---: | --- |
| 8 GB | 8205 | 8192 | 8.00 GB |
| 16 GB | 16397 | 16384 | 16.0 GB |
| 31 GB | 31765 | 16384 | 31.0 GB |

### NTFS and ReFS resize

The guest tested three volumes per filesystem near 100 GiB, 500 GiB and 1 TiB with 4 KiB clusters. The original model used whole-MB partition size, available shrink space and exact free bytes.

NTFS completed a 64 MiB shrink, restore, and further 64 MiB extension
at each size. Five of nine free-byte predictions were exact. The other
four differed by 4,096 bytes. ReFS reported zero shrink space and the
calculator correctly flagged the proposed shrink in all three cases.
Each 64 MiB ReFS extension yielded 33,619,968 additional free bytes
(about 32 MiB), which was 33,488,896 bytes below the estimate.

### ReFS extensions

Fourteen fresh volumes used 4 KiB ReFS allocation units. The 1, 16, 128 and
1,024 MiB extensions were tested around both 100 GiB and 1 TiB. The
32, 96, 192, 256, 512 and 4,096 MiB extensions were tested around
100 GiB.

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

The first model used a 64 MiB extension for deficits up to 32 MiB. For larger deficits it rounded up to a 64 MiB boundary and added 64 MiB. It met targets of 1, 33, 65, 5,000 and 8,192 MiB but missed 12,288 MiB by 7.625 MiB. Raising the reserve to 128 MiB for deficits above 4,032 MiB gave these results on fresh 100 GiB-class volumes.

| Target free gain (MiB) | Recommended extension (MB) | Measured free gain (MiB) |
| ---: | ---: | ---: |
| 5000 | 5184 | 5120.03125 |
| 8192 | 8320 | 8255.984375 |
| 12288 | 12416 | 12344.0625 |

### Third-party exFAT resize

exfat-resize 2.1.2 used its Windows partition and filesystem operations
on 100 GB- and 1 TB-class exFAT volumes. Each 64 MiB shrink, restore
and extension changed the partition by exactly 64 MiB in the requested
direction and preserved a test file's SHA-256. For each operation, actual
free space ended one allocation unit below the simple prediction. This
was 128 KiB on the smaller volume and 512 KiB on the larger volume.

The follow-up added filesystem integrity checks.

Using exfat-resize 2.1.2 in the Windows 11 guest, the 100 GB-class
volume completed separate 1, 16 and 256 MiB shrink, restore and extend
cycles. The 1 TB-class volume completed a 1,024 MiB cycle. In all twelve
operations the partition changed by the requested amount, the sentinel
file retained its SHA-256, and read-only CHKDSK exited zero and reported
no problems. Eleven free-space changes matched the raw change exactly.
The 1 MiB restore on the smaller volume yielded 128 KiB less free space.

The largest observed shortfall informed the old 512 KiB reserve. PowerShell Direct disconnected after some detachments, requiring a guest restart. Cleanup verified removal of the test images, temporary tools, retired guest, OS and checkpoint disks, and saved credential.

## Local record index

Original log names under `.scratch/review/` for cross-checking the summaries.

- `capacity-followup.jsonl`
- `exfat-corrected.txt`
- `exfat-guest.txt`
- `exfat-resize-end-to-end.txt`
- `exfat-resize-integrity.txt`
- `fat32-baseline.txt`
- `fat32-corrected.txt`
- `ntfs-units.txt`
- `refs-corrected.txt`
- `refs-extension-end-to-end.txt`
- `refs-extension-matrix.txt`
- `refs-extension-revised.txt`
- `refs-guest.txt`
- `resize-comparison.jsonl`
- `unit-retest.jsonl`
- `units.jsonl`
- `windows-matrix.txt`

## References

- https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/create-partition-primary
- https://learn.microsoft.com/en-us/windows/win32/api/shlwapi/nf-shlwapi-strformatbytesizeex
- https://www.seagate.com/support/kb/storage-capacity-measurement-standards-194563en/
