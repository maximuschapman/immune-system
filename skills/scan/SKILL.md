---
name: scan
description: Check the whole project for bugs the antibodies recognise. Use when the user asks for an immune scan or whether known bugs are present.
---

# Scan

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/immune.mjs" scan`, adding a path if the user gave one.

Open each match and decide whether it is a real bug here. Report real ones first, in plain words, with file and line. List false alarms separately, and offer `immune.mjs disable <id>` for an antibody that does not suit this project. Do not fix anything unless asked.
