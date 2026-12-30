<p align="center">
  <img src="assets/social-preview.jpg" height="320" alt="">
</p>

# Windows Volume Calculator

<table>
  <tr>
    <td>Windows counts 1,024 MB per GB and 1,024 GB per TB, so you’d expect <strong>1,048,576 MB</strong> to give you a <strong>1.00 TB</strong> volume. Format that partition as NTFS in Disk Management and <strong>This PC</strong> can show <strong>0.99 TB</strong> instead.</td>
    <td><img src="https://media.giphy.com/media/2Faz1t19ZifKOLqZG/giphy.gif" alt="Picard facepalms" width="200"></td>
  </tr>
  <tr>
    <td>Windows Volume Calculator uses the filesystem and allocation unit size to account for overhead and determine the partition size you need.</td>
    <td><img src="https://media.giphy.com/media/m2Q7FEc0bEr4I/giphy.gif" alt="Brent Rambo thumbs-up" width="200"></td>
  </tr>
</table>

## Operations

Choose a filesystem and enter your target capacity in MB, GB, TB or PB. Copy the result into Disk Management or your partitioning tool.

| Operation      | What to enter                                                                                                        | Result in MB         |
| -------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Create         | The allocation unit size you’ll use when formatting                                                                  | Total partition size |
| Shrink (NTFS)  | Existing allocation unit size and the first two values from **Shrink Volume**                                         | Amount to remove     |
| Shrink (exFAT) | Formatted capacity and shrink limit from your third-party tool, rounded down to whole MB                             | Amount to remove     |
| Expand         | Current capacity in bytes, MB, GB, TB or PB. For best precision, use the byte count under **Properties → Capacity**. | Amount to add        |

## Calculation

The calculator works in whole bytes and selects the smallest supported partition size that meets your target. The resulting capacity can slightly exceed the target and still display the requested size in Windows.

| Filesystem | Target capacity for new volumes | Sizing method                                                                                  |
| ---------- | ------------------------------- | ---------------------------------------------------------------------------------------------- |
| NTFS       | 64 MB to just under 8 PB        | Rounds the target up to a whole cluster, adds one cluster, then rounds up to whole MB.         |
| ReFS       | 1.75 GB to about 31.08 PB       | Rounds up to a multiple of 64 MB for creation and expansion.                                   |
| exFAT      | 64 MB to just under 128 PB      | Recalculates the allocation table size and data alignment until the partition size stabilises. |
| FAT32      | 64–32,756 MB                    | Accounts for both allocation tables and data alignment. Only creation is supported.            |

NTFS and exFAT limit the number of allocation units per volume. Smaller units therefore reduce the maximum capacity. Above 4 TB, **Estimated** marks configurations outside the tested range.

When resizing, the calculator rounds down for shrink and up for expansion to keep capacity at or above the target. For NTFS, select the existing allocation unit size for both operations. Check it in PowerShell with `(Get-Volume -DriveLetter D).AllocationUnitSize` in bytes. Expansion uses the current formatted capacity directly.

[Developer notes](DEVELOPERS.md) · [Background credits](docs/image-credits.md)
