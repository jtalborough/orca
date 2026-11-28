import { launches, type Selection, type Source } from './protocol'

const agent = document.querySelector<HTMLSelectElement>('#agent')!
const files = document.getElementById('files')!
const notice = document.getElementById('notice')!
const rows = document.querySelector<HTMLTemplateElement>('#file-row')!
const form = document.querySelector<HTMLTemplateElement>('#edit-form')!
const sections = document.querySelectorAll<HTMLButtonElement>('nav button')
type Draft = { original: string; text: string; digest: string; saving: boolean; message: string }
const drafts = new Map<string, Draft>()
let workspaceId: string | null = null
let sources: Source[] = []
let category = 'Instructions'
let opened: { button: HTMLButtonElement; editor: HTMLElement } | null = null
let scanGeneration = 0

for (const name of launches) {
  agent.add(new Option(name, name))
}

function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

function collapse() {
  if (!opened) {
    return
  }
  opened.button.setAttribute('aria-expanded', 'false')
  opened.editor.hidden = true
  opened.editor.replaceChildren()
  opened = null
}

async function expand(file: Source, button: HTMLButtonElement, editor: HTMLElement) {
  const close = opened?.button === button
  collapse()
  if (close || !workspaceId) {
    return
  }
  const row = { button, editor }
  opened = row
  button.setAttribute('aria-expanded', 'true')
  editor.hidden = false
  editor.textContent = 'Opening…'
  const selection: Selection = { workspaceId, entry: file.entry, target: file.target }
  const key = JSON.stringify([workspaceId, file.target])
  try {
    let draft = drafts.get(key)
    if (!draft) {
      const { text, digest } = await orca.plugin.request('context.read', selection)
      if (opened !== row) {
        return
      }
      draft = { original: text, text, digest, saving: false, message: '' }
    }
    showEditor(row.editor, file, selection, key, draft)
  } catch (error) {
    if (opened === row) {
      editor.textContent = errorText(error)
    }
  }
}

function showEditor(
  editor: HTMLElement,
  file: Source,
  selection: Selection,
  key: string,
  draft: Draft
) {
  editor.replaceChildren(form.content.cloneNode(true))
  const area = editor.querySelector('textarea')!
  const save = editor.querySelector<HTMLButtonElement>('.save')!
  const discard = editor.querySelector<HTMLButtonElement>('.discard')!
  const status = editor.querySelector<HTMLElement>('.status')!
  area.setAttribute('aria-label', `Edit ${file.name}`)
  area.value = draft.text

  function update() {
    const dirty = draft.text !== draft.original
    area.readOnly = draft.saving
    save.disabled = draft.saving || !dirty
    discard.hidden = !dirty
    discard.disabled = draft.saving
    status.textContent = draft.saving ? 'Saving…' : draft.message
  }
  area.oninput = () => {
    draft.text =
      draft.original.includes('\r\n') && !/(?<!\r)\n/.test(draft.original)
        ? area.value.replaceAll('\n', '\r\n')
        : area.value
    draft.message = ''
    if (draft.text !== draft.original) {
      drafts.set(key, draft)
    } else {
      drafts.delete(key)
    }
    update()
  }
  discard.onclick = () => {
    drafts.delete(key)
    const button = opened?.button
    collapse()
    button?.focus({ preventScroll: true })
  }
  save.onclick = async () => {
    if (draft.saving || draft.text === draft.original) {
      return
    }
    draft.saving = true
    update()
    try {
      const saved = await orca.plugin.request('context.save', {
        ...selection,
        text: draft.text,
        digest: draft.digest
      })
      draft.original = saved.text
      draft.digest = saved.digest
      draft.message = 'Saved'
      drafts.delete(key)
    } catch (error) {
      draft.message = errorText(error)
    } finally {
      draft.saving = false
      if (area.isConnected) {
        update()
      } else if (opened?.editor.dataset.key === key) {
        showEditor(opened.editor, file, selection, key, draft)
      }
    }
  }
  area.onkeydown = (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
      event.preventDefault()
      save.click()
    }
  }
  update()
}

function listFiles() {
  collapse()
  const fragment = document.createDocumentFragment()
  const seen = new Set<string>()
  for (const file of sources) {
    if (
      file.kind !== category ||
      !file.launches.some((name) => name === agent.value) ||
      seen.has(file.target)
    ) {
      continue
    }
    seen.add(file.target)
    const contents = document.importNode(rows.content, true)
    const button = contents.querySelector<HTMLButtonElement>('.file')!
    const editor = contents.querySelector<HTMLElement>('.editor')!
    editor.dataset.key = JSON.stringify([workspaceId, file.target])
    button.title = file.entry
    contents.querySelector('.name')!.textContent = file.name
    contents.querySelector('.scope')!.textContent =
      file.scope === 'User' ? 'All workspaces' : 'This workspace'
    button.onclick = () => void expand(file, button, editor)
    fragment.append(contents)
  }
  files.replaceChildren(fragment)
  if (workspaceId) {
    notice.textContent = seen.size ? '' : `No ${category.toLowerCase()} found for ${agent.value}.`
  }
}

async function scan() {
  const id = workspaceId
  const generation = ++scanGeneration
  sources = []
  listFiles()
  notice.textContent = id ? 'Reading files…' : 'Select a workspace in Orca.'
  if (!id) {
    return
  }
  try {
    const catalog = await orca.plugin.request('context.scan', { workspaceId: id })
    if (generation !== scanGeneration) {
      return
    }
    sources = catalog.sources
    listFiles()
  } catch (error) {
    if (generation === scanGeneration) {
      notice.textContent = errorText(error)
    }
  }
}

for (const tab of sections) {
  tab.onclick = () => {
    if (category === tab.textContent) {
      return
    }
    category = tab.textContent
    for (const item of sections) {
      item.setAttribute('aria-pressed', String(item === tab))
    }
    listFiles()
  }
}
agent.onchange = listFiles
document.getElementById('refresh')!.onclick = () => void scan()
orca.on('workspace.changed', ({ context }) => {
  const id = context?.workspaceId ?? null
  document.getElementById('workspace')!.textContent = context?.displayName || 'Context'
  if (id === workspaceId && (id || notice.textContent)) {
    return
  }
  workspaceId = id
  void scan()
})
