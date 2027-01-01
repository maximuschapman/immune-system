---
name: share
description: Prepare this project's antibodies for sharing with other people, after checking them for private details.
disable-model-invocation: true
---

# Share

1. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/immune.mjs" share`, with ids if the user named some.
2. Rewrite anything marked STOP or CHECK with made-up names, `add` it again and rerun. The check is a safety net and can miss things, so also read every example yourself for business details.
3. Show the user the full text of each antibody in `.immune/outbox`. Use `--reviewed` only after they have read it and said yes.
4. Nothing is published by this command. Ask which public repo to use, and push or open a pull request only after a clear yes. The files go in an `antibodies/` folder.
