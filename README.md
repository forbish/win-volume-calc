<p align="center">
  <img src="assets/social-preview.jpg" width="320" alt="">
</p>

# Windows Volume Calculator

In Windows, 1 GB is 1,024 MB and 1 TB is 1,024 GB. You might expect **1,024 × 1,024 = 1,048,576 MB** to give you a **1.00 TB** volume. Yet after you enter that size in Disk Management and format the partition as NTFS, **This PC** may show **0.99 TB**.

Windows Volume Calculator accounts for filesystem overhead and allocation unit size to give you the value to enter for the formatted capacity you want.

## Operations

Choose a filesystem and enter your target capacity in MB, GB, TB or PB. Copy the result into Disk Management or your partitioning tool.

| Operation | What to enter | Result in MB |
| --- | --- | --- |
| Create | The allocation unit size you’ll use when formatting | Total partition size |
| Shrink (NTFS) | **Total size before shrink** and **Available shrink space** from **Shrink Volume** | Amount to remove |
| Shrink (exFAT) | Formatted capacity and shrink limit from your third-party tool, rounded down to whole MB | Amount to remove |
| Expand | Current capacity in bytes, MB, GB, TB or PB. For best precision, use the byte count under **Properties → Capacity**. | Amount to add |

## Calculation

The calculator works in whole bytes and selects the smallest supported partition size that meets your target. The resulting capacity can slightly exceed the target and still display the requested size in Windows.

| Filesystem | Target capacity for new volumes | Sizing method |
| --- | --- | --- |
| NTFS | 64 MB to just under 8 PB | Rounds the target up to a whole cluster, adds one cluster, then rounds up to whole MB. |
| ReFS | 1.75 GB to about 31.08 PB | Rounds up to a multiple of 64 MB for creation and expansion. |
| exFAT | 64 MB to just under 128 PB | Recalculates the allocation table size and data alignment until the partition size stabilises. |
| FAT32 | 64–32,756 MB | Accounts for both allocation tables and data alignment. Only creation is supported. |

Smaller allocation units can lower the maximum capacity. Windows versions, partition layouts and formatting tools can impose [additional limits](docs/measurements.md#large-volumes). Above 4 TB, **Estimated** identifies combinations outside the [large-volume tests](docs/large-capacity.csv).

When resizing a volume, the calculator rounds down for shrink and up for expansion to keep the resulting capacity at or above the target. For NTFS, it assumes the formatted capacity is 4 KB smaller than the partition size reported by **Shrink Volume**.

The **This PC** preview estimates free space independently of the result in MB. After a shrink, the remaining shrinkable space gives a lower bound on free space. For expansion, the preview shows a freshly formatted volume as an example.

See the [measurement notes](docs/measurements.md), [format capacity tests](docs/format-capacity.csv), [allocation unit results](docs/allocation.csv) and [ReFS capacity results](docs/refs-capacity.csv).

[Developer notes](DEVELOPERS.md) · [Background credits](docs/image-credits.md)
