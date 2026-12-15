/**
 * Host-side literature archive store under $DSH_HOME/literature-translation.
 * Follows the DSH convention of resolving the harness home via $DSH_HOME or ~/.dsh
 * (same rules as @deepseek-ai/dsh-home-paths), without inventing a new storage API.
 */

import { createHash, randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import {
  access,
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { deflateRawSync } from 'node:zlib'

const ROOT_DIR_NAME = 'literature-translation'
const ARCHIVES_DIR = 'archives'
const INDEX_FILE = 'index.json'

/**
 * Resolve DSH home the same way dsh-home-paths documents:
 * non-empty $DSH_HOME, else ~/.dsh.
 */
export function resolveDshHome(env = process.env) {
  const configured = typeof env.DSH_HOME === 'string' ? env.DSH_HOME.trim() : ''
  if (configured) return configured
  return join(homedir(), '.dsh')
}

export function libraryRoot(env = process.env) {
  return join(resolveDshHome(env), ROOT_DIR_NAME)
}

export function archivesRoot(env = process.env) {
  return join(libraryRoot(env), ARCHIVES_DIR)
}

export function archiveDir(hash, env = process.env) {
  return join(archivesRoot(env), sanitizeHash(hash))
}

export function sha256Hex(buffer) {
  return createHash('sha256').update(buffer).digest('hex')
}

export function sanitizeHash(hash) {
  const value = String(hash || '').trim().toLowerCase()
  if (!/^[a-f0-9]{64}$/.test(value)) {
    throw new Error('invalid_hash')
  }
  return value
}

async function ensureDir(path) {
  await mkdir(path, { recursive: true, mode: 0o700 })
}

async function pathExists(path) {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

async function readJson(path, fallback = null) {
  try {
    const raw = await readFile(path, 'utf8')
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

async function writeJsonAtomic(path, value) {
  await ensureDir(dirname(path))
  const tmp = `${path}.${process.pid}.${Date.now()}.tmp`
  await writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 })
  await rename(tmp, path)
}

export async function ensureLibrary(env = process.env) {
  const root = libraryRoot(env)
  await ensureDir(root)
  await ensureDir(archivesRoot(env))
  const indexPath = join(root, INDEX_FILE)
  if (!(await pathExists(indexPath))) {
    await writeJsonAtomic(indexPath, { version: 1, items: [] })
  }
  return root
}

async function loadIndex(env = process.env) {
  await ensureLibrary(env)
  const data = await readJson(join(libraryRoot(env), INDEX_FILE), { version: 1, items: [] })
  if (!data || !Array.isArray(data.items)) return { version: 1, items: [] }
  return data
}

async function saveIndex(index, env = process.env) {
  await writeJsonAtomic(join(libraryRoot(env), INDEX_FILE), index)
}

function indexEntryFromMeta(meta) {
  return {
    hash: meta.hash,
    fileName: meta.fileName,
    updatedAt: meta.updatedAt,
    createdAt: meta.createdAt,
    pageCount: meta.pageCount ?? null,
    noteCount: meta.noteCount ?? 0,
    hasTranslation: Boolean(meta.hasTranslation),
    translationIncompleteFrom: meta.translationIncompleteFrom == null
      ? null
      : Number(meta.translationIncompleteFrom) || null,
    provider: meta.provider || null,
    model: meta.model || null,
  }
}

export async function listArchives(env = process.env) {
  const index = await loadIndex(env)
  const items = [...index.items].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
  return items
}

export async function readMeta(hash, env = process.env) {
  const dir = archiveDir(hash, env)
  return readJson(join(dir, 'meta.json'), null)
}

export async function readPages(hash, env = process.env) {
  const dir = archiveDir(hash, env)
  const data = await readJson(join(dir, 'pages.json'), null)
  return Array.isArray(data?.pages) ? data.pages : []
}

export async function readNotes(hash, env = process.env) {
  const dir = archiveDir(hash, env)
  const data = await readJson(join(dir, 'notes.json'), null)
  return Array.isArray(data?.notes) ? data.notes : []
}

export async function readChat(hash, env = process.env) {
  const dir = archiveDir(hash, env)
  const data = await readJson(join(dir, 'chat.json'), null)
  return Array.isArray(data?.messages) ? data.messages : []
}

export async function readPdf(hash, env = process.env) {
  const dir = archiveDir(hash, env)
  return readFile(join(dir, 'document.pdf'))
}

export async function archiveExists(hash, env = process.env) {
  return pathExists(join(archiveDir(hash, env), 'meta.json'))
}

/** NDJSON run logs kept beside the archive; they cannot be rebuilt after the fact. */
export const ARCHIVE_LOG_FILES = {
  events: 'events.jsonl',
  translation: 'translation-log.jsonl',
}

const MAX_LOG_LINES = 5000

/**
 * Append NDJSON entries to a per-archive log. The file is trimmed to the most recent
 * MAX_LOG_LINES so repeated "继续翻译" runs cannot grow it without bound.
 */
export async function appendArchiveLog(hash, name, entries, env = process.env) {
  const safe = sanitizeHash(hash)
  const list = (Array.isArray(entries) ? entries : [entries]).filter(Boolean)
  if (!list.length) return
  const file = join(archiveDir(safe, env), name)
  let lines = []
  try {
    const raw = await readFile(file, 'utf8')
    lines = raw.split('\n').filter(Boolean)
  } catch {
    lines = []
  }
  for (const entry of list) {
    try {
      lines.push(JSON.stringify(entry))
    } catch {
      // An unserialisable entry must never break translation.
    }
  }
  if (lines.length > MAX_LOG_LINES) lines = lines.slice(-MAX_LOG_LINES)
  await ensureDir(dirname(file))
  await writeFile(file, `${lines.join('\n')}\n`, { mode: 0o600 })
}

export async function readArchiveLog(hash, name, env = process.env) {
  try {
    return await readFile(join(archiveDir(hash, env), name), 'utf8')
  } catch {
    return ''
  }
}

/**
 * Create or update an archive. PDF bytes are written on first create or when replacePdf is true.
 */
export async function upsertArchive(input, env = process.env) {
  const hash = sanitizeHash(input.hash)
  const dir = archiveDir(hash, env)
  await ensureDir(dir)

  const now = new Date().toISOString()
  const existing = await readMeta(hash, env)
  const createdAt = existing?.createdAt || now

  if (input.pdfBytes) {
    const tmp = join(dir, `document.pdf.${process.pid}.tmp`)
    await writeFile(tmp, input.pdfBytes, { mode: 0o600 })
    await rename(tmp, join(dir, 'document.pdf'))
  } else if (!(await pathExists(join(dir, 'document.pdf')))) {
    throw new Error('missing_pdf_copy')
  }

  if (input.pages !== undefined) {
    await writeJsonAtomic(join(dir, 'pages.json'), {
      version: 1,
      pages: Array.isArray(input.pages) ? input.pages : [],
    })
  } else if (!(await pathExists(join(dir, 'pages.json')))) {
    await writeJsonAtomic(join(dir, 'pages.json'), { version: 1, pages: [] })
  }

  if (input.notes !== undefined) {
    await writeJsonAtomic(join(dir, 'notes.json'), {
      version: 1,
      notes: Array.isArray(input.notes) ? input.notes : [],
    })
  } else if (!(await pathExists(join(dir, 'notes.json')))) {
    await writeJsonAtomic(join(dir, 'notes.json'), { version: 1, notes: [] })
  }

  if (input.chat !== undefined) {
    await writeJsonAtomic(join(dir, 'chat.json'), {
      version: 1,
      messages: Array.isArray(input.chat) ? input.chat : [],
    })
  } else if (!(await pathExists(join(dir, 'chat.json')))) {
    await writeJsonAtomic(join(dir, 'chat.json'), { version: 1, messages: [] })
  }

  const pages = input.pages !== undefined
    ? (Array.isArray(input.pages) ? input.pages : [])
    : await readPages(hash, env)
  const notes = input.notes !== undefined
    ? (Array.isArray(input.notes) ? input.notes : [])
    : await readNotes(hash, env)

  const incompleteFrom = input.translationIncompleteFrom === undefined
    ? (existing?.translationIncompleteFrom ?? null)
    : input.translationIncompleteFrom
  const meta = {
    hash,
    fileName: input.fileName || existing?.fileName || 'document.pdf',
    createdAt,
    updatedAt: now,
    pageCount: input.pageCount ?? existing?.pageCount ?? (pages.length || null),
    noteCount: notes.length,
    hasTranslation: pages.some(p => p && typeof p.translation === 'string' && p.translation.length > 0),
    translationIncompleteFrom: incompleteFrom == null ? null : Number(incompleteFrom) || null,
    provider: input.provider ?? existing?.provider ?? null,
    model: input.model ?? existing?.model ?? null,
  }
  await writeJsonAtomic(join(dir, 'meta.json'), meta)

  const index = await loadIndex(env)
  const entry = indexEntryFromMeta(meta)
  const idx = index.items.findIndex(item => item.hash === hash)
  if (idx >= 0) index.items[idx] = entry
  else index.items.push(entry)
  await saveIndex(index, env)

  return meta
}

export async function getArchiveBundle(hash, env = process.env) {
  const meta = await readMeta(hash, env)
  if (!meta) return null
  const [pages, notes, chat, pdfStat] = await Promise.all([
    readPages(hash, env),
    readNotes(hash, env),
    readChat(hash, env),
    stat(join(archiveDir(hash, env), 'document.pdf')).catch(() => null),
  ])
  return {
    meta,
    pages,
    notes,
    chat,
    pdfBytes: pdfStat?.size ?? null,
  }
}

export async function deleteArchive(hash, env = process.env) {
  const safe = sanitizeHash(hash)
  const dir = archiveDir(safe, env)
  if (await pathExists(dir)) {
    await rm(dir, { recursive: true, force: true })
  }
  const index = await loadIndex(env)
  index.items = index.items.filter(item => item.hash !== safe)
  await saveIndex(index, env)
  return true
}

/**
 * Export archive to a zip Buffer using Node zlib (no system Python).
 * Includes document.pdf, translation.md, notes.json, chat.json, meta.json, pages.json.
 * `options.extraEntries` appends pre-built entries (the `_debug/` layer); they are
 * written verbatim and never affect the user-facing files above.
 */
export async function exportArchiveZip(hash, env = process.env, options = {}) {
  const safe = sanitizeHash(hash)
  const bundle = await getArchiveBundle(safe, env)
  if (!bundle) throw new Error('not_found')
  const extraEntries = (Array.isArray(options.extraEntries) ? options.extraEntries : [])
    .filter((entry) => entry && typeof entry.name === 'string' && entry.name)
  if (!options.debugOnly) bundle.pages = omitBackMatterFromPages(bundle.pages, 'translation')
  const dir = archiveDir(safe, env)

  if (options.debugOnly) {
    return {
      fileName: `${(bundle.meta.fileName || 'document').replace(/\.pdf$/i, '')}-${safe.slice(0, 8)}-debug.zip`,
      bytes: createZipBuffer(extraEntries),
    }
  }

  const pdf = await readFile(join(dir, 'document.pdf'))
  const metaJson = Buffer.from(`${JSON.stringify(bundle.meta, null, 2)}\n`, 'utf8')
  const pagesJson = Buffer.from(`${JSON.stringify({ version: 1, pages: bundle.pages }, null, 2)}\n`, 'utf8')
  const notesJson = Buffer.from(`${JSON.stringify({ version: 1, notes: bundle.notes }, null, 2)}\n`, 'utf8')
  const chatJson = Buffer.from(`${JSON.stringify({ version: 1, messages: bundle.chat }, null, 2)}\n`, 'utf8')

  const translationLines = []
  for (const page of bundle.pages) {
    translationLines.push(`## 第 ${page.index} 页`)
    translationLines.push('')
    let body = page.translation || ''
    if (!(body || '').trim()) {
      if (page.skipped || page.emptyReason === 'no_source') body = '（本页无文本，已跳过）'
      else if (page.emptyReason === 'back_matter') body = '（本页为文末无关内容，已省略）'
      else body = '（本页译文为空，可继续翻译重试）'
    }
    translationLines.push(body)
    translationLines.push('')
  }
  const translationMd = Buffer.from(`${translationLines.join('\n')}\n`, 'utf8')

  const notesMdText = bundle.notes.map((note, i) => {
    const head = note.type === 'highlight'
      ? `### ${i + 1}. 划词标记（第 ${note.page ?? '?'} 页）`
      : `### ${i + 1}. 自由笔记${note.page != null ? `（第 ${note.page} 页）` : ''}`
    const parts = [head, '']
    if (note.excerpt) {
      parts.push('> ' + String(note.excerpt).replace(/\n/g, '\n> '))
      parts.push('')
    }
    if (note.comment) {
      parts.push(String(note.comment))
      parts.push('')
    }
    return parts.join('\n')
  }).join('\n')
  const notesMd = Buffer.from(`${notesMdText || '（无笔记）'}\n`, 'utf8')
  const chatMd = Buffer.from(`${chatMarkdown(bundle.chat, bundle.notes)}\n`, 'utf8')

  const bytes = createZipBuffer([
    { name: 'document.pdf', data: pdf },
    { name: 'meta.json', data: metaJson },
    { name: 'pages.json', data: pagesJson },
    { name: 'notes.json', data: notesJson },
    { name: 'chat.json', data: chatJson },
    { name: 'translation.md', data: translationMd },
    { name: 'notes.md', data: notesMd },
    { name: 'chat.md', data: chatMd },
    ...extraEntries,
  ])

  return {
    fileName: `${(bundle.meta.fileName || 'document').replace(/\.pdf$/i, '')}-${safe.slice(0, 8)}.zip`,
    bytes,
  }
}

function formatChatStamp(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} `
    + `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/**
 * Plain-text reading copy of the document chat. Note numbers match notes.md so a
 * citation line can be looked up in that file.
 */
function chatMarkdown(messages, notes) {
  const list = (Array.isArray(messages) ? messages : [])
    .filter((msg) => msg && typeof msg.content === 'string' && msg.content.trim())
  if (!list.length) return '（无对话记录）'

  const noteRefs = new Map()
  ;(Array.isArray(notes) ? notes : []).forEach((note, i) => {
    if (note?.id) noteRefs.set(note.id, { index: i + 1, page: note.page })
  })

  const askCount = list.filter((msg) => msg.role !== 'assistant').length
  const lines = [
    '# 临时对话',
    '',
    `共 ${list.length} 条消息（提问 ${askCount} 条，回答 ${list.length - askCount} 条）。`,
    '',
  ]

  list.forEach((msg, i) => {
    const isAssistant = msg.role === 'assistant'
    const stamp = formatChatStamp(msg.createdAt)
    lines.push(`## ${i + 1}. ${isAssistant ? '回答' : '提问'}${stamp ? ` · ${stamp}` : ''}`)
    lines.push('')
    const cited = (Array.isArray(msg.citedNoteIds) ? msg.citedNoteIds : [])
      .map((id) => noteRefs.get(id))
      .filter(Boolean)
    // Only the question carries the citation list; the answer already cites pages inline.
    if (!isAssistant && cited.length) {
      const desc = cited
        .map((ref) => (ref.page != null ? `第 ${ref.index} 条（第 ${ref.page} 页）` : `第 ${ref.index} 条`))
        .join('、')
      lines.push(`引用笔记：${desc}`)
      lines.push('')
    }
    lines.push(String(msg.content).trim())
    lines.push('')
  })

  return lines.join('\n').trimEnd()
}

/** CRC-32 (ISO 3309 / ZIP) lookup table. */
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i += 1) {
    let c = i
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
    }
    table[i] = c >>> 0
  }
  return table
})()

