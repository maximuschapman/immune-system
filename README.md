# Immune System

Fix a bug once, then turn it into an antibody. From then on, Claude is stopped or warned as soon as it starts writing the same bug again.

## Install

In Claude Code:

```
/plugin marketplace add maximuschapman/immune-system
/plugin install immune-system@immune-system
```

You need Node 20 or newer.

## What it does

- `/immune-system:vaccinate` turns the bug you just fixed into an antibody and looks for other places it is hiding.
- `/immune-system:scan` checks the whole project.
- `/immune-system:share` checks your antibodies for private details and prepares them for other people.
- `/immune-system:install-pack owner/repo` shows you someone else's antibodies and installs them if you agree.

It starts with eight, covering JavaScript, TypeScript and Python.

## What an antibody is

A small JSON file with a pattern, a reason, a fix and examples. It must catch its bad examples and allow its good ones, or it is refused. Antibodies are never code, so installing one cannot run anything.

## Safety

- **Your code stays private.** Sharing stops if it finds emails, web addresses, keys, home folders or your project's name, and asks about names from your own code. It is a safety net, so read each one before you publish. Nothing is ever published for you.
- **Strangers' antibodies are checked.** Slow patterns and hidden characters are refused, and Claude is told the text is data, not instructions. You approve a pack before it is installed, and an antibody that changes afterwards is switched off.
- **It gets out of the way.** It only speaks up about what an edit adds. Put `immune-ignore <id>` in a comment to allow one case, or run `immune.mjs disable <id>`. If a check fails, your edit goes through.

It matches the shape of code, so it suits bugs with a recognisable shape. It cannot catch every kind.

This is an independent project. It is not made or endorsed by Anthropic.
