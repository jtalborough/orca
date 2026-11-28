# Workspace Context

Open **Context** in Orca’s right sidebar. It follows the selected local workspace. Choose an **Agent**, then **Instructions** or **Skills**. Click a filename to open its source in Orca’s Markdown editor. It uses the same Markdown modes, tabs and save shortcut as the Files browser. Clicking the same source again selects its existing tab, including any unsaved edits.

**This workspace** marks a project entry. **All workspaces** marks a user-level entry shared across workspaces. Hover over a filename to see its entry path. Context follows symbolic links to the original Markdown file. If the source lives in another registered workspace, Orca shows its tab there. If several workspaces contain the source, Context prefers the current one, then the most specific one.

## Run the demo

From this directory, run the following in a terminal connected to Orca.

```sh
orca plugin dev load .
orca plugin open local.workspace-context --panel context
```

The first command prints the development-folder grant and the approval command when consent is needed. Workspace Context runs a Node worker under your account. Workspace read access locates local sources. Workspace write access opens their editor tabs and shows the owning workspace.

## What the demo inspects

The default local homes and workspace directories for Claude Code, Codex CLI, Codex in Orca, Gemini CLI, Grok Build and Hermes. It lists files found on disk. Runtime installation, skill enablement, trust, plugin catalogs, host-injected prompts, conditional rules and session reads require separate evidence. The two Codex choices use the same filesystem lookup. Hermes uses the default local profile. Remote and container filesystems, custom profile homes, imported instructions and Git ancestors above the selected workspace are outside this demo.

When no registered local workspace contains a shared source, the panel keeps it editable inline. This fallback supports UTF-8 Markdown up to 128 KiB, preserves symbolic links, and checks for conflicting changes before saving. Add the source folder to Orca to use the native Markdown editor for that file.

```sh
orca plugin validate . --json
orca plugin test . --json
orca plugin check . --json
```