function crc32Bytes(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function zipU16(n) {
  const b = Buffer.alloc(2)
  b.writeUInt16LE(n >>> 0, 0)
  return b
}

function zipU32(n) {
  const b = Buffer.alloc(4)
  b.writeUInt32LE(n >>> 0, 0)
  return b
}

/**
 * Build a ZIP archive in memory with DEFLATE (STORE when deflate does not shrink).
 * Pure Node.js — does not call python3 or any external zip CLI.
 */
function createZipBuffer(entries) {
  const localParts = []
  const centralParts = []
  let offset = 0

  for (const entry of entries) {
    const name = Buffer.from(String(entry.name), 'utf8')
    const data = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data)
    const checksum = crc32Bytes(data)
    let compressed = deflateRawSync(data, { level: 9 })
    let method = 8
    if (compressed.length >= data.length) {
      compressed = data
      method = 0
    }

    const localHeader = Buffer.concat([
      zipU32(0x04034b50),
      zipU16(20),
      zipU16(0),
      zipU16(method),
      zipU16(0),
      zipU16(0),
      zipU32(checksum),
      zipU32(compressed.length),
      zipU32(data.length),
      zipU16(name.length),
      zipU16(0),
      name,
    ])

    const centralHeader = Buffer.concat([
      zipU32(0x02014b50),
      zipU16(20),
      zipU16(20),
      zipU16(0),
      zipU16(method),
      zipU16(0),
      zipU16(0),
      zipU32(checksum),
      zipU32(compressed.length),
      zipU32(data.length),
      zipU16(name.length),
      zipU16(0),
      zipU16(0),
      zipU16(0),
      zipU16(0),
      zipU32(0),
      zipU32(offset),
      name,
    ])

    localParts.push(localHeader, compressed)
    centralParts.push(centralHeader)
    offset += localHeader.length + compressed.length
  }

  const central = Buffer.concat(centralParts)
  const end = Buffer.concat([
    zipU32(0x06054b50),
    zipU16(0),
    zipU16(0),
    zipU16(entries.length),
    zipU16(entries.length),
    zipU32(central.length),
    zipU32(offset),
    zipU16(0),
  ])

  return Buffer.concat([...localParts, central, end])
}

