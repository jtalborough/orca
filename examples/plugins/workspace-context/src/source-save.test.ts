import { lstat, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { assert, mockHost, mountWorker, test } from 'orca/testing'
import * as workerModule from './worker'

test('a save through an instruction link preserves the link and rejects a stale draft', async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'context-save-')))
  const target = join(root, 'policy.md')
  const entry = join(root, 'AGENTS.md')
  const location = { workspaceId: 'folder:example', folder: '.' }
  try {
    await writeFile(target, 'Before\n')
    await symlink(target, entry, 'file')
    const host = mockHost({
      capabilities: ['workspace:read'],
      results: {
        'workspace.list': {
          workspaces: [
            {
              id: location.workspaceId,
              kind: 'folder',
              name: 'Example',
              path: root,
              branch: null,
              hostId: null
            }
          ],
          truncated: false
        }
      }
    })
    const worker = await mountWorker(workerModule, { host })
    try {
      const source = { ...location, entry, target }
      const draft = await worker.request('context.read', source)
      assert.equal(draft.text, 'Before\n')
      await worker.request('context.save', { ...source, digest: draft.digest, text: 'After\n' })
      assert.ok((await lstat(entry)).isSymbolicLink())
      assert.equal(await readFile(target, 'utf8'), 'After\n')
      await assert.rejects(
        worker.request('context.save', { ...source, digest: draft.digest, text: 'Stale' }),
        /changed on disk/
      )
      assert.equal(await readFile(target, 'utf8'), 'After\n')
    } finally {
      await worker.deactivate()
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
