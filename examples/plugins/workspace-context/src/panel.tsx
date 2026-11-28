import {
  atom,
  Button,
  Code,
  CodeView,
  EmptyState,
  Heading,
  IconButton,
  Input,
  List,
  ListItem,
  on,
  plugin,
  read,
  Row,
  Select,
  set,
  Stack,
  Text,
  Textarea,
  type PanelContext
} from 'orca'
import {
  launches,
  type Catalog,
  type Launch,
  type Location,
  type Preview,
  type Selection,
  type Source
} from './protocol'

import { compareSources } from './compare-sources'

const workspace = atom<string | null>(null)
const folder = atom('.')
const folderInput = atom('.')
const catalog = atom<Catalog | null>(null)
const launch = atom<Launch>('Claude Code')
const other = atom('Off')
const kind = atom<Source['kind']>('Instructions')
const filter = atom('')
const message = atom('')
const loading = atom(false)
const limit = atom(24)
type Document = { file: Source; location: Selection; preview: Preview; editing: boolean }
const document = atom<Document | null>(null)
const draft = atom('')
const saving = atom(false)
let scanNumber = 0,
  readNumber = 0

function fail(error: unknown) {
  set(message, error instanceof Error ? error.message : String(error))
}
function location(): Location | null {
  const workspaceId = read(workspace)
  return workspaceId ? { workspaceId, folder: read(folder) } : null
}
async function refresh() {
  const n = ++scanNumber,
    input = location()
  readNumber++
  if (!read(document)?.editing) {
    set(document, null)
  }
  set(catalog, null)
  set(message, '')
  set(loading, !!input)
  if (!input) {
    return
  }
  try {
    const result = await plugin.request('context.scan', input)
    if (n === scanNumber) {
      set(catalog, result)
    }
  } catch (error) {
    if (n === scanNumber) {
      fail(error)
    }
  } finally {
    if (n === scanNumber) {
      set(loading, false)
    }
  }
}
export function setup(ctx: PanelContext) {
  ctx.subscriptions.push(
    on('workspace.changed', ({ context }) => {
      const id = context?.workspaceId ?? null
      if (id === read(workspace)) {
        return
      }
      set(workspace, id)
      set(folder, '.')
      set(folderInput, '.')
      set(limit, 24)
      void refresh()
    })
  )
}
async function view(file: Source) {
  const input = location()
  if (!input) {
    return
  }
  const n = ++readNumber,
    selection = { ...input, entry: file.entry, target: file.target }
  set(document, null)
  set(message, '')
  set(loading, true)
  try {
    const preview = await plugin.request('context.read', selection)
    if (n === readNumber) {
      set(document, { file, location: selection, preview, editing: false })
    }
  } catch (error) {
    if (n === readNumber) {
      fail(error)
    }
  } finally {
    if (n === readNumber) {
      set(loading, false)
    }
  }
}
async function save(doc: Document) {
  if (read(saving)) {
    return
  }
  set(saving, true)
  set(message, '')
  try {
    const preview = await plugin.request('context.save', {
      ...doc.location,
      text: read(draft),
      digest: doc.preview.digest
    })
    if (read(workspace) === doc.location.workspaceId) {
      set(document, { ...doc, preview, editing: false })
    } else {
      set(document, null)
    }
    set(message, `Saved to ${doc.file.target}`)
  } catch (error) {
    fail(error)
  } finally {
    set(saving, false)
  }
}
function notify() {
  return read(message) ? <Text size="sm">{read(message)}</Text> : null
}

