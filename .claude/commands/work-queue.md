---
description: Work through the ready issues in issues/ by priority, one at a time
argument-hint: "[how many issues]"
---
1. Run `node issues/update.mjs`. If it reports an error, fix the issue files first.
2. For each `in-progress` issue, check its source document and `git log`. If the work is finished and
   pushed, set it to `done` and run the script again. Otherwise tell the user and stop: someone else is
   writing in this checkout.
3. Take the `ready` issue with the highest priority (the script lists it first), start an issue-worker subagent with its file path and wait
   for it to finish. Never run two at once.
4. Run the script again and repeat from step 3 until nothing is `ready`, or after
   the number of issues given here, if any: $ARGUMENTS. Stop early if a worker left
   uncommitted files behind.
5. Report what was done, what failed and what is still blocked.

Don't implement anything yourself.
