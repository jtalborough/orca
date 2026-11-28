# Workspace Context

Open **Context** in Orca’s right sidebar to inspect instruction files and skill definitions for the selected local workspace. Choose a launch environment and an optional comparison. Set **Launch folder** to a relative subfolder to inspect its directory chain. Select a source to see its physical file and the entry paths that point to it.

**Open in editor** opens a workspace source in Orca’s normal editor. **Edit here** also works for a user-level source outside the workspace. It saves the resolved file, preserves the link, and checks the previous content before replacing it. Refresh after changing files in another editor.

## Run the demo

From this directory, run the following in a terminal connected to Orca.

```sh
orca plugin dev load .
orca plugin open local.workspace-context --panel context
```

The first command prints the development-folder grant and the approval command when consent is needed. Workspace Context runs a Node worker under your account. It uses workspace read access to locate the workspace and workspace write access to open files in the editor.

For a small walkthrough, select a local project that contains an AGENTS.md, choose Codex CLI, compare with Claude Code, and open the shared file. Switch to Skills and filter by a skill’s directory name. On a disposable copy, edit a source, save, go back and reopen it.

## What the demo inspects

The default local homes and workspace directories for Claude Code, Codex CLI, Codex in Orca, Gemini CLI, Grok Build and Hermes. It compares files found on disk. Runtime installation, skill enablement, trust, plugin catalogs, host-injected prompts, conditional rules and session reads require separate evidence. The two Codex choices use the same filesystem lookup. Hermes uses the default local profile. Remote and container filesystems, custom profile homes, imported instructions and Git ancestors above the selected workspace are outside this demo.

Inline edits support UTF-8 Markdown up to 14,000 characters. The preview shows the first 7,000 characters of files up to 128 KiB. For workspace files, the native editor also handles longer documents.

```sh
orca plugin validate . --json
orca plugin test . --json
orca plugin check . --json
```