function SourceDetail({ doc }: { doc: Document }) {
  const { file, preview } = doc
  const aliases = (read(catalog)?.sources ?? []).filter((s) => s.target === file.target)
  if (!aliases.some((s) => s.entry === file.entry)) {
    aliases.push(file)
  }
  return (
    <Stack gap="md">
      <Heading>{file.name}</Heading>
      <Text muted>
        {file.scope} · {file.reason}
      </Text>
      <Stack gap="xs">
        <Text weight="semibold">Source file</Text>
        <Code block>{file.target}</Code>
      </Stack>
      {aliases.map((source) => (
        <Stack key={source.entry} gap="xs">
          <Text muted size="xs">
            {source.launches.join(', ')}
          </Text>
          <Code block>{source.entry}</Code>
        </Stack>
      ))}
      {doc.editing ? (
        <Stack gap="sm">
          <Textarea
            label="Markdown source"
            rows={14}
            value={read(draft)}
            maxLength={14000}
            disabled={read(saving)}
            onChange={(v) => set(draft, v)}
          />
          <Row>
            <Button
              variant="solid"
              disabled={read(saving) || read(draft) === preview.text}
              onPress={() => save(doc)}
            >
              Save source
            </Button>
            <Button
              disabled={read(saving)}
              onPress={() => {
                set(
                  document,
                  read(workspace) === doc.location.workspaceId ? { ...doc, editing: false } : null
                )
                set(message, '')
              }}
            >
              Discard draft
            </Button>
          </Row>
        </Stack>
      ) : (
        <Stack gap="sm">
          <Row wrap>
            <Button
              icon="edit"
              disabled={preview.text.length > 14000}
              onPress={() => {
                set(draft, preview.text)
                set(document, { ...doc, editing: true })
                set(message, '')
              }}
            >
              Edit here
            </Button>
            {preview.native ? (
              <Button
                icon="file"
                onPress={() => plugin.request('context.open', doc.location).catch(fail)}
              >
                Open in editor
              </Button>
            ) : null}
            <Button
              variant="ghost"
              onPress={() => {
                set(document, null)
                set(message, '')
              }}
            >
              Back to sources
            </Button>
          </Row>
          <CodeView
            label="Markdown preview"
            language="markdown"
            wrap
            maxHeight="md"
            code={preview.text.slice(0, 7000)}
          />
          {preview.text.length > 7000 ? (
            <Text muted>Showing the first 7,000 characters.</Text>
          ) : null}
        </Stack>
      )}
      {notify()}
    </Stack>
  )
}
export default function Panel() {
  const doc = read(document)
  if (doc) {
    return <SourceDetail doc={doc} />
  }
  const data = read(catalog),
    current = read(launch),
    compare = read(other),
    section = read(kind),
    needle = read(filter).toLowerCase().trim()
  const rows = compareSources(data?.sources ?? [], current, compare, section, needle)
  const applyFolder = () => {
    set(folder, read(folderInput).trim() || '.')
    set(limit, 24)
    void refresh()
  }
  return (
    <Stack gap="md">
      <Row justify="between">
        <Heading>{data?.name ?? 'Workspace context'}</Heading>
        <IconButton label="Refresh sources" icon="refresh" onPress={refresh} />
      </Row>
      <Row>
        <Input
          label="Launch folder"
          placeholder="."
          value={read(folderInput)}
          onChange={(v) => set(folderInput, v)}
          onSubmit={applyFolder}
        />
        <Button size="sm" onPress={applyFolder}>
          Apply
        </Button>
      </Row>
      <Select
        label="Launch environment"
        value={current}
        options={launches.map((value) => ({ value, label: value }))}
        onChange={(v) => {
          const next = launches.find((l) => l === v)
          if (next) {
            set(launch, next)
            if (next === read(other)) {
              set(other, 'Off')
            }
            set(limit, 24)
          }
        }}
      />
      <Select
        label="Compare with"
        value={compare}
        options={['Off', ...launches.filter((l) => l !== current)].map((value) => ({
          value,
          label: value
        }))}
        onChange={(v) => {
          set(other, v)
          set(limit, 24)
        }}
      />
      <Row>
        {(['Instructions', 'Skills'] as const).map((value) => (
          <Button
            key={value}
            variant={value === section ? 'solid' : 'ghost'}
            onPress={() => {
              set(kind, value)
              set(filter, '')
              set(limit, 24)
            }}
          >
            {value}
          </Button>
        ))}
      </Row>
      <Text muted size="xs">
        Default-profile files on disk · session loading unverified
      </Text>
      <Input
        label="Filter sources"
        labelHidden
        placeholder={`Filter ${section.toLowerCase()}`}
        type="search"
        value={read(filter)}
        onChange={(v) => {
          set(filter, v)
          set(limit, 24)
        }}
      />
      {notify()}
      {read(loading) ? (
        <Text muted>Reading sources…</Text>
      ) : !read(workspace) ? (
        <EmptyState title="Select a workspace" icon="folder" />
      ) : data ? (
        <Stack gap="sm">
          <Text muted size="xs">
            {rows.length} source{rows.length === 1 ? '' : 's'}
          </Text>
          {rows.length ? (
            <List label={section}>
              {rows.slice(0, read(limit)).map(({ file, label }) => (
                <ListItem
                  key={file.target}
                  title={file.name}
                  description={label}
                  icon={section === 'Skills' ? 'puzzle' : 'file-text'}
                  onPress={() => view(file)}
                />
              ))}
            </List>
          ) : (
            <EmptyState
              title="No matching sources"
              description="Try another folder, filter or launch environment."
            />
          )}
          {rows.length > read(limit) ? (
            <Button onPress={() => set(limit, read(limit) + 24)}>Show more</Button>
          ) : null}
        </Stack>
      ) : null}
    </Stack>
  )
}
