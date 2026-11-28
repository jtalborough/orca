import type { Launch, Source } from './protocol'

export function compareSources(
  sources: Source[],
  current: Launch,
  compare: string,
  section: Source['kind'],
  needle: string
) {
  const groups = new Map<string, Source[]>()
  for (const s of sources) {
    if (s.kind !== section) {
      continue
    }
    const group = groups.get(s.target) ?? []
    group.push(s)
    groups.set(s.target, group)
  }
  return Array.from(groups.values()).flatMap((group) => {
    const primary = group.find((s) => s.launches.includes(current))
    const secondary = group.find((s) => s.launches.some((l) => l === compare))
    const file = primary ?? secondary
    if (!file || !group.some((s) => `${s.name} ${s.entry}`.toLowerCase().includes(needle))) {
      return []
    }
    let label = `${file.scope} · ${file.reason}`
    if (compare !== 'Off') {
      label = primary && secondary ? 'Shared by both' : `${primary ? current : compare} only`
    }
    return [{ file, label }]
  })
}
