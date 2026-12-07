/**
 * Host half of literature translation:
 * - extracts per-page text from an uploaded PDF
 * - translates each page to Simplified Chinese via ctx.llm.prepareCall
 * - persists one archive per PDF content-hash under $DSH_HOME/literature-translation
 * - document-scoped Q&A chat (not DSH main agent conversation)
 * - serves pdf.js assets for the Client PDF text-layer viewer
 *
 * Routes (all under connection.fetch):
 * - POST /api/literature-translation/translate
 * - POST /api/literature-translation/chat
 * - GET  /api/literature-translation/archives
 * - GET  /api/literature-translation/archive
 * - GET  /api/literature-translation/archive/pdf
 * - POST /api/literature-translation/archive/upsert
 * - POST /api/literature-translation/archive/delete
 * - POST /api/literature-translation/archive/export
 * - GET  /api/literature-translation/pdfjs/pdf.min.mjs
 * - GET  /api/literature-translation/pdfjs/pdf.worker.min.mjs
 */

import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import {
  archiveExists,
  deleteArchive,
  exportArchiveZip,
  getArchiveBundle,
  listArchives,
  newNoteId,
  readPdf,
  rebuildIndex,
  sha256Hex,
  upsertArchive,
  ensureLibrary,
  libraryRoot,
} from './archive-store.js'

const require = createRequire(import.meta.url)
const pdfjsPath = require.resolve('pdfjs-dist/legacy/build/pdf.mjs')
const pdfjsRoot = dirname(require.resolve('pdfjs-dist/package.json'))
const pdfjsBrowserPdf = join(pdfjsRoot, 'build', 'pdf.min.mjs')
const pdfjsBrowserWorker = join(pdfjsRoot, 'build', 'pdf.worker.min.mjs')

export const name = 'literature-translation'
export const inject = ['llm', 'connection']

export const TRANSLATE_PATH = '/api/literature-translation/translate'
export const CHAT_PATH = '/api/literature-translation/chat'
export const ARCHIVES_PATH = '/api/literature-translation/archives'
export const ARCHIVE_PATH = '/api/literature-translation/archive'
export const ARCHIVE_PDF_PATH = '/api/literature-translation/archive/pdf'
export const ARCHIVE_UPSERT_PATH = '/api/literature-translation/archive/upsert'
export const ARCHIVE_DELETE_PATH = '/api/literature-translation/archive/delete'
export const ARCHIVE_EXPORT_PATH = '/api/literature-translation/archive/export'
export const PDFJS_PDF_PATH = '/api/literature-translation/pdfjs/pdf.min.mjs'
export const PDFJS_WORKER_PATH = '/api/literature-translation/pdfjs/pdf.worker.min.mjs'

const SYSTEM_PROMPT = [
  '你是学术文献翻译助手。',
  '将用户给出的英文（或其它非中文）论文段落准确翻译成简体中文。',
  '保留专有名词、公式符号、引用标记与段落结构；不要添加解释或前言。',
  '若原文已是中文，原样返回。',
  '只输出译文正文。',
].join('')

const CHAT_SYSTEM_PROMPT = [
  '你是学术文献阅读助手。',
  '用户正在阅读一篇文献：你会收到原文摘录、页码、用户笔记/标记，以及可用的中文译文片段。',
  '请基于这些材料回答问题；引用时标明页码。',
  '不要编造原文中没有的内容；材料不足时请明确说明。',
  '使用简体中文回答，除非用户要求其它语言。',
].join('')

const MAX_CHARS_PER_CALL = 12000

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function apply(ctx) {
  const routes = [
    [TRANSLATE_PATH, ['POST'], 'buffered', (req) => handleTranslate(ctx, req)],
    [CHAT_PATH, ['POST'], 'buffered', (req) => handleChat(ctx, req)],
    [ARCHIVES_PATH, ['GET'], 'buffered', (req) => handleListArchives(req)],
    [ARCHIVE_PATH, ['GET'], 'buffered', (req) => handleGetArchive(req)],
    [ARCHIVE_PDF_PATH, ['GET'], 'buffered', (req) => handleGetArchivePdf(req)],
    [ARCHIVE_UPSERT_PATH, ['POST'], 'buffered', (req) => handleUpsertArchive(req)],
    [ARCHIVE_DELETE_PATH, ['POST'], 'buffered', (req) => handleDeleteArchive(req)],
    [ARCHIVE_EXPORT_PATH, ['POST'], 'buffered', (req) => handleExportArchive(req)],
    [PDFJS_PDF_PATH, ['GET'], 'buffered', () => servePdfjsAsset(pdfjsBrowserPdf, 'text/javascript; charset=utf-8')],
    [PDFJS_WORKER_PATH, ['GET'], 'buffered', () => servePdfjsAsset(pdfjsBrowserWorker, 'text/javascript; charset=utf-8')],
  ]

  for (const [path, methods, requestBody, fetch] of routes) {
    ctx.effect(
      () => ctx.connection.fetch.register({ path, methods, requestBody, fetch }),
      `literature-translation: ${path}`,
    )
  }

  ctx.effect(() => {
    void ensureLibrary().catch(() => {})
    return () => {}
  }, 'literature-translation: ensure library root')
}

