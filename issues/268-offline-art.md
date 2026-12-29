---
title: Shrink the offline download by re-encoding large paintings
status: open
depends_on: []
priority: 6.7
tokens: 6k
tags: [open-issue, ready]
source: docs/performance.md
---

Use the [performance baseline and comparison procedure](../docs/performance.md).

Start with the largest JPEGs in the generated offline list. Test a new encoding against the originals at phone and desktop sizes and preserve the original artwork. Check the asset references, offline install and upgrade from the previous build.

Save at least 2 MB in the offline file list. Record file sizes and install time and check the paintings for lost detail.

Record the paired runs and the decision in the performance table. Follow the repository checks for the change.
