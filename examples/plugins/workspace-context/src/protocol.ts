export const launches = [
  'Claude Code',
  'Codex CLI',
  'Codex in Orca',
  'Gemini CLI',
  'Grok Build',
  'Hermes'
] as const
export type Launch = (typeof launches)[number]
export type Source = {
  entry: string
  target: string
  name: string
  kind: 'Instructions' | 'Skills'
  scope: 'User' | 'Project'
  reason: string
  launches: Launch[]
}
export type Location = { workspaceId: string; folder: string }
export type Selection = Location & { entry: string; target: string }
export type Catalog = { name: string; folder: string; sources: Source[] }
export type Preview = { text: string; native: boolean; digest: string }
declare module 'orca' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- plugin request declaration merging
  interface PluginRequests {
    'context.scan': { input: Location; output: Catalog }
    'context.read': { input: Selection; output: Preview }
    'context.open': { input: Selection; output: { opened: true } }
    'context.save': { input: Selection & { digest: string; text: string }; output: Preview }
  }
}