async function servePdfjsAsset(filePath, contentType) {
  try {
    const bytes = await readFile(filePath)
    return new Response(bytes, {
      status: 200,
      headers: {
        'content-type': contentType,
        'cache-control': 'public, max-age=86400',
      },
    })
  } catch (error) {
    return jsonResponse({
      error: 'asset_missing',
      message: error instanceof Error ? error.message : String(error),
    }, 500)
  }
}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {Request} request
 */
async function handleTranslate(ctx, request) {
  try {
    if (request.method !== 'POST') {
      return jsonResponse({ error: 'method_not_allowed', message: '仅支持 POST' }, 405)
    }
    const body = await request.json().catch(() => null)
    if (body === null || typeof body !== 'object') {
      return jsonResponse({ error: 'invalid_json', message: '请求体必须是 JSON' }, 400)
    }

    const provider = typeof body.provider === 'string' ? body.provider.trim() : ''
    const model = typeof body.model === 'string' ? body.model.trim() : ''
    const pdfBase64 = typeof body.pdfBase64 === 'string' ? body.pdfBase64 : ''
    const fileName = typeof body.fileName === 'string' ? body.fileName : 'document.pdf'
    const hashInput = typeof body.hash === 'string' ? body.hash.trim().toLowerCase() : ''

    if (!provider || !model) {
      return jsonResponse({ error: 'missing_model', message: '请先选择已配置的模型（provider + model）' }, 400)
    }
    if (!pdfBase64) {
      return jsonResponse({ error: 'missing_pdf', message: '请先选择要翻译的 PDF 文件' }, 400)
    }

    let pdfBytes
    try {
      pdfBytes = Buffer.from(pdfBase64, 'base64')
    } catch {
      return jsonResponse({ error: 'invalid_pdf', message: 'PDF 数据无法解码' }, 400)
    }
    if (pdfBytes.length < 5 || pdfBytes.subarray(0, 4).toString('utf8') !== '%PDF') {
      return jsonResponse({ error: 'invalid_pdf', message: '文件不是有效的 PDF' }, 400)
    }

    const hash = hashInput || sha256Hex(pdfBytes)
    if (hashInput && hashInput !== sha256Hex(pdfBytes)) {
      return jsonResponse({ error: 'hash_mismatch', message: '内容哈希与 PDF 不一致' }, 400)
    }

    let pages
    try {
      pages = await extractPdfPages(pdfBytes)
    } catch (error) {
      return jsonResponse({
        error: 'parse_failed',
        message: `PDF 解析失败：${error instanceof Error ? error.message : String(error)}`,
      }, 422)
    }

    if (pages.length === 0) {
      return jsonResponse({ error: 'empty_pdf', message: 'PDF 没有可解析的页面' }, 422)
    }

    const signal = request.signal
    const translated = []
    for (const page of pages) {
      signal.throwIfAborted?.()
      if (!page.sourceText) {
        translated.push({
          index: page.index,
          sourceText: '',
          translation: '',
          skipped: true,
        })
        continue
      }
      try {
        const translation = await translateText(ctx, {
          provider,
          model,
          text: page.sourceText,
          pageIndex: page.index,
          signal,
        })
        translated.push({
          index: page.index,
          sourceText: page.sourceText,
          translation,
          skipped: false,
        })
      } catch (error) {
        return jsonResponse({
          error: 'translation_error',
          message: `第 ${page.index} 页翻译失败：${error instanceof Error ? error.message : String(error)}`,
          pages: translated,
          failedPage: page.index,
          hash,
        }, 502)
      }
    }

    let meta = null
    try {
      meta = await upsertArchive({
        hash,
        fileName,
        pdfBytes,
        pages: translated,
        provider,
        model,
        pageCount: pages.length,
      })
    } catch (error) {
      // Translation succeeded; persistence failure should not discard the result.
      meta = { hash, persistError: error instanceof Error ? error.message : String(error) }
    }

    return jsonResponse({
      ok: true,
      fileName,
      provider,
      model,
      hash,
      pageCount: pages.length,
      pages: translated,
      archive: meta,
      libraryRoot: libraryRoot(),
    })
  } catch (error) {
    if (error?.name === 'AbortError') {
      return jsonResponse({ error: 'aborted', message: '翻译已取消' }, 499)
    }
    return jsonResponse({
      error: 'internal',
      message: error instanceof Error ? error.message : String(error),
    }, 500)
  }
}

