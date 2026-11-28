# Workspace Context

Open **Context** in Orca’s right sidebar. It follows the selected local workspace. Choose an **Agent**, then **Instructions** or **Skills**. Click a file to expand its text directly under the filename. Type your changes and click **Save**, or press Command+S on macOS or Ctrl+S on Windows and Linux. Click the filename again to collapse it.

**This workspace** marks a project entry. **All workspaces** marks a user-level entry shared across workspaces. Hover over the filename to see its entry path. Saving updates the resolved file, preserves its symbolic link, and checks for changes made by another editor. Unsaved edits stay in memory while the panel is mounted, including when you collapse a file and reopen it.

## Run the demo

From this directory, run the following in a terminal connected to Orca.

```sh
orca plugin dev load .
orca plugin open local.workspace-context --panel context
```

The first command prints the development-folder grant and the approval command when consent is needed. Workspace Context runs a Node worker under your account. It uses workspace read access to follow the active workspace. The worker reads and saves Markdown files on disk.

## What the demo inspects

The default local homes and workspace directories for Claude Code, Codex CLI, Codex in Orca, Gemini CLI, Grok Build and Hermes. It lists files found on disk. Runtime installation, skill enablement, trust, plugin catalogs, host-injected prompts, conditional rules and session reads require separate evidence. The two Codex choices use the same filesystem lookup. Hermes uses the default local profile. Remote and container filesystems, custom profile homes, imported instructions and Git ancestors above the selected workspace are outside this demo.

The inline editor supports UTF-8 Markdown files up to 128 KiB.

```sh
orca plugin validate . --json
orca plugin test . --json
orca plugin check . --json
```
