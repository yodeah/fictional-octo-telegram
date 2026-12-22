Work through open issues labelled agent-ready, oldest first.
For each one, start an issue-worker subagent and wait for it to finish
before starting the next. Never run two at once.
Afterwards, replace agent-ready with agent-done or agent-failed.
Don't implement anything yourself. Re-check the list after each issue
and stop when it's empty.