/**
 * Document-scoped chat using the toolbar-selected model via prepareCall.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {Request} request
 */
async function handleChat(ctx, request) {
  try {
    const body = await request.json().catch(() => null)
    if (body === null || typeof body !== 'object') {
      return jsonResponse({ error: 'invalid_json', message: '请求体必须是 JSON' }, 400)
    }

    const provider = typeof body.provider === 'string' ? body.provider.trim() : ''
    const model = typeof body.model === 'string' ? body.model.trim() : ''
    const question = typeof body.question === 'string' ? body.question.trim() : ''
    const hash = typeof body.hash === 'string' ? body.hash.trim().toLowerCase() : ''
    const history = Array.isArray(body.history) ? body.history : []
    const citedNotes = Array.isArray(body.citedNotes) ? body.citedNotes : []
    const pages = Array.isArray(body.pages) ? body.pages : []

    if (!provider || !model) {
      return jsonResponse({ error: 'missing_model', message: '请先选择已配置的模型' }, 400)
    }
    if (!question) {
      return jsonResponse({ error: 'missing_question', message: '请输入问题' }, 400)
    }

    const contextBlock = buildChatContext({ citedNotes, pages, hash })
    const messages = []
    for (const item of history.slice(-12)) {
      if (!item || typeof item !== 'object') continue
      const role = item.role === 'assistant' ? 'assistant' : 'user'
      const content = typeof item.content === 'string' ? item.content.trim() : ''
      if (!content) continue
      messages.push({
        role,
        content: [{ type: 'text', text: content }],
      })
    }
    messages.push({
      role: 'user',
      content: [{
        type: 'text',
        text: `${contextBlock}\n\n用户问题：\n${question}`,
      }],
    })

    const signal = request.signal
    const call = await ctx.llm.prepareCall({
      provider,
      model,
      maxTokens: 4096,
    }, signal)
    const options = {
      ...call.config,
      system: CHAT_SYSTEM_PROMPT,
      messages,
      signal,
    }
    let text = ''
    for await (const chunkEvent of call.stream(options)) {
      signal.throwIfAborted?.()
      if (chunkEvent?.type === 'text-delta' && typeof chunkEvent.text === 'string') {
        text += chunkEvent.text
      }
    }

    const reply = {
      id: newNoteId(),
      role: 'assistant',
      content: text.trim(),
      createdAt: new Date().toISOString(),
      citedNoteIds: citedNotes.map(n => n?.id).filter(Boolean),
    }

    return jsonResponse({ ok: true, message: reply, hash: hash || null })
  } catch (error) {
    if (error?.name === 'AbortError') {
      return jsonResponse({ error: 'aborted', message: '对话已取消' }, 499)
    }
    return jsonResponse({
      error: 'chat_error',
      message: error instanceof Error ? error.message : String(error),
    }, 502)
  }
}

function buildChatContext({ citedNotes, pages, hash }) {
  const parts = []
  if (hash) parts.push(`文献档案哈希：${hash}`)
  if (citedNotes.length) {
    parts.push('引用的笔记/标记：')
    citedNotes.forEach((note, i) => {
      const page = note?.page != null ? `第 ${note.page} 页` : '无页码'
      const kind = note?.type === 'highlight' ? '划词标记' : '自由笔记'
      parts.push(`${i + 1}. [${kind} / ${page}]`)
      if (note?.excerpt) parts.push(`原文摘录：${note.excerpt}`)
      if (note?.comment) parts.push(`用户批注：${note.comment}`)
      if (note?.translationExcerpt) parts.push(`对应译文：${note.translationExcerpt}`)
      parts.push('')
    })
  } else {
    parts.push('（本次未点选特定笔记；若下方提供了译文摘要，可结合使用。）')
  }

  if (pages.length) {
    parts.push('相关页译文（可能截断）：')
    for (const page of pages.slice(0, 8)) {
      if (!page) continue
      const src = typeof page.sourceText === 'string' ? page.sourceText.slice(0, 1200) : ''
      const tr = typeof page.translation === 'string' ? page.translation.slice(0, 1200) : ''
      parts.push(`--- 第 ${page.index} 页 ---`)
      if (src) parts.push(`原文：\n${src}`)
      if (tr) parts.push(`译文：\n${tr}`)
      parts.push('')
    }
  }
  return parts.join('\n')
}

