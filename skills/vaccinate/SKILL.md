---
name: vaccinate
description: Turn a bug that was just fixed into an antibody so it cannot come back. Use right after fixing a bug that other code could repeat, or when the user says vaccinate, never again, or stop this happening again.
---

# Vaccinate

Make one antibody from a bug that has really been fixed.

1. Find the cause in the fix: read the diff, or `git show` the fixing commit. If you cannot say in one sentence what code shape caused it, stop and tell the user this bug does not suit an antibody.
2. Write the antibody to a temporary JSON file. Use generic, made-up names everywhere (`order`, `user`), never names from this project.

```json
{
  "id": "async-foreach-not-awaited",
  "title": "forEach does not wait for async work",
  "severity": "block",
  "files": [".js", ".ts"],
  "pattern": "\\.forEach\\(\\s*async\\b",
  "why": "One sentence on what goes wrong.",
  "fix": "One sentence on what to write instead.",
  "examples": { "bad": ["code it must catch"], "good": ["the fixed code it must allow"] }
}
```

   Optional: `flags` (i, m, s) and `unless`, a second pattern that makes the file safe if present anywhere in it.
   Use `block` only when the match is nearly always a bug. Otherwise use `warn`.
3. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/immune.mjs" add <file>`. It refuses antibodies that miss their bad example, catch their good one, or run too slowly.
4. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/immune.mjs" scan`. Real matches elsewhere are the same bug waiting to happen: list them for the user. If good code matches, tighten the pattern and add that code as another good example.
5. Tell the user what it now catches and where else it found it.
