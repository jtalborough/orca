import { resolve } from 'node:path'
import { defineCheck } from 'orca/testing'

const workspaceId = 'folder:context-demo'
const workspace = {
  id: workspaceId,
  kind: 'folder',
  name: 'Demo workspace',
  path: resolve('.'),
  branch: null,
  hostId: null
}
export default defineCheck({
  empty: {},
  workspace: {
    capabilities: ['workspace:read', 'workspace:write'],
    results: { 'workspace.list': { workspaces: [workspace], truncated: false } },
    events: [
      {
        event: 'workspace.changed',
        payload: {
          context: { workspaceId, branch: '', displayName: workspace.name, terminals: [] }
        }
      }
    ]
  }
})