async function handleListArchives() {
  try {
    let items = await listArchives()
    if (!items.length) items = await rebuildIndex()
    return jsonResponse({ ok: true, items, libraryRoot: libraryRoot() })
  } catch (error) {
    return jsonResponse({
      error: 'list_failed',
      message: error instanceof Error ? error.message : String(error),
    }, 500)
  }
}

async function handleGetArchive(request) {
  try {
    const url = new URL(request.url)
    const hash = (url.searchParams.get('hash') || '').trim().toLowerCase()
    if (!hash) return jsonResponse({ error: 'missing_hash', message: '缺少 hash' }, 400)
    const bundle = await getArchiveBundle(hash)
    if (!bundle) return jsonResponse({ error: 'not_found', message: '档案不存在' }, 404)
    return jsonResponse({
      ok: true,
      meta: bundle.meta,
      pages: bundle.pages,
      notes: bundle.notes,
      chat: bundle.chat,
      pdfBytes: bundle.pdfBytes,
      libraryRoot: libraryRoot(),
    })
  } catch (error) {
    const code = error instanceof Error && error.message === 'invalid_hash' ? 400 : 500
    return jsonResponse({
      error: code === 400 ? 'invalid_hash' : 'get_failed',
      message: error instanceof Error ? error.message : String(error),
    }, code)
  }
}

async function handleGetArchivePdf(request) {
  try {
    const url = new URL(request.url)
    const hash = (url.searchParams.get('hash') || '').trim().toLowerCase()
    if (!hash) return jsonResponse({ error: 'missing_hash', message: '缺少 hash' }, 400)
    if (!(await archiveExists(hash))) {
      return jsonResponse({ error: 'not_found', message: '档案不存在' }, 404)
    }
    const bytes = await readPdf(hash)
    return new Response(bytes, {
      status: 200,
      headers: {
        'content-type': 'application/pdf',
        'cache-control': 'no-store',
        'content-disposition': `inline; filename="${hash.slice(0, 12)}.pdf"`,
      },
    })
  } catch (error) {
    return jsonResponse({
      error: 'pdf_failed',
      message: error instanceof Error ? error.message : String(error),
    }, 500)
  }
}

async function handleUpsertArchive(request) {
  try {
    const body = await request.json().catch(() => null)
    if (body === null || typeof body !== 'object') {
      return jsonResponse({ error: 'invalid_json', message: '请求体必须是 JSON' }, 400)
    }
    const hash = typeof body.hash === 'string' ? body.hash.trim().toLowerCase() : ''
    if (!hash) return jsonResponse({ error: 'missing_hash', message: '缺少 hash' }, 400)

    let pdfBytes
    if (typeof body.pdfBase64 === 'string' && body.pdfBase64) {
      pdfBytes = Buffer.from(body.pdfBase64, 'base64')
      if (pdfBytes.length < 5 || pdfBytes.subarray(0, 4).toString('utf8') !== '%PDF') {
        return jsonResponse({ error: 'invalid_pdf', message: '文件不是有效的 PDF' }, 400)
      }
      const actual = sha256Hex(pdfBytes)
      if (actual !== hash) {
        return jsonResponse({ error: 'hash_mismatch', message: '内容哈希与 PDF 不一致' }, 400)
      }
    }

    const meta = await upsertArchive({
      hash,
      fileName: typeof body.fileName === 'string' ? body.fileName : undefined,
      pdfBytes,
      pages: body.pages,
      notes: body.notes,
      chat: body.chat,
      provider: typeof body.provider === 'string' ? body.provider : undefined,
      model: typeof body.model === 'string' ? body.model : undefined,
      pageCount: typeof body.pageCount === 'number' ? body.pageCount : undefined,
    })
    return jsonResponse({ ok: true, meta, libraryRoot: libraryRoot() })
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    const code = msg === 'invalid_hash' || msg === 'missing_pdf_copy' ? 400 : 500
    return jsonResponse({ error: msg === 'missing_pdf_copy' ? 'missing_pdf_copy' : 'upsert_failed', message: msg }, code)
  }
}

