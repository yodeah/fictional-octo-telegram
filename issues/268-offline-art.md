---
title: Shrink the offline download by re-encoding large paintings
status: done
depends_on: []
priority: 6.7
tokens: 6k
tags: [done]
source: docs/performance.md
---

Use the [performance baseline and comparison procedure](../docs/performance.md).

Start with the largest JPEGs in the generated offline list. Test a new encoding against the originals at phone and desktop sizes and preserve the original artwork. Check the asset references, offline install and upgrade from the previous build.

Save at least 2 MB in the offline file list. Record file sizes and install time and check the paintings for lost detail.

Record the paired runs and the decision in the performance table. Follow the repository checks for the change.

## Result, 2026-12-29

The 74 paintings in `art/chronicle`, `art/crossing`, `art/guide` and `art/stages` now have WebP copies, which the
game loads. The JPEG originals stay beside them, unchanged and out of the build. The item and sutler paintings are
as they were. The copies were made with headless Chrome's canvas encoder (`OffscreenCanvas.convertToBlob`,
`image/webp`, quality 0.88) from the decoded originals. To redo one after changing its JPEG, encode it the same way.

| Offline list | Files | Bytes | JPEG | WebP |
| --- | ---: | ---: | ---: | ---: |
| Parent `cd75030` | 392 | 17,704,893 | 337 files, 15,688,725 | none |
| Candidate | 392 | 13,724,282 | 265 files, 5,969,926 | 72 files, 5,738,072 |

That is 3,980,611 bytes less. Two of the 74 paintings are not used by any screen, so 72 ship.

Install time, from opening the page with an empty profile until the worker is active, over a server paced to
10 Mbit/s: parent 17.11, 17.07, 17.05 s; candidate 13.14, 13.17, 13.12 s. Median 17.07 → 13.14 s.

Quality against the decoded originals: PSNR 35.9 dB at worst, 39.0 dB median over the 74 files. Full-size crops of
the gate, the matchup portraits and the street show no lost detail. The menu, Workshop and Encyclopedia were checked
at phone and desktop sizes.

Upgrade from the parent's worker: the new cache replaced the old one, and with the server gone all 337 pictures
decoded and every image on the menu and Encyclopedia rendered.
