import { createHash, randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { access, open, realpath, rename, rm, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import type { OrcaWorkerApi } from 'orca/worker'
import { discover, inside } from './discovery'
import type { Location, Selection } from './protocol'

const maxBytes = 128 * 1024

async function readDocument(target: string) {
  const handle = await open(
    target,
    constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | constants.O_NONBLOCK
  )
  try {
    const info = await handle.stat()
    if (!info.isFile() || info.size > maxBytes) {
      throw new Error('Preview supports Markdown files up to 128 KiB.')
    }
    const data = await handle.readFile()
    if (data.length > maxBytes || data.includes(0)) {
      throw new Error('This file is outside the editable text limit.')
    }
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(data)
    return { text, digest: createHash('sha256').update(data).digest('hex'), mode: info.mode }
  } finally {
    await handle.close()
  }
}

export default function activate(orca: OrcaWorkerApi) {
  const saving = new Set<string>()
  async function scan(input: Location) {
    const { workspaces } = await orca.host.call('workspace.list')
    const ws = workspaces.find((row) => row.id === input.workspaceId)
    if (
      !ws ||
      (ws.hostId && ws.hostId !== 'local') ||
      /^\\\\(?:wsl\$|wsl\.localhost)\\/i.test(ws.path)
    ) {
      throw new Error('Select a local workspace to inspect its files.')
    }
    return {
      name: ws.name,
      root: await realpath(ws.path),
      ...(await discover(ws.path, input.folder, homedir()))
    }
  }
  async function select(input: Selection) {
    const catalog = await scan(input)
    const file = catalog.sources.find((s) => s.entry === input.entry && s.target === input.target)
    if (!file) {
      throw new Error('This source moved. Refresh the panel before continuing.')
    }
    return { root: catalog.root, target: file.target }
  }
  orca.panels.handle('context.scan', async (input) => {
    const { name, folder, sources } = await scan(input)
    return { name, folder, sources }
  })
  orca.panels.handle('context.read', async (input) => {
    const { root, target } = await select(input)
    const { text, digest } = await readDocument(target)
    return { text, digest, native: inside(root, target) }
  })
  orca.panels.handle('context.open', async (input) => {
    const { root, target } = await select(input)
    if (!inside(root, target)) {
      throw new Error('This source belongs outside the selected workspace. Use Edit here.')
    }
    return orca.host.call('editor.open', {
      workspaceId: input.workspaceId,
      path: relative(root, target)
    })
  })
  orca.panels.handle('context.save', async (input) => {
    if (typeof input.text !== 'string' || Buffer.byteLength(input.text) > maxBytes) {
      throw new Error('Edits must fit within 128 KiB.')
    }
    const { root, target } = await select(input)
    if (saving.has(target)) {
      throw new Error('Another save is in progress.')
    }
    saving.add(target)
    const temp = join(dirname(target), `.context-${randomUUID()}.tmp`)
    try {
      await access(target, constants.W_OK)
      const original = await readDocument(target)
      if (original.digest !== input.digest) {
        throw new Error('The source changed on disk. Copy your draft and reload before saving.')
      }
      if ((await stat(target)).nlink > 1) {
        throw new Error('Use the source editor to edit a hard-linked file.')
      }
      const handle = await open(temp, 'wx', 0o600)
      try {
        await handle.writeFile(input.text, 'utf8')
        await handle.chmod(original.mode & 0o777)
        await handle.sync()
      } finally {
        await handle.close()
      }
      if (
        (await realpath(input.entry)) !== target ||
        (await readDocument(target)).digest !== input.digest
      ) {
        throw new Error('Source changed during save. Reload before saving.')
      }
      await rename(temp, target)
      return {
        text: input.text,
        digest: createHash('sha256').update(input.text).digest('hex'),
        native: inside(root, target)
      }
    } finally {
      saving.delete(target)
      await rm(temp, { force: true })
    }
  })
}
