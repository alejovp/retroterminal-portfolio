# Subagent models

- Always pass `model` when launching a subagent; never let it inherit the session model.
- `haiku`: mechanical single-file edits whose full text is in the brief.
- `sonnet` (default): implementers, task reviews, re-reviews, builder checks, research.
- `opus`: the final whole-branch review; tasks touching auth, sessions, cookies or streaming;
  a retry after a `sonnet` run came back stuck or wrong.
- `fable`: not for subagents. Keep it for the main session on long, open-ended work,
  chosen by the owner with `/model fable`.
