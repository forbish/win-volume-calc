<p align="center">
  <img src="assets/social-preview.jpg" width="320" alt="">
</p>

# Windows Volume Calculator

Provides an adjusted value in megabytes for disk partitioning by accounting for filesystem overhead, allowing creation of volumes of exact sizes.

For example, **1,048,577 MB** creates an NTFS volume that displays **1.00 TB** in This PC with the default 4 KB allocation unit. The target is formatted capacity. Free space varies with filesystem metadata and stored data.

## Operations

Enter the target capacity in MB, GB, TB or PB. Copy the result into the corresponding field in Disk Management or your partitioning tool.

| Operation | Required inputs | Result in MB |
| --- | --- | --- |
| Create | Filesystem and allocation unit size | Total partition size |
| Shrink | Total size before shrink and available shrink space | Amount to remove |
| Expand | Current capacity in bytes, MB, GB, TB or PB | Amount to add |

For NTFS shrink, use the first two readings from **Shrink Volume**. For expansion, the byte count from **Properties → Capacity** avoids rounding in the current size. For exFAT shrink, use the formatted capacity in whole MB and the shrink limit from your third-party resize tool. Round fractional MB down.

## Calculation

All sizing arithmetic uses integer bytes. Disk Management labels 2²⁰ bytes as MB. The calculator targets the smallest supported increment that meets or exceeds the requested capacity, so an exact display value can differ from the underlying byte count.

| Filesystem | Create target range | Capacity model |
| --- | --- | --- |
| NTFS | 64 MB to just under 8 PiB | Round the target up to a whole cluster, add one cluster, then round up to whole MiB. |
| ReFS | 1.75 GB to about 31.08 PiB | Round up to a 64 MiB boundary. Expansion uses the same increment. Shrink is unavailable. |
| exFAT | 64 MB to just under 128 PiB | Recalculate allocation table size and data alignment until the partition size stabilises. |
| FAT32 | 64–32,756 MB | Account for both allocation tables and alignment. Create only. |

Above 4 TB, **Estimated** marks combinations outside the [large-volume tests](docs/large-capacity.csv). The calculator labels binary units as Windows does (1 PB = 1,024 TB). Use the selected allocation unit when formatting. Smaller units reduce the maximum capacity, and Windows tools, partition layouts and OS versions can impose lower limits. See [limits and assumptions](docs/measurements.md#large-volumes).

For an existing volume, the result is the capacity delta rounded **down** for shrink and **up** for expansion. NTFS shrink assumes a 4 KiB gap between partition size and formatted capacity. The calculator rejects shrink requests above the reported limit.

The This PC preview estimates free space separately. For shrink it uses the remaining shrinkable space as a lower bound. For expansion it illustrates a freshly formatted volume. Neither estimate affects the MB result.

See the [measurement notes](docs/measurements.md), [format capacity tests](docs/format-capacity.csv), [allocation unit results](docs/allocation.csv) and [ReFS capacity results](docs/refs-capacity.csv).

[Developer notes](DEVELOPERS.md) · [Background credits](docs/image-credits.md)