export function newNoteId() {
  return randomUUID()
}

/** List archive dirs and rebuild index if needed (recovery). */
export async function rebuildIndex(env = process.env) {
  await ensureLibrary(env)
  const root = archivesRoot(env)
  const entries = await readdir(root).catch(() => [])
  const items = []
  for (const name of entries) {
    if (!/^[a-f0-9]{64}$/.test(name)) continue
    const meta = await readMeta(name, env)
    if (meta) items.push(indexEntryFromMeta(meta))
  }
  items.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
  await saveIndex({ version: 1, items }, env)
  return items
}

function headingPlain(line) {
  return String(line || '').replace(/^\s*#{1,6}\s*/, '').replace(/\s+/g, ' ').trim()
}

function isBackMatterHeading(line) {
  const text = headingPlain(line)
  if (!text || text.length > 90) return false
  return /^(?:references|bibliography|acknowledg(?:e)?ments?|data availability(?: statement)?|declaration of competing interests?|declaration of interests?|conflicts? of interest|competing interests?|credit authorship contribution statement|author contributions?(?: statement)?|funding|appendix(?:\s+[a-z0-9]+)?\.?\s+supporting information|supplementary (?:data|materials?)|参考文献|参考资料|致谢|鸣谢|数据可用性(?:声明|说明)?|数据说明|数据获取(?:声明)?|利益冲突(?:声明|说明)?|利益声明|竞争性利益(?:声明)?|作者贡献(?:声明|说明)?|补充材料(?:说明)?|附录\s*[A-Z0-9]?\s*[.、:]?\s*补充(?:材料|信息))\.?$/i.test(text)
}

function isCaptionBlock(text) {
  return /^(?:fig(?:ure)?\.?|table|图|表)\s*\.?\s*\d+/i.test(String(text || '').trim())
}

function isBodyHeading(line) {
  const raw = String(line || '').trim()
  const text = headingPlain(raw)
  if (!text || isBackMatterHeading(raw)) return false
  if (/^(?:conclusion|conclusions|concluding remarks|结论|总结)\b/i.test(text)) return true
  return /^#{1,6}\s+/.test(raw)
}

export function omitBackMatter(text, state) {
  const source = String(text || '')
  if (!source.trim()) return source
  const blocks = source.split(/\n{2,}/)
  const kept = []
  for (const block of blocks) {
    const first = block.split('\n').find((line) => line.trim()) || ''
    if (isBackMatterHeading(first)) {
      state.dropping = true
      continue
    }
    if (state.dropping && isBodyHeading(first)) state.dropping = false
    if (state.dropping && !isCaptionBlock(block)) continue
    kept.push(block)
  }
  return kept.join('\n\n').replace(/\n{3,}/g, '\n\n').trim()
}

export function omitBackMatterFromPages(pages, field) {
  if (!Array.isArray(pages)) return pages
  const state = { dropping: false }
  return pages.map((page) => {
    if (!page || typeof page !== 'object') return page
    const value = page[field]
    if (typeof value !== 'string' || !value) return page
    return { ...page, [field]: omitBackMatter(value, state) }
  })
}