async function handleDeleteArchive(request) {
  try {
    const body = await request.json().catch(() => null)
    if (body === null || typeof body !== 'object') {
      return jsonResponse({ error: 'invalid_json', message: '请求体必须是 JSON' }, 400)
    }
    const hash = typeof body.hash === 'string' ? body.hash.trim().toLowerCase() : ''
    if (!hash) return jsonResponse({ error: 'missing_hash', message: '缺少 hash' }, 400)
    await deleteArchive(hash)
    return jsonResponse({ ok: true, hash })
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    return jsonResponse({
      error: msg === 'invalid_hash' ? 'invalid_hash' : 'delete_failed',
      message: msg,
    }, msg === 'invalid_hash' ? 400 : 500)
  }
}

async function handleExportArchive(request) {
  try {
    const body = await request.json().catch(() => null)
    if (body === null || typeof body !== 'object') {
      return jsonResponse({ error: 'invalid_json', message: '请求体必须是 JSON' }, 400)
    }
    const hash = typeof body.hash === 'string' ? body.hash.trim().toLowerCase() : ''
    if (!hash) return jsonResponse({ error: 'missing_hash', message: '缺少 hash' }, 400)
    const { fileName, bytes } = await exportArchiveZip(hash)
    return new Response(bytes, {
      status: 200,
      headers: {
        'content-type': 'application/zip',
        'cache-control': 'no-store',
        'content-disposition': `attachment; filename="${fileName}"`,
      },
    })
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error)
    const code = msg === 'not_found' || msg === 'invalid_hash' ? 404 : 500
    return jsonResponse({
      error: msg === 'not_found' ? 'not_found' : 'export_failed',
      message: msg,
    }, code)
  }
}

/**
 * @param {Buffer} pdfBytes
 * @returns {Promise<Array<{ index: number, sourceText: string }>>}
 */
async function extractPdfPages(pdfBytes) {
  const pdfjs = await import(pathToFileURL(pdfjsPath).href)
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(pdfBytes),
    useSystemFonts: true,
    disableWorker: true,
  })
  const doc = await loadingTask.promise
  const pages = []
  for (let index = 1; index <= doc.numPages; index += 1) {
    const page = await doc.getPage(index)
    const content = await page.getTextContent()
    const parts = []
    for (const item of content.items) {
      if (item && typeof item.str === 'string' && item.str.length > 0) {
        parts.push(item.str)
        if (item.hasEOL) parts.push('\n')
        else parts.push(' ')
      }
    }
    const sourceText = parts.join('').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
    pages.push({ index, sourceText })
  }
  try { await doc.destroy?.() } catch { /* ignore */ }
  return pages
}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {{ provider: string, model: string, text: string, pageIndex: number, signal?: AbortSignal }} input
 */
async function translateText(ctx, input) {
  const chunks = splitText(input.text, MAX_CHARS_PER_CALL)
  const out = []
  for (let i = 0; i < chunks.length; i += 1) {
    input.signal?.throwIfAborted?.()
    const chunk = chunks[i]
    const prefix = chunks.length > 1
      ? `（第 ${input.pageIndex} 页，片段 ${i + 1}/${chunks.length}）\n`
      : `（第 ${input.pageIndex} 页）\n`
    const call = await ctx.llm.prepareCall({
      provider: input.provider,
      model: input.model,
      maxTokens: 8192,
    }, input.signal)
    const options = {
      ...call.config,
      system: SYSTEM_PROMPT,
      messages: [{
        role: 'user',
        content: [{ type: 'text', text: `${prefix}${chunk}` }],
      }],
      signal: input.signal,
    }
    let text = ''
    for await (const chunkEvent of call.stream(options)) {
      input.signal?.throwIfAborted?.()
      if (chunkEvent?.type === 'text-delta' && typeof chunkEvent.text === 'string') {
        text += chunkEvent.text
      }
    }
    out.push(text.trim())
  }
  return out.filter(Boolean).join('\n\n')
}

/**
 * @param {string} text
 * @param {number} maxChars
 */
function splitText(text, maxChars) {
  if (text.length <= maxChars) return [text]
  const chunks = []
  let start = 0
  while (start < text.length) {
    let end = Math.min(start + maxChars, text.length)
    if (end < text.length) {
      const slice = text.slice(start, end)
      const breakAt = Math.max(slice.lastIndexOf('\n\n'), slice.lastIndexOf('\n'), slice.lastIndexOf('。'), slice.lastIndexOf('. '))
      if (breakAt > maxChars * 0.4) end = start + breakAt + 1
    }
    chunks.push(text.slice(start, end).trim())
    start = end
  }
  return chunks.filter(Boolean)
}

/**
 * @param {unknown} body
 * @param {number} status
 */
function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}
