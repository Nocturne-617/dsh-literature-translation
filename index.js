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
 * - GET  /api/literature-translation/translate/job
 * - POST /api/literature-translation/translate/cancel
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

import { pathToFileURL, fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import {
  ARCHIVE_LOG_FILES,
  appendArchiveLog,
  archiveExists,
  deleteArchive,
  exportArchiveZip,
  getArchiveBundle,
  listArchives,
  newNoteId,
  readArchiveLog,
  readPdf,
  readPages,
  readMeta,
  rebuildIndex,
  sha256Hex,
  upsertArchive,
  ensureLibrary,
  libraryRoot,
  omitBackMatter,
  omitBackMatterFromPages,
} from './archive-store.js'

const require = createRequire(import.meta.url)
const pdfjsPath = require.resolve('pdfjs-dist/legacy/build/pdf.mjs')
const pdfjsRoot = dirname(require.resolve('pdfjs-dist/package.json'))
const pdfjsBrowserPdf = join(pdfjsRoot, 'build', 'pdf.min.mjs')
const pdfjsBrowserWorker = join(pdfjsRoot, 'build', 'pdf.worker.min.mjs')

export const name = 'literature-translation'
export const inject = ['llm', 'connection']

export const TRANSLATE_PATH = '/api/literature-translation/translate'
export const TRANSLATE_JOB_PATH = '/api/literature-translation/translate/job'
export const TRANSLATE_CANCEL_PATH = '/api/literature-translation/translate/cancel'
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
  '将用户给出的论文页面文本准确翻译成简体中文。',
  '请用 Markdown 输出译文，并遵守以下稳定格式约定：',
  '1) 用 # / ## / ### 表示标题层级（篇名用 #，一级章节用 ##，小节用 ###）。',
  '2) 段落之间空一行；同一段落内不要无故换行。',
  '3) 无序列表用 "- "，有序列表用 "1. 2. 3."。',
  '4) 图注、表注各自单独成段，保留原编号，可用「图 n。」「表 n。」开头。',
  '5) 保留专有名词、公式符号、引用标记（如 [1]）；不要添加解释、前言或结语。',
  '6) 页眉、页脚、期刊名行、DOI 行、孤立页码等与正文无关的噪声可省略不译。',
  '7) 若原文已是中文，仍按上述 Markdown 整理结构后原样返回语义内容。',
  '8) 只输出 Markdown 译文正文；不要用代码围栏包裹全文，不要复述页码提示。',
  '9) 原文即使是双栏排版，译文也保持单栏 Markdown，不要用分栏、并列表格或左右对照来模仿双栏。',
  '10) 译文中不要输出作者姓名、所属机构、通讯作者说明和邮箱。标题之后直接接摘要或正文。',
  '11) 不要输出 --- 之类分隔线，也不要自行添加水平线；结构只用标题层级和空行表达。',
  '11b) 原文中的独立公式已用「公式（n）」占位代替（有的没有编号，就写作「公式」）：单独成段原样照抄即可，不要翻译成 equation、不要补全或改写公式内容、不要在占位后添加「即…」「表示…」之类的解释。公式下方解释变量的文字（如「其中 E 为…」「here k is…」）属于正文，照常翻译，不要省略。行内的变量、单位、化学式、上下标与希腊字母（±、×、≈、≤、≥、→）一律保持原样，不要替换成文字。',
  '12) 文章末尾与正文无关的内容不要翻译，也不要输出：参考文献目录、致谢、数据可用性或数据说明、利益冲突或利益声明、作者贡献说明、补充材料说明，以及文末作者介绍。结论属于正文，要保留。图注和表注要保留。',
  '13) 若用户标明本页不是论文首页：不要再次输出篇名、摘要或关键词；不要把本页当成新文章开头；若本页从上一句中间开始，直接接着翻译，不要另起 # 篇名。',
  '14) 若提供了「衔接参考」，只用于理解上下文，不要翻译、复述或扩写衔接参考本身。',
  '15) 章节编号（如 2.1、3.2.1）按原文保留；若「衔接参考」的译文末尾已经出现某个章节标题，而本页开头又是一模一样的标题，只输出一次。',
].join('')

const CHAT_SYSTEM_PROMPT = [
  '你是学术文献阅读助手。',
  '用户正在阅读一篇文献：你会收到原文摘录、页码、用户笔记/标记，以及可用的中文译文片段。',
  '请基于这些材料回答问题。',
  '引用页面时必须使用可点击格式：【第 n 页】；若指向具体段落，写成【第 n 页｜不超过40字的原文或译文短摘录】，摘录须来自材料且便于核对。',
  '不要把叙述里的普通数字写成引用；不要编造原文中没有的内容；材料不足时请明确说明。',
  '使用简体中文回答，除非用户要求其它语言。',
].join('')

const MAX_CHARS_PER_CALL = 12000
/** Tail length of the previous page handed to the model as continuity context. */
const PREV_SOURCE_TAIL_CHARS = 500
const PREV_TRANSLATION_TAIL_CHARS = 400

/** In-memory translation jobs so clients can poll after disconnect/refresh. */
const activeTranslationJobs = new Map()

/**
 * Cancel handles for running jobs, keyed by document hash. Kept apart from the job
 * record so the status payload never carries an AbortController.
 */
const activeTranslationCancels = new Map()

function setTranslationJob(hash, patch) {
  const key = String(hash || '').toLowerCase()
  if (!/^[a-f0-9]{64}$/.test(key)) return
  const prev = activeTranslationJobs.get(key) || {
    hash: key,
    running: false,
    page: null,
    pageCount: null,
    message: '',
    updatedAt: Date.now(),
  }
  const next = {
    ...prev,
    ...patch,
    hash: key,
    updatedAt: Date.now(),
  }
  activeTranslationJobs.set(key, next)
  return next
}

function clearTranslationJob(hash) {
  const key = String(hash || '').toLowerCase()
  const prev = activeTranslationJobs.get(key)
  if (!prev) return
  // Keep a finished record so a client can tell "already finished" from "not started yet".
  activeTranslationJobs.set(key, { ...prev, running: false, updatedAt: Date.now() })
}

function getTranslationJob(hash) {
  const key = String(hash || '').toLowerCase()
  return activeTranslationJobs.get(key) || null
}

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function apply(ctx) {
  const routes = [
    [TRANSLATE_PATH, ['POST'], 'buffered', (req) => handleTranslate(ctx, req)],
    [TRANSLATE_JOB_PATH, ['GET'], 'buffered', (req) => handleTranslateJob(req)],
    [TRANSLATE_CANCEL_PATH, ['POST'], 'buffered', (req) => handleTranslateCancel(req)],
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
async function handleTranslateJob(request) {
  try {
    const url = new URL(request.url, 'http://localhost')
    const hash = String(url.searchParams.get('hash') || '').trim().toLowerCase()
    if (!/^[a-f0-9]{64}$/.test(hash)) {
      return jsonResponse({ error: 'invalid_hash', message: '缺少有效的文献哈希' }, 400)
    }
    const job = getTranslationJob(hash)
    const meta = await readMeta(hash).catch(() => null)
    const pages = job?.running ? null : await readPages(hash).catch(() => [])
    return jsonResponse({
      ok: true,
      hash,
      running: Boolean(job?.running),
      known: Boolean(job),
      page: job?.page ?? null,
      pageCount: job?.pageCount ?? meta?.pageCount ?? null,
      message: job?.message || '',
      updatedAt: job?.updatedAt || null,
      translationIncompleteFrom: meta?.translationIncompleteFrom ?? null,
      hasTranslation: Boolean(meta?.hasTranslation),
      pageCountSaved: Array.isArray(pages) ? pages.length : (meta?.pageCount ?? null),
    })
  } catch (error) {
    return jsonResponse({
      error: 'job_status_error',
      message: error instanceof Error ? error.message : String(error),
    }, 500)
  }
}

/**
 * Stop a running translation. Aborts the in-flight page call, keeps the pages already
 * translated, and lets the streaming request report a `stopped` event to its client.
 * @param {Request} request
 */
async function handleTranslateCancel(request) {
  try {
    if (request.method !== 'POST') {
      return jsonResponse({ error: 'method_not_allowed', message: '仅支持 POST' }, 405)
    }
    const body = await request.json().catch(() => null)
    if (body === null || typeof body !== 'object') {
      return jsonResponse({ error: 'invalid_json', message: '请求体必须是 JSON' }, 400)
    }
    const hash = String(body.hash || '').trim().toLowerCase()
    if (!/^[a-f0-9]{64}$/.test(hash)) {
      return jsonResponse({ error: 'invalid_hash', message: '缺少有效的文献哈希' }, 400)
    }
    const controller = activeTranslationCancels.get(hash)
    const job = getTranslationJob(hash)
    if (!controller || !job?.running) {
      return jsonResponse({
        ok: true,
        cancelled: false,
        running: Boolean(job?.running),
        hash,
        message: '当前没有正在进行的翻译',
      })
    }
    setTranslationJob(hash, { message: '正在停止翻译…' })
    controller.abort()
    return jsonResponse({ ok: true, cancelled: true, hash })
  } catch (error) {
    return jsonResponse({
      error: 'cancel_failed',
      message: error instanceof Error ? error.message : String(error),
    }, 500)
  }
}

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
    const reasoningEffort = typeof body.reasoningEffort === 'string' ? body.reasoningEffort.trim() : ''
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
    if (getTranslationJob(hash)?.running) {
      return jsonResponse({
        error: 'already_running',
        message: '这篇文献正在翻译，请等待当前翻译结束',
        hash,
      }, 409)
    }

    // Dedicated cancel handle for the "停止翻译" button. It is intentionally separate
    // from request.signal: a client disconnect still lets the job finish and persist,
    // while an explicit stop aborts the in-flight page right away.
    const cancelController = new AbortController()
    activeTranslationCancels.set(hash, cancelController)

    const encoder = new TextEncoder()
    let streamClosed = false
    const stream = new ReadableStream({
      async start(controller) {
        // One run id per translation request so later "继续翻译" runs stay distinguishable
        // in the NDJSON logs (they are append-only and cannot be rebuilt after the fact).
        const runId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
        const pendingEvents = []
        const pendingCalls = []
        const flushLogs = async () => {
          const events = pendingEvents.splice(0)
          const calls = pendingCalls.splice(0)
          if (!events.length && !calls.length) return
          try {
            if (events.length) await appendArchiveLog(hash, ARCHIVE_LOG_FILES.events, events)
            if (calls.length) await appendArchiveLog(hash, ARCHIVE_LOG_FILES.translation, calls)
          } catch { /* logging is best-effort */ }
        }
        const send = (obj) => {
          try {
            pendingEvents.push({
              ts: new Date().toISOString(),
              run: runId,
              type: obj?.type || '',
              ...(obj?.phase ? { phase: obj.phase } : {}),
              ...(obj?.page != null ? { page: obj.page } : {}),
              ...(obj?.pageCount != null ? { pageCount: obj.pageCount } : {}),
              ...(obj?.error ? { error: String(obj.error) } : {}),
              ...(obj?.message ? { message: String(obj.message).slice(0, 300) } : {}),
              ...(obj?.reused ? { reused: true } : {}),
            })
          } catch { /* logging is best-effort */ }
          if (streamClosed) return
          try {
            controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`))
          } catch {
            streamClosed = true
          }
        }
        const close = () => {
          if (streamClosed) return
          streamClosed = true
          // 先把待写日志落地再关闭流：客户端拿到 done/stopped 时，日志必须已经完整，
          // 否则导出包会缺最后两条事件（曾经就是这样丢掉 progress:saving 与 done 的）。
          void flushLogs().finally(() => {
            try { controller.close() } catch { /* already closed */ }
          })
        }

        // Client disconnect must not stop the job: finish remaining pages and
        // persist each one. Stream writes become no-ops after the socket closes.
        let clientDisconnected = Boolean(request.signal?.aborted)
        const onAbort = () => { clientDisconnected = true }
        try {
          request.signal?.addEventListener?.('abort', onAbort)

          setTranslationJob(hash, {
            running: true,
            page: null,
            pageCount: null,
            message: '正在解析 PDF…',
          })
          send({ type: 'progress', phase: 'parsing', message: '正在解析 PDF…' })

          let pages
          try {
            pages = await extractPdfPages(pdfBytes)
          } catch (error) {
            send({
              type: 'error',
              error: 'parse_failed',
              message: `PDF 解析失败：${error instanceof Error ? error.message : String(error)}`,
              pages: [],
              hash,
            })
            close()
            return
          }

          if (pages.length === 0) {
            send({
              type: 'error',
              error: 'empty_pdf',
              message: 'PDF 没有可解析的页面',
              pages: [],
              hash,
            })
            close()
            return
          }

          let existingPages = []
          try {
            existingPages = await readPages(hash)
          } catch {
            existingPages = []
          }
          const existingByIndex = new Map(
            existingPages.filter(p => p && typeof p.index === 'number').map(p => [p.index, p]),
          )

          const translated = []
          const backMatterState = { dropping: false }
          let incompleteFrom = null
          let stopReason = null
          let userStopped = false

          const pageIsComplete = (row) => {
            if (!row) return false
            if (row.skipped === true) return true
            if (row.emptyReason === 'back_matter' || row.emptyReason === 'no_source') return true
            const hasText = typeof row.translation === 'string' && row.translation.trim().length > 0
            if (hasText) return true
            // Empty translation with complete:true but no intentional reason is treated as
            // incomplete so "继续翻译" can retry leaked / model-empty pages.
            return false
          }

          const incompleteMarkerAfter = (lastPageIndex) => {
            for (const row of translated) {
              if (!pageIsComplete(row)) return row.index
            }
            return lastPageIndex < pages.length ? lastPageIndex + 1 : null
          }

          // If every page is already complete, treat this as a fresh full retranslation.
          const allExistingComplete = pages.length > 0
            && pages.every(p => pageIsComplete(existingByIndex.get(p.index)))
          if (allExistingComplete) {
            existingByIndex.clear()
          }

          const persistProgress = async (incomplete) => {
            omitBackMatterFromPages(translated, 'translation')
            send({ type: 'progress', phase: 'saving', message: '正在保存档案…' })
            try {
              const meta = await upsertArchive({
                hash,
                fileName,
                pdfBytes,
                pages: translated,
                provider,
                model,
                pageCount: pages.length,
                translationIncompleteFrom: incomplete,
              })
              return meta
            } catch (error) {
              return {
                hash,
                persistError: error instanceof Error ? error.message : String(error),
                translationIncompleteFrom: incomplete,
              }
            } finally {
              await flushLogs()
            }
          }

          setTranslationJob(hash, {
            running: true,
            page: null,
            pageCount: pages.length,
            message: '正在解析 PDF…',
          })

          for (const page of pages) {
            // Do not stop on client disconnect — continue translating remaining pages.
            // stopReason/disconnected path is kept only for unexpected early exits.
            void clientDisconnected
            const pageStartedAt = Date.now()

            const existing = existingByIndex.get(page.index)
            if (pageIsComplete(existing)) {
              // Keep previously finished pages; still advance back-matter state from source.
              if (page.sourceText) omitBackMatter(page.sourceText, backMatterState)
              const kept = {
                index: page.index,
                sourceText: typeof existing.sourceText === 'string' ? existing.sourceText : page.sourceText,
                translation: typeof existing.translation === 'string' ? existing.translation : '',
                skipped: Boolean(existing.skipped),
                complete: true,
                ...(existing.emptyReason ? { emptyReason: existing.emptyReason } : {}),
              }
              translated.push(kept)
              setTranslationJob(hash, {
                running: true,
                page: page.index,
                pageCount: pages.length,
                message: `正在翻译第 ${page.index}/${pages.length} 页`,
              })
              send({
                type: 'progress',
                phase: 'translating',
                page: page.index,
                pageCount: pages.length,
                message: `正在翻译第 ${page.index}/${pages.length} 页`,
                reused: true,
              })
              send({ type: 'page', page: kept, pageCount: pages.length })
              pendingCalls.push({
                ts: new Date().toISOString(),
                run: runId,
                kind: 'page',
                page: page.index,
                status: 'reused',
                srcChars: (kept.sourceText || '').length,
                dstChars: (kept.translation || '').length,
                ms: Date.now() - pageStartedAt,
                ...(kept.emptyReason ? { emptyReason: kept.emptyReason } : {}),
              })
              continue
            }

            setTranslationJob(hash, {
              running: true,
              page: page.index,
              pageCount: pages.length,
              message: `正在翻译第 ${page.index}/${pages.length} 页`,
            })
            send({
              type: 'progress',
              phase: 'translating',
              page: page.index,
              pageCount: pages.length,
              message: `正在翻译第 ${page.index}/${pages.length} 页`,
            })

            if (!page.sourceText) {
              const row = {
                index: page.index,
                sourceText: '',
                translation: '',
                skipped: true,
                complete: true,
                emptyReason: page.cover ? 'cover' : 'no_source',
              }
              translated.push(row)
              send({ type: 'page', page: row, pageCount: pages.length })
              pendingCalls.push({
                ts: new Date().toISOString(),
                run: runId,
                kind: 'page',
                page: page.index,
                status: 'skipped',
                emptyReason: row.emptyReason,
                srcChars: 0,
                dstChars: 0,
                ms: Date.now() - pageStartedAt,
              })
              await persistProgress(incompleteMarkerAfter(page.index))
              continue
            }

            const sourceForTranslation = omitBackMatter(page.sourceText, backMatterState)
            if (!sourceForTranslation) {
              const row = {
                index: page.index,
                sourceText: page.sourceText,
                translation: '',
                skipped: false,
                complete: true,
                emptyReason: 'back_matter',
              }
              translated.push(row)
              send({ type: 'page', page: row, pageCount: pages.length })
              pendingCalls.push({
                ts: new Date().toISOString(),
                run: runId,
                kind: 'page',
                page: page.index,
                status: 'back_matter',
                srcChars: (page.sourceText || '').length,
                dstChars: 0,
                ms: Date.now() - pageStartedAt,
              })
              await persistProgress(incompleteMarkerAfter(page.index))
              continue
            }

            // Explicit stop (toolbar button): keep what is already translated and leave
            // the remaining pages for "继续翻译". Checked before each model call, so
            // reused pages above still get copied into the new progress record.
            if (cancelController.signal.aborted) {
              userStopped = true
              if (incompleteFrom == null) incompleteFrom = page.index
              break
            }

            try {
              // Intentionally omit request.signal so a client idle/disconnect does not
              // abort the in-flight page and throw away work. Between-page checks above
              // still stop further pages after disconnect, after saving progress.
              let attempts = 0
              let prevSourceTail = ''
              let prevTranslationTail = ''
              for (let pi = translated.length - 1; pi >= 0; pi -= 1) {
                const prevRow = translated[pi]
                if (!prevRow) continue
                if (prevRow.sourceText) prevSourceTail = textTail(prevRow.sourceText, PREV_SOURCE_TAIL_CHARS)
                if (prevRow.translation) prevTranslationTail = textTail(prevRow.translation, PREV_TRANSLATION_TAIL_CHARS)
                if (prevSourceTail || prevTranslationTail) break
              }
              // The paper front matter may sit on any page (journal cover first), so resolve
              // it once from the page extraction flags instead of assuming page 1.
              const articlePageIndex = Number(
                pages.find((p) => p.front)?.index
                || translated.find((p) => p.front)?.index
                || 1,
              )
              const frontSource = pages.find((p) => Number(p.index) === articlePageIndex)?.sourceText
                || translated.find((p) => Number(p.index) === articlePageIndex)?.sourceText
                || ''
              const frontTranslation = translated.find((p) => Number(p.index) === articlePageIndex)?.translation || ''
              const paperTitle = extractPaperTitleFromSource(frontSource)
              const paperTitles = [
                paperTitle,
                extractPaperTitleFromTranslation(frontTranslation),
              ].filter(Boolean)

              const runOnce = async () => {
                attempts += 1
                const text = await translateText(ctx, {
                  provider,
                  model,
                  reasoningEffort,
                  text: sourceForTranslation,
                  pageIndex: page.index,
                  articlePageIndex,
                  prevSourceTail,
                  prevTranslationTail,
                  // Aborted by the stop button; a client disconnect no longer reaches here.
                  signal: cancelController.signal,
                  onCall: (metrics) => {
                    pendingCalls.push({
                      ts: new Date().toISOString(),
                      run: runId,
                      kind: 'call',
                      page: page.index,
                      attempt: attempts,
                      status: 'ok',
                      ...metrics,
                    })
                  },
                })
                // An aborted stream can also end "normally" with a partial page; never
                // persist that as a finished translation.
                if (cancelController.signal.aborted) {
                  const err = new Error('aborted')
                  err.name = 'AbortError'
                  throw err
                }
                return text
              }
              const cleanupTranslation = (raw) => dropRepeatedLeadingHeading(
                stripRepeatedFrontMatter(
                  omitAuthorsAndAffiliations(raw),
                  { pageIndex: page.index, articlePageIndex, paperTitle, paperTitles, sourceText: sourceForTranslation },
                ),
                prevTranslationTail,
              )
              const rawFirst = await runOnce()
              const rawChars = String(rawFirst || '').length
              let translation = cleanupTranslation(rawFirst)
              if (!String(translation || '').trim()) {
                const rawSecond = await runOnce()
                translation = cleanupTranslation(rawSecond)
              }
              if (!String(translation || '').trim()) {
                const row = {
                  index: page.index,
                  sourceText: page.sourceText,
                  translation: '',
                  skipped: false,
                  complete: false,
                  emptyReason: 'model_empty',
                }
                translated.push(row)
                if (incompleteFrom == null) incompleteFrom = page.index
                send({ type: 'page', page: row, pageCount: pages.length })
                pendingCalls.push({
                  ts: new Date().toISOString(),
                  run: runId,
                  kind: 'page',
                  page: page.index,
                  status: 'model_empty',
                  attempts,
                  rawChars,
                  srcChars: sourceForTranslation.length,
                  dstChars: 0,
                  ms: Date.now() - pageStartedAt,
                })
                await persistProgress(incompleteMarkerAfter(page.index))
                continue
              }
              const row = {
                index: page.index,
                sourceText: page.sourceText,
                translation,
                skipped: false,
                complete: true,
              }
              translated.push(row)
              send({ type: 'page', page: row, pageCount: pages.length })
              pendingCalls.push({
                ts: new Date().toISOString(),
                run: runId,
                kind: 'page',
                page: page.index,
                status: 'ok',
                attempts,
                rawChars,
                cleanedChars: translation.length,
                srcChars: sourceForTranslation.length,
                dstChars: translation.length,
                ms: Date.now() - pageStartedAt,
              })
              await persistProgress(incompleteMarkerAfter(page.index))
            } catch (error) {
              if (cancelController.signal.aborted || error?.name === 'AbortError') {
                // Stopped by the user mid-page: leave this page for "继续翻译" and fall
                // through to the stopped branch below so progress is persisted.
                userStopped = true
                if (incompleteFrom == null) incompleteFrom = page.index
                break
              }
              incompleteFrom = page.index
              const message = `第 ${page.index} 页翻译失败：${error instanceof Error ? error.message : String(error)}`
              const meta = await persistProgress(incompleteFrom)
              clearTranslationJob(hash)
              send({
                type: 'error',
                error: 'translation_error',
                message,
                pages: translated,
                failedPage: page.index,
                incompleteFrom,
                hash,
                archive: meta,
                pageCount: pages.length,
              })
              close()
              return
            }
          }

          if (userStopped) {
            const meta = await persistProgress(incompleteFrom)
            const lastSaved = incompleteFrom == null ? 0 : incompleteFrom - 1
            clearTranslationJob(hash)
            send({
              type: 'stopped',
              error: 'stopped',
              message: lastSaved > 0
                ? `已停止翻译，已保存至第 ${lastSaved} 页`
                : '已停止翻译，尚未译完任何页面',
              pages: translated,
              incompleteFrom,
              hash,
              archive: meta,
              pageCount: pages.length,
            })
            close()
            return
          }

          if (stopReason === 'disconnected') {
            // Kept for safety; normal disconnect no longer sets stopReason.
            const meta = await persistProgress(incompleteFrom)
            const lastSaved = incompleteFrom == null ? 0 : incompleteFrom - 1
            clearTranslationJob(hash)
            send({
              type: 'incomplete',
              error: 'disconnected',
              message: lastSaved > 0
                ? `连接已中断，已保存至第 ${lastSaved} 页；可再次点击继续翻译未完成的页`
                : '连接已中断；已保存当前进度，可再次点击继续翻译',
              pages: translated,
              incompleteFrom,
              hash,
              archive: meta,
              pageCount: pages.length,
            })
            close()
            return
          }

          omitBackMatterFromPages(translated, 'translation')
          const firstIncomplete = translated.find((row) => !pageIsComplete(row))
          const finalIncomplete = firstIncomplete ? firstIncomplete.index : null
          const emptyPages = translated
            .filter((row) => row && row.emptyReason === 'model_empty')
            .map((row) => row.index)

          if (finalIncomplete != null) {
            const meta = await persistProgress(finalIncomplete)
            clearTranslationJob(hash)
            send({
              type: 'incomplete',
              error: emptyPages.length ? 'empty_translation' : 'incomplete',
              message: emptyPages.length
                ? `第 ${emptyPages.join('、')} 页译文为空；已保存其它页，可继续翻译重试空页`
                : `译文未完成，可从第 ${finalIncomplete} 页继续`,
              pages: translated,
              incompleteFrom: finalIncomplete,
              hash,
              archive: meta,
              pageCount: pages.length,
            })
            close()
            return
          }

          send({ type: 'progress', phase: 'saving', message: '正在保存档案…' })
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
              translationIncompleteFrom: null,
            })
          } catch (error) {
            meta = {
              hash,
              persistError: error instanceof Error ? error.message : String(error),
              translationIncompleteFrom: null,
            }
          }

          clearTranslationJob(hash)
          send({
            type: 'done',
            ok: true,
            fileName,
            provider,
            model,
            hash,
            pageCount: pages.length,
            pages: translated,
            archive: meta,
            libraryRoot: libraryRoot(),
            incompleteFrom: null,
          })
          close()
        } catch (error) {
          send({
            type: 'error',
            error: 'internal',
            message: error instanceof Error ? error.message : String(error),
            pages: [],
            hash,
          })
          close()
        } finally {
          await flushLogs()
          request.signal?.removeEventListener?.('abort', onAbort)
          if (activeTranslationCancels.get(hash) === cancelController) {
            activeTranslationCancels.delete(hash)
          }
          const job = getTranslationJob(hash)
          if (job?.running) {
            // Ensure we never leave a stuck running flag after unexpected exits.
            clearTranslationJob(hash)
          }
        }
      },
    })

    return new Response(stream, {
      status: 200,
      headers: {
        'content-type': 'application/x-ndjson; charset=utf-8',
        'cache-control': 'no-store',
      },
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
    const reasoningEffort = typeof body.reasoningEffort === 'string' ? body.reasoningEffort.trim() : ''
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
      ...(reasoningEffort ? { reasoningEffort } : {}),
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
      pages: omitBackMatterFromPages(bundle.pages, 'translation'),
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
    const debugOnly = body.debugOnly === true

    // The `_debug/` layer is rebuilt from the stored PDF on every export so it always
    // reflects the code that is running now, not the code that translated the pages.
    let extraEntries = []
    try {
      const [meta, pages, pdfBytes, eventLog, translationLog] = await Promise.all([
        readMeta(hash),
        readPages(hash).catch(() => []),
        readPdf(hash).catch(() => null),
        readArchiveLog(hash, ARCHIVE_LOG_FILES.events),
        readArchiveLog(hash, ARCHIVE_LOG_FILES.translation),
      ])
      extraEntries = await buildDebugArtifacts({
        hash,
        meta,
        pages,
        pdfBytes,
        logs: { events: eventLog, translation: translationLog },
      })
    } catch (error) {
      // A diagnostics failure must never block the normal export.
      const reason = error instanceof Error ? error.message : String(error)
      extraEntries = [{
        name: `${DEBUG_DIR}/README.txt`,
        data: Buffer.from(`诊断层生成失败：${reason}\n\n常规导出文件（原文/译文/对话/笔记）不受影响。\n`, 'utf8'),
      }]
    }

    const { fileName, bytes } = await exportArchiveZip(hash, process.env, { extraEntries, debugOnly })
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

/* -------------------------------------------------------------------------- *
 * `_debug/` export layer
 *
 * 用户侧只需要原文/译文/对话/笔记，但插件优化必须有“证据”。这一层分两块：
 *   1) 可重算的：版面（每行坐标/字号/分区/角色）、成段结果、体检结论。导出时对存档
 *      里的 PDF 重新跑一遍抽取，所以它反映的是当前代码；代码改动后与历史译文之间的
 *      差异，本身就是“这次改动是否带来漂移”的证据。
 *   2) 不可重算的：每次模型调用的耗时/字数/重试、流事件时间线。翻译当时写进
 *      archives/<hash>/events.jsonl 与 translation-log.jsonl，这里只做搬运。
 * 所有文件都放在 `_debug/` 子目录，不与常规导出文件混在一起。
 * -------------------------------------------------------------------------- */

const DEBUG_DIR = '_debug'
const DEBUG_FORMAT_VERSION = 2

function csvCell(value) {
  const text = value == null ? '' : String(value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function formatLocal(ts) {
  const date = ts instanceof Date ? ts : new Date(ts)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} `
    + `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function countLogLines(text) {
  return String(text || '').split('\n').filter((line) => line.trim()).length
}

async function readJsonSafe(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'))
  } catch {
    return null
  }
}

async function pluginPackageInfo(overrideVersion) {
  const fallback = { name: 'literature-translation', version: overrideVersion || 'unknown' }
  if (overrideVersion) return fallback
  try {
    const pkg = await readJsonSafe(join(dirname(fileURLToPath(import.meta.url)), 'package.json'))
    if (pkg?.version) return { name: pkg.name || fallback.name, version: pkg.version }
  } catch {
    // Bundled builds may not ship package.json next to the module.
  }
  return fallback
}

async function pdfjsPackageVersion() {
  const pkg = await readJsonSafe(join(pdfjsRoot, 'package.json'))
  return pkg?.version || 'unknown'
}

/**
 * Hash of the actual extraction/translation code, taken from function sources.
 * Two export packages with the same fingerprint ran the same logic; different
 * fingerprints mean the numbers in `pages-summary.csv` are not directly comparable.
 */
function codeFingerprint() {
  const parts = [
    ['SYSTEM_PROMPT', SYSTEM_PROMPT],
    ['extractPdfPages', extractPdfPages],
    ['layoutPage', layoutPage],
    ['buildLineText', buildLineText],
    ['columnCut', columnCut],
    ['orderRows', orderRows],
    ['classify', classify],
    ['assembleParagraphs', assembleParagraphs],
    ['assignFrontMatterRoles', assignFrontMatterRoles],
    ['collapseFormulas', collapseFormulas],
    ['looksLikeFormula', looksLikeFormula],
    ['omitBackMatter', omitBackMatter],
  ].map(([key, value]) => (
    `${key}\n${typeof value === 'function' ? Function.prototype.toString.call(value) : String(value)}`
  ))
  return sha256Hex(Buffer.from(parts.join('\n\n'), 'utf8'))
}

function pipelineSnapshot() {
  return {
    formatVersion: DEBUG_FORMAT_VERSION,
    prompt: { hash: sha256Hex(Buffer.from(SYSTEM_PROMPT, 'utf8')), chars: SYSTEM_PROMPT.length },
    code: { fingerprint: codeFingerprint() },
    params: {
      maxCharsPerCall: MAX_CHARS_PER_CALL,
      prevSourceTailChars: PREV_SOURCE_TAIL_CHARS,
      prevTranslationTailChars: PREV_TRANSLATION_TAIL_CHARS,
      formula: {
        maxAlphaRatio: FORMULA_MAX_ALPHA_RATIO,
        minSymbolRatio: FORMULA_MIN_SYMBOL_RATIO,
        maxLongWordChars: FORMULA_MAX_LONG_WORD_CHARS,
        maxHeightFactor: FORMULA_MAX_HEIGHT_FACTOR,
      },
      layout: {
        note: '栏缝/行聚类阈值（clusterRows、columnCut、orderRows 内部常量）未在此展开；'
          + '以 code.fingerprint 为准，指纹相同的导出包才具备可比性。',
      },
    },
  }
}

/** Per-page metrics joined from the fresh extraction record and the persisted page row. */
function pageDebugRows({ records, pages, freshPages }) {
  const recordByIndex = new Map((records || []).map((r) => [Number(r.index), r]))
  const pageByIndex = new Map((pages || []).map((p) => [Number(p?.index), p]))
  const freshByIndex = new Map((freshPages || []).map((p) => [Number(p?.index), p]))
  const indexes = [...new Set([...recordByIndex.keys(), ...pageByIndex.keys(), ...freshByIndex.keys()]
    .filter((n) => Number.isFinite(n)))].sort((a, b) => a - b)
  const rows = []
  for (const index of indexes) {
    const record = recordByIndex.get(index) || null
    const page = pageByIndex.get(index) || null
    const fresh = freshByIndex.get(index) || null
    const blocks = record?.blocks || []
    const lines = record?.lines || []
    const droppedLines = record ? record.dropped.noise + record.dropped.chrome + record.dropped.marker : 0
    const roleCount = (role) => blocks.filter((b) => b.role === role).length
    const sourceChars = String(page?.sourceText || '').length
    const freshChars = fresh ? String(fresh.sourceText || '').length : null
    const translationChars = String(page?.translation || '').length
    const ratio = sourceChars ? Math.round((translationChars / sourceChars) * 100) / 100 : null
    const cover = Boolean(record?.cover || page?.cover || fresh?.cover)
    let status = page?.emptyReason || (translationChars ? 'ok' : (page ? 'untranslated' : 'missing'))
    // 当前版本把这一页判成封面，但档案里存着旧译文：状态以当前版本为准，旧译文另行提示。
    if (cover && status !== 'cover') status = 'cover'
    rows.push({
      index,
      status,
      blocks: blocks.length,
      sourceChars,
      freshChars,
      translationChars,
      ratio,
      lines: lines.length,
      droppedLines,
      bands: record?.bands ?? null,
      headings: blocks.filter((b) => b.role === 'heading').map((b) => b.text.trim()),
      subheadings: blocks.filter((b) => b.role === 'subheading').map((b) => b.text.trim()),
      captions: roleCount('caption'),
      formulas: roleCount('formula'),
      hasTitle: roleCount('title') > 0,
      hasAbstract: roleCount('abstract') > 0,
      hasKeywords: roleCount('keywords') > 0,
      cover,
      front: Boolean(record?.front || page?.front || fresh?.front),
      skipped: Boolean(page?.skipped),
      hasStoredTranslation: translationChars > 0,
    })
  }
  return rows
}

function medianOf(values) {
  const list = values.filter((v) => typeof v === 'number' && Number.isFinite(v)).sort((a, b) => a - b)
  if (!list.length) return null
  return list[Math.floor(list.length / 2)]
}

/** Automated health checks: what a human would look for when scanning 180 pages. */
function diagnosticsChecks(rows, context = {}) {
  const checks = []
  const add = (level, code, message, page = null) => checks.push({ level, code, page, message })
  if (context.extractError) add('error', 'extract_failed', `重新抽取 PDF 失败：${context.extractError}`)
  if (!rows.length) {
    add('error', 'no_pages', '没有任何页面记录')
    return checks
  }

  const front = rows.find((r) => r.front)
  if (!front) add('warn', 'front_missing', '没有识别到论文首页（篇名/摘要所在页）')
  else {
    if (!front.hasTitle) add('warn', 'front_no_title', '首页没有识别到篇名（title 块为空）', front.index)
    if (!front.hasAbstract) add('warn', 'front_no_abstract', '首页没有识别到摘要（abstract 块为空）', front.index)
    if (!front.hasKeywords) add('info', 'front_no_keywords', '首页没有识别到关键词行', front.index)
  }

  // 「译/源字符比」用全文典型值做基准，避免不同语言/领域被一个固定阈值误伤。
  const typicalRatio = medianOf(rows.filter((r) => r.status === 'ok').map((r) => r.ratio))
  const lowRatio = typicalRatio ? Math.max(0.15, Math.round(typicalRatio * 50) / 100) : 0.2
  const highRatio = typicalRatio ? Math.max(3, Math.round(typicalRatio * 400) / 100) : 3

  for (const row of rows) {
    if (row.status === 'ok') {
      if (row.ratio != null && row.ratio < lowRatio) {
        add('warn', 'ratio_low', `译文只有原文的 ${Math.round(row.ratio * 100)}%（全文典型 ${Math.round((typicalRatio || 0) * 100)}%），疑似漏译或截断`, row.index)
      } else if (row.ratio != null && row.ratio > highRatio) {
        add('warn', 'ratio_high', `译文长度是原文的 ${row.ratio} 倍（全文典型 ${typicalRatio}），疑似重复或夹带解释`, row.index)
      }
    } else if (row.status === 'untranslated') {
      add('warn', 'untranslated', '本页有原文但没有译文', row.index)
    } else if (row.status === 'model_empty') {
      add('warn', 'model_empty', '模型返回空内容，已标为未完成', row.index)
    } else if (row.status === 'back_matter') {
      add('info', 'back_matter', '本页判定为文末无关内容，已省略译文', row.index)
    } else if (row.status === 'cover') {
      add('info', 'cover', '封面页，按设计跳过', row.index)
      if (row.hasStoredTranslation) {
        add('info', 'cover_has_translation', '当前版本判定为封面页，但档案里存有旧译文（旧版本未识别封面），译文仅供参考', row.index)
      }
    } else if (row.status === 'no_source') {
      add('info', 'no_source', '本页没有可抽取文本（可能是纯图页）', row.index)
    }
    const totalLines = row.lines + row.droppedLines
    if (row.lines > 0 && totalLines > 10 && row.droppedLines / totalLines > 0.5) {
      add('info', 'many_lines_dropped', `丢弃了 ${row.droppedLines}/${totalLines} 行刊头/噪声行，若正文缺失需检查 isNoise/isJournalChrome`, row.index)
    }
    if (row.status === 'ok' && row.blocks === 0 && row.sourceChars > 0) {
      add('warn', 'blocks_missing', '有原文但抽取出 0 个文本块', row.index)
    }
    // 抽取层改动后，旧档案里的 sourceText 与当前代码重抽的结果不一致——正是“漂移”的证据。
    if (row.freshChars != null && row.sourceChars > 0) {
      const diff = Math.abs(row.freshChars - row.sourceChars)
      if (diff > 120 && diff / Math.max(row.sourceChars, 1) > 0.2) {
        add('info', 'source_drift', `档案里的原文 ${row.sourceChars} 字，当前版本重抽为 ${row.freshChars} 字；差异来自版本变更`, row.index)
      }
    }
  }

  // 同一标题在相邻页重复，是模型把上一页标题重打一遍的典型症状。
  for (let i = 1; i < rows.length; i += 1) {
    const prev = rows[i - 1]
    const cur = rows[i]
    if (!prev.headings.length || !cur.headings.length) continue
    const repeated = cur.headings.find((h) => prev.headings.includes(h))
    if (repeated) add('warn', 'heading_repeat', `标题「${repeated}」在相邻页重复出现`, cur.index)
  }

  // 同一小节编号在多页出现（曾被“2.1 重复”坑过）。
  const headingPages = new Map()
  for (const row of rows) {
    for (const heading of [...row.headings, ...row.subheadings]) {
      const num = heading.match(/^(\d+(?:\.\d+){0,2})/)?.[1] || ''
      if (!num) continue
      const entry = headingPages.get(num) || { pages: [], text: heading }
      entry.pages.push(row.index)
      headingPages.set(num, entry)
    }
  }
  for (const [num, entry] of headingPages) {
    if (entry.pages.length > 1) {
      add('warn', 'section_number_repeat', `小节编号 ${num}（${entry.text}）出现在第 ${entry.pages.join('、')} 页`, entry.pages[entry.pages.length - 1])
    }
  }

  const formulaPages = rows.filter((r) => r.formulas > 0)
  if (formulaPages.length) {
    add('info', 'formula_placeholders', `共 ${formulaPages.reduce((n, r) => n + r.formulas, 0)} 处公式占位，分布在第 ${formulaPages.map((r) => r.index).join('、')} 页`)
  }
  return checks
}

function diagnosticsMarkdown({ hash, meta, rows, checks, pipeline, pdfInfo, extractError }) {
  const count = (status) => rows.filter((r) => r.status === status).length
  const warn = checks.filter((c) => c.level === 'warn' || c.level === 'error')
  const lines = [
    '# 诊断报告',
    '',
    `- 文献：${meta?.fileName || '未知'}`,
    `- 哈希：${hash}`,
    `- 页数：${rows.length}（已译 ${count('ok')}，未译 ${count('untranslated')}，模型空回 ${count('model_empty')}，文末省略 ${count('back_matter')}，无文本 ${count('no_source')}，封面 ${count('cover')}）`,
    `- 导出时间：${formatLocal(new Date())}`,
    `- 代码指纹：${pipeline.code.fingerprint.slice(0, 16)}…（完整值见 manifest.json）`,
    `- 提示词指纹：${pipeline.prompt.hash.slice(0, 16)}…`,
    '',
  ]
  if (extractError) {
    lines.push('> 本轮未能重新抽取 PDF（见下方检查项），版面/块/逐页指标可能不完整。', '')
  }

  lines.push('## 结论速览', '')
  if (!warn.length) {
    lines.push('- 自动检查没有发现需要关注的页。')
  } else {
    const codes = [...new Set(warn.map((c) => c.code))]
    lines.push(`- 共 ${warn.length} 条需要关注：${codes.join('、')}`)
  }
  const flaggedPages = [...new Set(warn.map((c) => c.page).filter((p) => p != null))]
  lines.push(flaggedPages.length
    ? `- 涉及页码：${flaggedPages.join('、')}`
    : '- 没有可疑页')
  lines.push('')

  if (warn.length) {
    lines.push('## 需要关注的页', '', '| 页 | 级别 | 检查项 | 说明 |', '| --- | --- | --- | --- |')
    for (const c of warn) {
      lines.push(`| ${c.page ?? '-'} | ${c.level} | ${c.code} | ${String(c.message).replace(/\|/g, '\\|')} |`)
    }
    lines.push('')
  }

  lines.push('## 逐页指标', '')
  lines.push('| 页 | 状态 | 块 | 行 | 丢弃行 | 分区 | 源字符 | 重抽源字符 | 译字符 | 译/源 | 标题级 | 图注 | 公式 |')
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |')
  for (const r of rows) {
    lines.push(`| ${r.index} | ${r.status} | ${r.blocks} | ${r.lines} | ${r.droppedLines} | ${r.bands ?? '-'} | ${r.sourceChars} | ${r.freshChars ?? '-'} | ${r.translationChars} | ${r.ratio ?? '-'} | ${r.headings.length + r.subheadings.length} | ${r.captions} | ${r.formulas} |`)
  }
  lines.push('')

  const structure = rows.filter((r) => r.headings.length || r.subheadings.length)
  if (structure.length) {
    lines.push('## 章节骨架', '', '| 页 | 层级 | 标题 |', '| --- | --- | --- |')
    for (const r of structure) {
      for (const h of r.headings) lines.push(`| ${r.index} | H2 | ${h.replace(/\|/g, '\\|')} |`)
      for (const h of r.subheadings) lines.push(`| ${r.index} | H3 | ${h.replace(/\|/g, '\\|')} |`)
    }
    lines.push('')
  }

  const info = checks.filter((c) => c.level === 'info')
  if (info.length) {
    lines.push('## 按设计跳过的内容', '', '| 页 | 检查项 | 说明 |', '| --- | --- | --- |')
    for (const c of info) lines.push(`| ${c.page ?? '-'} | ${c.code} | ${String(c.message).replace(/\|/g, '\\|')} |`)
    lines.push('')
  }

  if (pdfInfo?.info && Object.keys(pdfInfo.info).length) {
    const info = pdfInfo.info
    lines.push('## PDF 元信息', '')
    for (const [key, value] of Object.entries(info)) {
      if (!value) continue
      lines.push(`- ${key}: ${value}`)
    }
    lines.push('')
  }

  lines.push('## 怎么用这份报告', '')
  lines.push('- 先看「需要关注的页」，再去 `compare.md` 对照该页原文与译文。')
  lines.push('- 怀疑抽取漏内容：查 `layout/pages.jsonl` 该页的 `lines` 与 `dropped` 计数。')
  lines.push('- 怀疑成段/分块问题：查 `blocks/pages.jsonl` 该页的 `role` 与 `text`。')
  lines.push('- 怀疑模型问题：查 `translation-log.jsonl` 该页的耗时、字数、重试次数。')
  lines.push('')
  return lines.join('\n')
}

function compareMarkdown(pages) {
  const list = [...(pages || [])].sort((a, b) => Number(a?.index) - Number(b?.index))
  if (!list.length) return '（没有页面记录）\n'
  const out = ['# 原文 / 译文对照', '', '按页并列，便于核对抽取与翻译是否对应。', '']
  for (const page of list) {
    out.push(`## 第 ${page.index} 页`, '')
    if (page.emptyReason) {
      const reason = {
        cover: '封面页，按设计跳过',
        no_source: '本页没有可抽取文本',
        back_matter: '本页判定为文末无关内容',
        model_empty: '模型返回空内容',
      }[page.emptyReason] || page.emptyReason
      out.push(`> ${reason}`, '')
    }
    out.push('### 原文', '', String(page.sourceText || '（空）').trim() || '（空）', '')
    out.push('### 译文', '', String(page.translation || '（空）').trim() || '（空）', '')
  }
  return `${out.join('\n').trimEnd()}\n`
}

function debugReadme() {
  return [
    '这个文件夹是插图插件自动生成的诊断材料，用来定位「为什么这一页译错了」。',
    '',
    '日常阅读只需要上级目录里的 translation.md / notes.md / chat.md，这里的文件不必打开。',
    '',
    '文件说明：',
    '  manifest.json            本次导出的环境与状态摘要（版本、指纹、页数、模型）',
    '  pdf-info.json            PDF 自带的元数据与每页尺寸',
    '  pipeline.json            抽取/翻译参数与代码指纹（判断两个包能否互相对比）',
    '  prompt/system.md         本次使用的系统提示词全文',
    '  prompt/hash.txt          提示词指纹',
    '  layout/pages.jsonl       每页一行：行级坐标、字号、分区、角色（排查顺序/丢内容）',
    '  blocks/pages.jsonl       每页一行：成段结果与角色（排查粘连/分割/多段）',
    '  pages-summary.csv        每页一行的指标表，可直接用表格软件打开',
    '  diagnostics.md           自动体检结论，先看这个',
    '  diagnostics.json         同上，结构化版本',
    '  compare.md               逐页「原文 vs 译文」对照',
    '  translation-log.jsonl    每次模型调用的耗时、字数、重试记录',
    '  events.jsonl             翻译过程事件时间线（含停止/恢复/失败）',
    '',
    '说明：layout / blocks / diagnostics 是导出时用当前版本代码重新抽取的结果，',
    '可能与当初生成译文时的版本不同；manifest.json 里的 codeFingerprint 可以用来判断。',
    'events.jsonl 与 translation-log.jsonl 是翻译当时写下的，无法事后重建。',
    '',
  ].join('\n')
}

/**
 * Build the `_debug/` zip entries. Pure-ish: reads nothing but the arguments and the
 * stored PDF, and never mutates the archive.
 */
export async function buildDebugArtifacts(input = {}) {
  const hash = String(input.hash || '')
  const meta = input.meta || {}
  const pages = Array.isArray(input.pages) ? input.pages : []
  const pdfBytes = input.pdfBytes || null
  const logs = input.logs || {}
  const records = []
  const pdfInfo = {}
  let extractError = ''
  let pdfPages = null
  if (pdfBytes) {
    try {
      pdfPages = await extractPdfPages(pdfBytes, { collect: records, pdfInfo })
    } catch (error) {
      extractError = error instanceof Error ? error.message : String(error)
    }
  } else {
    extractError = '档案中没有 PDF 副本'
  }

  const plugin = await pluginPackageInfo(input.pluginVersion)
  const pipeline = pipelineSnapshot()
  const rows = pageDebugRows({ records, pages, freshPages: pdfPages })
  const checks = diagnosticsChecks(rows, { extractError })
  const eventCount = countLogLines(logs.events)
  const translationCount = countLogLines(logs.translation)
  const exportedAt = new Date()

  const manifest = {
    formatVersion: DEBUG_FORMAT_VERSION,
    exportedAt: exportedAt.toISOString(),
    hash,
    fileName: meta?.fileName || '',
    plugin,
    runtime: {
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      pdfjs: await pdfjsPackageVersion(),
    },
    archive: {
      pageCount: meta?.pageCount ?? pdfPages?.length ?? null,
      pagesSaved: pages.length,
      translatedPages: pages.filter((p) => typeof p?.translation === 'string' && p.translation.trim()).length,
      createdAt: meta?.createdAt || null,
      updatedAt: meta?.updatedAt || null,
      translationIncompleteFrom: meta?.translationIncompleteFrom ?? null,
      provider: meta?.provider || null,
      model: meta?.model || null,
    },
    pdf: {
      sha256: hash,
      sizeBytes: pdfBytes ? pdfBytes.length : null,
      numPages: pdfInfo.numPages ?? pdfPages?.length ?? null,
    },
    fingerprints: {
      code: pipeline.code.fingerprint,
      prompt: pipeline.prompt.hash,
    },
    logs: { events: eventCount, translation: translationCount },
    diagnosis: {
      extractOk: !extractError,
      warnings: checks.filter((c) => c.level === 'warn' || c.level === 'error').length,
      informational: checks.filter((c) => c.level === 'info').length,
    },
    note: 'layout/blocks/diagnostics 由导出时的代码重新抽取生成；events/translation-log 为翻译当时的记录。',
  }

  const summaryHeader = [
    'page', 'status', 'blocks', 'lines', 'dropped_lines', 'bands',
    'source_chars', 'fresh_source_chars', 'translation_chars', 'ratio',
    'headings', 'subheadings', 'captions', 'formulas',
    'has_title', 'has_abstract', 'has_keywords', 'front', 'cover',
  ]
  const summaryLines = [summaryHeader.join(',')]
  for (const r of rows) {
    summaryLines.push([
      r.index, r.status, r.blocks, r.lines, r.droppedLines, r.bands ?? '',
      r.sourceChars, r.freshChars ?? '', r.translationChars, r.ratio ?? '',
      r.headings.length, r.subheadings.length, r.captions, r.formulas,
      r.hasTitle ? 1 : 0, r.hasAbstract ? 1 : 0, r.hasKeywords ? 1 : 0,
      r.front ? 1 : 0, r.cover ? 1 : 0,
    ].map(csvCell).join(','))
  }

  const ndjson = (list) => list.map((item) => JSON.stringify(item)).join('\n') + (list.length ? '\n' : '')
  const textFile = (text) => Buffer.from(text, 'utf8')

  return [
    { name: `${DEBUG_DIR}/README.txt`, data: textFile(debugReadme()) },
    { name: `${DEBUG_DIR}/manifest.json`, data: textFile(`${JSON.stringify(manifest, null, 2)}\n`) },
    { name: `${DEBUG_DIR}/pdf-info.json`, data: textFile(`${JSON.stringify({ ...pdfInfo, generatedAt: exportedAt.toISOString() }, null, 2)}\n`) },
    { name: `${DEBUG_DIR}/pipeline.json`, data: textFile(`${JSON.stringify(pipeline, null, 2)}\n`) },
    { name: `${DEBUG_DIR}/prompt/system.md`, data: textFile(`${SYSTEM_PROMPT}\n`) },
    { name: `${DEBUG_DIR}/prompt/hash.txt`, data: textFile(`${pipeline.prompt.hash}\n`) },
    { name: `${DEBUG_DIR}/layout/pages.jsonl`, data: textFile(ndjson(records)) },
    { name: `${DEBUG_DIR}/blocks/pages.jsonl`, data: textFile(ndjson(records.map((r) => ({ index: r.index, cover: r.cover, front: r.front, blocks: r.blocks })))) },
    { name: `${DEBUG_DIR}/pages-summary.csv`, data: textFile(`${summaryLines.join('\n')}\n`) },
    { name: `${DEBUG_DIR}/diagnostics.md`, data: textFile(`${diagnosticsMarkdown({ hash, meta, rows, checks, pipeline, pdfInfo, extractError })}\n`) },
    { name: `${DEBUG_DIR}/diagnostics.json`, data: textFile(`${JSON.stringify({ hash, generatedAt: exportedAt.toISOString(), extractError, rows, checks }, null, 2)}\n`) },
    { name: `${DEBUG_DIR}/compare.md`, data: textFile(compareMarkdown(pages)) },
    { name: `${DEBUG_DIR}/translation-log.jsonl`, data: textFile(String(logs.translation || '')) },
    { name: `${DEBUG_DIR}/events.jsonl`, data: textFile(String(logs.events || '')) },
  ]
}

/**
 * @param {Buffer} pdfBytes
 * @returns {Promise<Array<{ index: number, sourceText: string }>>}
 */
const SUP = { '0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻','−':'⁻',',':',','a':'ᵃ','b':'ᵇ','c':'ᶜ','d':'ᵈ','e':'ᵉ','*':'*' }
const SUB = { '0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉' }

function mapChars(s, table) {
  return [...s].map(ch => table[ch] ?? ch).join('')
}
function collapseSpacedCaps(s) {
  return s.replace(/(?:\b[A-Z]\s+){2,}[A-Z]\b/g, m => m.replace(/\s+/g, ''))
}
/** Journal chrome (masthead, DOI block, licence, running head/foot) that never belongs to the paper body. */
function isJournalChrome(text) {
  const t = text.replace(/\s+/g, ' ').trim()
  if (!t) return true
  if (/^(?:journal of|materials chemistry [ab]|chemical science|nanoscale|the analyst|lab on a chip)$/i.test(t)) return true
  if (/^journal of materials chemistry [ab]$/i.test(t)) return true
  // 双栏期刊的页眉常把刊名和栏目名拼在一行：「Paper Journal of Materials Chemistry A」。
  if (/^(?:paper|article|communication|review|perspective)\s+journal of materials chemistry [ab]$/i.test(t)) return true
  if (/^journal of materials chemistry [ab]\s+(?:paper|article|communication|review|perspective)$/i.test(t)) return true
  if (/^(?:paper|article|communication|review|perspective|minireview|highlight|edge article|frontiers?)$/i.test(t)) return true
  if (/^cite this:/i.test(t)) return true
  if (/^published on /i.test(t)) return true
  if (/^licence and permissions/i.test(t)) return true
  if (/^view article online/i.test(t)) return true
  if (/^downloaded (?:on|from|by) /i.test(t)) return true
  if (/^this journal is ©/i.test(t) || /^©\s*the royal society of chemistry/i.test(t)) return true
  if (/^accepted\s+\d/i.test(t) || /^received\s+\d/i.test(t) || /^first published/i.test(t)) return true
  if (/^doi:\s*10\./i.test(t) || /^https?:\/\/doi\.org\//i.test(t)) return true
  if (/^as featured in:?$/i.test(t)) return true
  if (/^as featured in:/i.test(t) && t.length < 60) return true
  if (/^showcasing research from/i.test(t)) return true
  if (/^image reproduced by permission/i.test(t)) return true
  if (/^registered charity number/i.test(t)) return true
  if (/^see .{0,90} et al\.?$/i.test(t)) return true
  if (/^rsc\.li\//i.test(t)) return true
  if (/^issn\b/i.test(t)) return true
  // Running head/foot: journal name plus the printed page number.
  if (/(?:j\.\s*mater\.\s*chem\.|chem\.\s*commun\.|chem\.\s*sci\.|nanoscale)/i.test(t) && /\|\s*\d{3,5}\s*$/.test(t)) return true
  if (/^[A-Z][A-Za-z.&' ]{2,40}\s*\|\s*\d{3,5}$/.test(t)) return true
  if (/^\d{3,5}\s*\|/.test(t)) return true
  return false
}

/**
 * 版面抽取分三段：
 *   1) 几何分区——先把文本项聚成「行」（同一基线），再把行按「行内片段」的横向覆盖
 *      递归地沿栏间空白切分（XY-cut）；
 *   2) 阅读顺序——跨栏元素（通栏标题、跨栏摘要、跨栏图注）先摘出来，再按栏从左到右；
 *   3) 行/段落组装——在每个叶子分区内按顺序成行，交回上层做语义分类。
 *
 * 切分单位是「行」而不是「文本项」：同一个基线上的行内空白会把一行拆成多个片段，
 * 若按片段分配，通栏摘要的碎片就会被错分进某一栏（曾导致摘要被拆到左右两栏里）。
 */

/** 基线聚类：大字号做锚点，小字号（上标、孤立符号）就近吸附。 */
function clusterRows(tokens, baseH) {
  const anchorH = Math.max(6.2, baseH * 0.8)
  const rows = []
  const anchors = tokens.filter(t => t.h >= anchorH).sort((a, b) => b.y - a.y || a.x - b.x)
  for (const t of anchors) {
    let row = rows.find(r => Math.abs(r.y - t.y) <= 2.3)
    if (!row) {
      row = { y: t.y, tokens: [] }
      rows.push(row)
    }
    row.tokens.push(t)
    row.y = (row.y * (row.tokens.length - 1) + t.y) / row.tokens.length
  }
  for (const t of tokens.filter(x => !(x.h >= anchorH))) {
    let best = null
    let bestDy = Infinity
    for (const row of rows) {
      const dy = t.y - row.y
      if (dy < -3.2 || dy > 6.5) continue
      const ady = Math.abs(dy)
      if (ady < bestDy) { bestDy = ady; best = row }
    }
    if (best) best.tokens.push(t)
    else rows.push({ y: t.y, tokens: [t] })
  }
  return rows.sort((a, b) => b.y - a.y)
}

/**
 * 把一行切成若干「行片段」。切分阈值按字号取（约 0.75 倍字号），而不是写死的 14pt：
 * 正文分栏的空隙通常 8–13pt，小于旧阈值就会被拼成一行，出现跨栏粘连词。
 */
function rowRuns(row, baseH) {
  const gapLimit = Math.max(6, baseH * 0.75)
  const sorted = [...row.tokens].sort((a, b) => a.x - b.x)
  const runs = []
  let cur = []
  const flush = () => {
    if (!cur.length) return
    runs.push({
      y: row.y,
      h: Math.max(...cur.map(t => t.h), 0),
      x0: Math.min(...cur.map(t => t.x)),
      x1: Math.max(...cur.map(t => t.x + Math.max(t.w, 0))),
      tokens: cur,
    })
    cur = []
  }
  for (const t of sorted) {
    if (cur.length) {
      const prev = cur[cur.length - 1]
      const gap = t.x - (prev.x + Math.max(prev.w, 0))
      if (gap > gapLimit) flush()
    }
    cur.push(t)
  }
  flush()
  return runs
}

function runsBox(runs) {
  let x0 = Infinity
  let x1 = -Infinity
  let yTop = -Infinity
  let yBottom = Infinity
  for (const r of runs) {
    if (r.x0 < x0) x0 = r.x0
    if (r.x1 > x1) x1 = r.x1
    const top = r.y + r.h * 0.85
    const bottom = r.y - r.h * 0.25
    if (top > yTop) yTop = top
    if (bottom < yBottom) yBottom = bottom
  }
  return { x0, x1, yTop, yBottom }
}

function rowsBox(rows) {
  return runsBox(rows.flatMap(r => r.runs))
}

/** 行对象：同一基线的全部片段，供分区递归使用。 */
function buildRows(tokens, baseH) {
  return clusterRows(tokens, baseH)
    .map(row => ({ y: row.y, runs: rowRuns(row, baseH) }))
    .sort((a, b) => b.y - a.y)
}

/**
 * 把片段的横向覆盖累加成 1pt 一格的分箱，用来找「几乎没有字经过」的竖向空白带。
 * 只统计剖面片段（不计通栏元素），否则通栏标题会把栏缝填满。
 */
function coverageProfile(runs, x0, x1) {
  if (!runs.length) return null
  const origin = Math.floor(x0)
  const size = Math.max(Math.ceil(x1) - origin + 1, 2)
  const counts = new Int32Array(size)
  for (const r of runs) {
    const a = Math.max(0, Math.floor(r.x0) - origin)
    const b = Math.min(size - 1, Math.ceil(r.x1) - origin)
    for (let i = a; i <= b; i += 1) counts[i] += 1
  }
  return { origin, counts }
}

/**
 * 找一个可切的栏缝，并检查它像不像「真栏」：
 * 两侧各至少 3 行、各自纵跨区域 25% 以上、跨缝的行占比不超过 40%；
 * 一侧明显偏窄时，只有它是标签/边栏列（全是短行）才算成立。
 */
function columnCut(node, ctx) {
  const runs = node.rows.flatMap(r => r.runs)
  if (!runs.length || node.rows.length < 3) return null
  const regionWidth = Math.max(node.x1 - node.x0, 1)
  // 跨栏元素（通栏标题、通栏摘要、跨栏图注）会横穿栏缝，若计入投影就再也切不开；
  // 先用「宽度不超过区域一半」的片段绘制竖向空白剖面，这是分区能否成立的前提。
  const profileRuns = runs.filter(r => (r.x1 - r.x0) <= regionWidth * 0.55)
  if (profileRuns.length < 6) return null
  const minItemWidth = Math.max(10, ctx.pageWidth * 0.02)
  const bins = coverageProfile(profileRuns.filter(r => r.x1 - r.x0 >= minItemWidth), node.x0, node.x1)
  if (!bins) return null
  const minGap = Math.max(8, ctx.baseH)
  // 允许极少量片段「擦过」栏缝（论文首页作者行、越界的单个词），阈值按片段总数取 6%。
  const tol = Math.max(1, Math.round(profileRuns.length * 0.06))
  let best = null
  let start = -1
  for (let i = 0; i <= bins.counts.length; i += 1) {
    const light = i < bins.counts.length && bins.counts[i] <= tol
    if (light) {
      if (start < 0) start = i
      continue
    }
    if (start < 0) continue
    const gapStart = bins.origin + start
    const gapEnd = bins.origin + i
    start = -1
    const width = gapEnd - gapStart
    if (width < minGap) continue
    const mid = (gapStart + gapEnd) / 2
    const rel = (mid - node.x0) / regionWidth
    if (rel < 0.2 || rel > 0.8) continue
    const leftCount = runs.filter(r => r.x1 <= gapStart + 1).length
    const rightCount = runs.filter(r => r.x0 >= gapEnd - 1).length
    const balance = Math.min(leftCount, rightCount) / Math.max(runs.length, 1)
    // 栏缝要够宽、两侧也要相当：偏宽的空白带若明显失衡（如正文右边一大片留白），
    // 更像是页面边缘而不是分栏界限。
    const score = width * (0.35 + Math.min(balance, 0.5))
    if (!best || score > best.score) best = { gapStart, gapEnd, width, score, balance }
  }
  if (!best) return null
  if (process.env.DSH_LAYOUT_DEBUG) {
    console.error(`[cut] gap=[${best.gapStart.toFixed(1)},${best.gapEnd.toFixed(1)}] w=${best.width.toFixed(1)} bal=${best.balance.toFixed(2)} runs=${runs.length} width=${regionWidth.toFixed(0)}`)
  }

  const dbg = (why) => { if (process.env.DSH_LAYOUT_DEBUG) console.error(`[cut:reject] ${why}`) }
  // 栏边线：一栏里最常见（众数）的左起点，用来判断某行是否真的按两栏排布。
  const colEdge = (runsOfSide) => {
    const counts = new Map()
    for (const r of runsOfSide) {
      const key = Math.round(r.x0)
      counts.set(key, (counts.get(key) || 0) + 1)
    }
    let edge = null
    let bestCount = 0
    for (const [key, count] of counts) {
      if (count > bestCount) { bestCount = count; edge = key }
    }
    return edge
  }
  const leftEdge = colEdge(runs.filter(r => r.x1 <= best.gapStart + 1))
  const rightEdge = colEdge(runs.filter(r => r.x0 >= best.gapEnd - 1))
  // 段首缩进通常 1–2 个字宽，容差按 2.2 倍字号给，避免把缩进的段首行判成跨栏。
  const edgeTol = Math.max(6, ctx.baseH * 2.2)

  const leftRows = []
  const rightRows = []
  const spanRows = []
  const singleSide = []
  for (const row of node.rows) {
    const crosses = row.runs.some(r => r.x1 > best.gapStart + 1 && r.x0 < best.gapEnd - 1)
    if (crosses) {
      spanRows.push(row)
      continue
    }
    const ls = row.runs.filter(r => r.x1 <= best.gapStart + 1)
    const rs = row.runs.filter(r => r.x0 >= best.gapEnd - 1)
    if (ls.length && rs.length) {
      const alignedL = leftEdge == null || Math.abs(ls[0].x0 - leftEdge) <= edgeTol
      const alignedR = rightEdge == null || Math.abs(rs[0].x0 - rightEdge) <= edgeTol
      if (alignedL && alignedR) {
        leftRows.push({ y: row.y, runs: ls })
        rightRows.push({ y: row.y, runs: rs })
      } else {
        // 两侧都有碎片但起点不贴栏边线：通栏段落被行内空白切碎的结果，整行算跨栏。
        spanRows.push(row)
      }
      continue
    }
    if (ls.length) singleSide.push({ row, side: 'left', runs: ls })
    else if (rs.length) singleSide.push({ row, side: 'right', runs: rs })
    else spanRows.push(row)
  }

  // 通栏块内部的短行（篇名第二行、作者行的末段）本身不跨缝，起点又不在任何一栏的边线上；
  // 它们与跨栏行紧邻，按邻接关系回收进跨栏块，否则会被当成某一栏的第一行塞进正文。
  let changed = true
  let guard = 0
  while (changed && guard < 6) {
    changed = false
    guard += 1
    const spanYs = spanRows.map(r => r.y)
    for (let i = singleSide.length - 1; i >= 0; i -= 1) {
      const item = singleSide[i]
      const edge = item.side === 'left' ? leftEdge : rightEdge
      if (edge == null) continue
      if (Math.abs(item.runs[0].x0 - edge) <= edgeTol) continue
      if (!spanYs.some(y => Math.abs(y - item.row.y) <= ctx.baseH * 2.5)) continue
      spanRows.push(item.row)
      singleSide.splice(i, 1)
      changed = true
    }
  }
  for (const item of singleSide) {
    if (item.side === 'left') leftRows.push({ y: item.row.y, runs: item.runs })
    else rightRows.push({ y: item.row.y, runs: item.runs })
  }

  if (leftRows.length < 3 || rightRows.length < 3) {
    dbg(`rows-too-few left=${leftRows.length} right=${rightRows.length}`)
    return null
  }
  if (spanRows.length > node.rows.length * 0.55) {
    dbg(`too-many-span-rows ${spanRows.length}/${node.rows.length}`)
    return null
  }
  const boxL = rowsBox(leftRows)
  const boxR = rowsBox(rightRows)
  // 纵跨要求按「两栏合计的高度」衡量，而不是整页高度：整页里可能有一大块插图，
  // 正文只占下半页，用整页高度做分母会把正常的两栏判成「一侧太短」。
  const colSpan = Math.max(
    Math.max(boxL.yTop, boxR.yTop) - Math.min(boxL.yBottom, boxR.yBottom),
    1,
  )
  // 一侧只有寥寥几行（插图边的注解、孤立的表注）时不值得切；但一侧本来就短
  // （右栏文字被图占位，只剩上半页）是正常版面，所以门槛放低到 3 行高或整幅的 12%。
  const sideMin = Math.max(ctx.baseH * 3, colSpan * 0.12)
  if (boxL.yTop - boxL.yBottom < sideMin) { dbg(`left-too-short ${(boxL.yTop - boxL.yBottom).toFixed(0)}/${colSpan.toFixed(0)} rows=${leftRows.length}`); return null }
  if (boxR.yTop - boxR.yBottom < sideMin) { dbg(`right-too-short ${(boxR.yTop - boxR.yBottom).toFixed(0)}/${colSpan.toFixed(0)} rows=${rightRows.length}`); return null }

  // 用「栏区横向跨度」而不是行内片段的宽度中位数：行内空白会把一行切成很多碎片，
  // 中位数会被这些碎片拉低，跨度则稳定反映这一侧的版心宽度。
  const widthL = boxL.x1 - boxL.x0
  const widthR = boxR.x1 - boxR.x0
  const minColWidth = ctx.baseH * 7
  if (Math.max(widthL, widthR) < minColWidth) {
    dbg(`too-narrow widthL=${widthL} widthR=${widthR}`)
    return null
  }
  if (Math.min(widthL, widthR) < minColWidth) {
    const narrowRows = widthL <= widthR ? leftRows : rightRows
    const narrowRuns = narrowRows.flatMap(r => r.runs)
    if (narrowRows.length < 3) { dbg('narrow-side-too-few'); return null }
    if (narrowRuns.some(r => (r.x1 - r.x0) > minColWidth)) { dbg('narrow-side-not-labels'); return null }
  }
  return { ...best, left: leftRows, right: rightRows, spans: spanRows }
}

/**
 * 递归下降并按阅读顺序展开：跨栏元素先摘（在栏区上方的先行、下方的收尾），
 * 再依次展开左栏、右栏。
 */
function orderRows(node, ctx, depth = 0) {
  if (depth > 6 || node.rows.length < 2) return [{ rows: node.rows }]
  const cut = columnCut(node, ctx)
  if (!cut) return [{ rows: node.rows }]
  const colBox = rowsBox([...cut.left, ...cut.right])
  const above = []
  const below = []
  const inside = []
  for (const row of cut.spans) {
    if (row.y >= colBox.yTop - ctx.baseH * 0.5) above.push(row)
    else if (row.y <= colBox.yBottom + ctx.baseH * 0.5) below.push(row)
    else inside.push(row)
  }
  const asBand = (rows) => (rows.length
    ? [{ rows: [...rows].sort((a, b) => b.y - a.y) }]
    : [])
  return [
    ...asBand(above),
    ...asBand(inside),
    ...orderRows({ rows: cut.left, ...rowsBox(cut.left) }, ctx, depth + 1),
    ...orderRows({ rows: cut.right, ...rowsBox(cut.right) }, ctx, depth + 1),
    ...asBand(below),
  ]
}

/** 一个叶子分区内的行：按基线顺序逐个成行，片段按 x 拼回文本。 */
function linesForRows(rows, baseH) {
  return [...rows]
    .sort((a, b) => b.y - a.y)
    .map(row => {
      const tokens = row.runs.flatMap(r => r.tokens).sort((a, b) => a.x - b.x)
      const mainH = Math.max(...row.runs.map(r => r.h), 0)
      return buildLineText(tokens, row.y, mainH)
    })
}

function buildLineText(tokens, rowY, mainH) {
  // 只有「短标记 + 明显偏离基线」才算上下标。以前按字号阈值判断，会把同一行里
  // 小一号的机构脚注（7pt vs 正文 9pt）当成下标，导致整段空格被吞掉、正文被粘连。
  const scripts = tokens.filter(t => {
    const sig = t.str.replace(/\s+/g, '')
    if (!sig || sig.length > 4) return false
    if (!(t.h > 0) || t.h >= mainH * 0.9) return false
    return t.y - rowY >= 1.0 || rowY - t.y >= 1.0
  })
  const base = tokens.filter(t => !scripts.includes(t))
  let text = ''
  let prev = null
  for (const it of tokens) {
    const isScript = scripts.includes(it)
    let piece = it.str
    if (isScript) {
      const kind = it.y >= rowY + 1.0 ? 'sup' : 'sub'
      piece = kind === 'sup' ? mapChars(piece.replace(/\s+/g, ''), SUP) : mapChars(piece.replace(/\s+/g, ''), SUB)
      it.script = kind
    }
    if (prev) {
      const gap = it.x - (prev.x + Math.max(prev.w, 0))
      // Ligatures ("fi", "fl", "ff") are sometimes emitted as their own glyph run with a
      // trailing space, which used to turn "fluorocarbon" into "fl uorocarbon".
      if (/(?:ffi|ffl|ff|fi|fl)\s$/.test(text) && /^[a-z]/.test(piece)) text = text.replace(/\s+$/, '')
      const ligatureTail = /(?:ffi|ffl|ff|fi|fl)$/.test(text) && /^[a-z]/.test(piece)
      if (!isScript && !prev.script && gap > 1.3 && !ligatureTail && !/\s$/.test(text) && !/^\s/.test(piece)) text += ' '
    }
    text += piece
    prev = it
  }
  text = collapseSpacedCaps(text.replace(/[ \t]+/g, ' ').replace(/\s+([,.;:)])/g, '$1').trim())
  text = text.replace(/^([a-dᵃᵇᶜᵈ])(?=[A-Z])/, '$1 ')
  text = text.replace(/#(?=\s*\(\d+\)\s*$)/, '')
  const x0 = Math.min(...tokens.map(t => t.x))
  const x1 = Math.max(...tokens.map(t => t.x + Math.max(t.w, 0)))
  const hs = base.map(t => t.h).filter(h => h > 0)
  const h = hs.length ? Math.max(...hs) : mainH
  const font = (base.find(t => t.font) || tokens[0]).font || ''
  return { text, x0, x1, y: rowY, h, font }
}

/** 整页入口：返回按阅读顺序排列的分区（bands）与逐行结果。 */
function layoutPage(items, pageWidth) {
  const tokens = normalizeTextItems(items)
  if (!tokens.length) return { baseH: 10, bands: [], lines: [] }
  const baseH = median(tokens.map(t => t.h).filter(h => h > 0)) || 10
  const rows = buildRows(tokens, baseH)
  const ctx = { pageWidth, baseH }
  const bands = orderRows({ rows, ...rowsBox(rows) }, ctx)
  const lines = []
  bands.forEach((band, index) => {
    for (const line of linesForRows(band.rows, baseH)) {
      line.band = index
      lines.push(line)
    }
  })
  return { baseH, bands, lines }
}

function isNoise(text) {
  const t = text.replace(/\s+/g, ' ').trim()
  if (!t) return true
  if (/^\d{1,6}$/.test(t)) return true
  if (/D\.\s*Wang et al\./i.test(t)) return true
  if (/Contents lists available/i.test(t) || /^ScienceDirect$/i.test(t)) return true
  if (/journal homepage:/i.test(t)) return true
  if (/doi\.org\//i.test(t) && t.length < 90) return true
  if (/^Received\s+\d/i.test(t)) return true
  if (/^Available online/i.test(t)) return true
  if (/Published by Elsevier/i.test(t) || /creativecommons\.org/i.test(t) || /open access article/i.test(t) || /^access article/i.test(t)) return true
  if (/Actuators/i.test(t) && /Physical/i.test(t)) return true
  if (/^Sensors and Actuators/i.test(t)) return true
  if (/^Physical\s+\d+\s*\(\d{4}\)/i.test(t)) return true
  return false
}

function normalizeTextItems(items) {
  const raw = []
  for (const item of items) {
    if (!item || typeof item.str !== 'string') continue
    const str = item.str.replace(/\u0000/g, '−')
    if (!str.trim()) continue
    raw.push({
      str,
      x: item.transform?.[4] ?? 0,
      y: item.transform?.[5] ?? 0,
      w: item.width || 0,
      h: item.height || 0,
      font: item.fontName || '',
    })
  }
  return raw
}

function joinHyphen(a, b) {
  const left = a.replace(/\s+$/, '')
  const right = b.replace(/^\s+/, '')
  if (/[A-Za-z]-$/.test(left) && /^[a-z]/.test(right)) return left.slice(0, -1) + right
  return null
}

function assembleParagraphs(lines, colLeft) {
  const paras = []
  let cur = null
  let prev = null
  const gaps = []
  for (let i = 1; i < lines.length; i++) {
    const g = lines[i - 1].y - lines[i].y
    if (g > 4 && g < 18) gaps.push(g)
  }
  gaps.sort((a, b) => a - b)
  const normal = gaps.length ? gaps[Math.floor(gaps.length * 0.35)] : 10

  for (const line of lines) {
    const structural = ['heading', 'subheading', 'title', 'author', 'affiliation', 'formula'].includes(line.role)
    // 机构/邮箱之类的附属信息行没有句末标点，若不在这里断开，正文第一句会被接到它后面。
    const metaTail = prev && (/@/.test(prev.text) || /^[†‡*]/.test(prev.text) || /E-mail/i.test(prev.text))
    const indented = colLeft != null && line.x0 > colLeft + 6 && (line.role === 'body' || line.role === 'abstract')
    const gap = prev ? prev.y - line.y : 0
    const bigGap = prev && gap > Math.max(normal * 1.55, 13)
    const roleChange = prev && prev.role !== line.role
    const startNew = !cur || structural || metaTail || indented || bigGap || roleChange
    if (startNew) {
      if (cur) paras.push(cur)
      cur = { role: line.role, text: line.text }
    } else {
      cur.text = joinHyphen(cur.text, line.text) ?? `${cur.text} ${line.text}`
    }
    prev = line
  }
  if (cur) paras.push(cur)
  return paras
}

/**
 * Papers are frequently preceded by a journal cover, a graphical abstract or a
 * "featured in" page, so the paper title cannot be assumed to live on PDF page 1.
 * The front matter is recognised from typography instead: the largest glyph run in
 * the upper part of the page that is not a numbered section heading.
 *
 * @returns true when this page looks like the article's first page.
 */
function assignFrontMatterRoles(lines) {
  const hs = lines.map(l => l.h).filter(h => h > 0)
  const bodyH = median(hs)
  if (!bodyH) return false
  // 按「分区顺序 + 基线」排序：分区是版面给出的阅读顺序，用它压过纯粹的 y 排序，
  // 边栏里的页码、刊头行才不会插进篇名和作者之间把前导区块截断。
  const ordered = [...lines].sort((a, b) => (a.band ?? 0) - (b.band ?? 0) || b.y - a.y || a.x0 - b.x0)
  const frontBand = ordered[0]?.band ?? 0
  const topY = ordered[0].y
  const bottomY = ordered[ordered.length - 1].y
  const span = Math.max(topY - bottomY, 1)
  const bigH = Math.max(bodyH * 1.55, 11.5)
  const startIdx = ordered.findIndex(l => l.h >= bigH
    && !/^\d+(?:\.\d+)*\.\s/.test(l.text)
    && !/^(?:Fig|Table|Scheme)\b/i.test(l.text)
    && l.text.replace(/\s/g, '').length >= 8)
  if (startIdx < 0) return false
  if (topY - ordered[startIdx].y > span * 0.45) return false

  const titleLines = []
  for (let i = startIdx; i < ordered.length; i += 1) {
    const line = ordered[i]
    if (line.h < bigH * 0.82) break
    const prevLine = titleLines[titleLines.length - 1]
    if (prevLine && prevLine.y - line.y > bigH * 2.2) break
    titleLines.push(line)
  }
  if (!titleLines.length) return false
  // Running-head superscripts and footnote daggers ride on the title baseline.
  const title = titleLines
    .map(l => l.text.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, '').replace(/[†‡*]+$/, '').trim())
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (title.replace(/\s/g, '').length < 12) return false
  titleLines.forEach((l, i) => { l.text = i === 0 ? title : '' })
  for (const l of titleLines) l.role = 'title'

  let cursor = ordered.indexOf(titleLines[titleLines.length - 1]) + 1
  const authorLines = []
  while (cursor < ordered.length) {
    const line = ordered[cursor]
    if ((line.band ?? 0) !== frontBand) break
    if (line.h > bigH * 0.92 || line.h < bodyH * 1.06) break
    const lastAuthor = authorLines[authorLines.length - 1]
    if (lastAuthor && lastAuthor.y - line.y > bodyH * 2.4) break
    authorLines.push(line)
    cursor += 1
  }
  for (const l of authorLines) l.role = 'author'

  const abstractLines = []
  while (cursor < ordered.length) {
    const line = ordered[cursor]
    if ((line.band ?? 0) !== frontBand) break
    if (/^\d+(?:\.\d+)*\.\s+\S/.test(line.text)) break
    if (/^(?:ABSTRACT|摘要)$/i.test(line.text.replace(/\s+/g, ''))) { cursor += 1; continue }
    if (/^(?:Keywords?|关键词|关键字)\s*[:：]?$/i.test(line.text.trim())) break
    const anchor = abstractLines[abstractLines.length - 1] || authorLines[authorLines.length - 1] || titleLines[titleLines.length - 1]
    if (anchor && anchor.y - line.y > bodyH * 3.2) break
    if (line.h > bodyH * 1.35) break
    abstractLines.push(line)
    cursor += 1
  }
  for (const l of abstractLines) l.role = 'abstract'

  const kwLabel = ordered.find(l => /^(?:Keywords?|关键词|关键字)\s*[:：]/i.test(l.text) || /^Keywords?$/i.test(l.text.trim()))
  if (kwLabel) {
    kwLabel.role = 'keywords-label'
    for (const l of ordered) {
      if (l === kwLabel || l.role !== 'body') continue
      if (l.y <= kwLabel.y && kwLabel.y - l.y <= bodyH * 3.6 && l.h <= bodyH * 1.3) l.role = 'keyword'
    }
  }

  // Affiliation footnote block (smaller type, institution names) — keep it out of the body.
  for (const l of ordered) {
    if (l.role !== 'body') continue
    if (l.h > bodyH * 1.05) continue
    if (!/(University|Institute|Department|School|Division|Laborator|Academy|College|E-mail:)/i.test(l.text)) continue
    l.role = 'affiliation'
  }
  return true
}

/** Cover / "as featured in" pages carry no paper text; skip them instead of translating chrome. */
function isCoverPage(lines) {
  const joined = lines.map(l => l.text).join('\n')
  const markers = [
    /as\s*featured\s*in/i,
    /showcasing\s*research\s*from/i,
    /image\s*reproduced\s*by\s*permission/i,
    /registered\s*charity\s*number/i,
    /^see\s.+et\s*al\./im,
    /^j\.\s*mater\.\s*chem\.\s*[ab],\s*\d{4}/im,
    /^volume\s*\d+/im,
  ]
  return markers.filter(re => re.test(joined)).length >= 2
}

/**
 * 公式的处理原则是「标注而不还原」：抽取层拿不到字符级排版信息，硬猜 LaTeX 只会更糟，
 * 而这个插件本身是左右对照，读者可以直接对着原文看公式。所以整行符号密集的公式
 * 统一替换成「公式（n）」占位；公式下面解释变量的行（where E is …）是普通文字行，
 * 照常保留、照常翻译——这也是这块最容易出错的地方，解释行必须留在正文里。
 */
const FORMULA_SYMBOLS = /[=≈≠≤≥±×÷→←∝∞∂∫∑∏√⁄⟨⟩]/
const FORMULA_EXPLAIN_EN = /^(?:where|here|in which|with|and|for|the|these|this|such|it|its|whereas|thus|when|as)\b/i
const FORMULA_EXPLAIN_ZH = /^(?:其中|式中|这里|即|而|若|当|由此)/
// 阈值单独命名：_debug/pipeline.json 会把它们写进导出包，改这里就等于改了导出记录。
const FORMULA_MAX_ALPHA_RATIO = 0.85
const FORMULA_MIN_SYMBOL_RATIO = 0.16
const FORMULA_MAX_LONG_WORD_CHARS = 8
const FORMULA_MAX_HEIGHT_FACTOR = 1.4

function looksLikeFormula(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim()
  if (!t) return false
  const sig = t.replace(/\s+/g, '')
  if (sig.length < 3 || sig.length > 200) return false
  if (/[。，；：、]/.test(t)) return false
  // 变量解释行常带等号（"where E = energy"），必须挡在公式之外。
  if (FORMULA_EXPLAIN_EN.test(t) || FORMULA_EXPLAIN_ZH.test(t)) return false
  if (/^(?:Fig|Table|Scheme|https?:|www\.|doi)\b/i.test(t)) return false
  if (!FORMULA_SYMBOLS.test(t)) return false
  const alpha = (sig.match(/[A-Za-z]/g) || []).length
  if (alpha / sig.length > FORMULA_MAX_ALPHA_RATIO) return false
  // 符号密度：正文里偶尔出现的 "C=O"、"E-mail" 这类带符号词组过不了这一关。
  const symbolRatio = (sig.match(/[^A-Za-z0-9]/g) || []).length / sig.length
  if (symbolRatio < FORMULA_MIN_SYMBOL_RATIO) return false
  const wordChars = (t.match(/[A-Za-z]{3,}/g) || []).reduce((n, w) => n + w.length, 0)
  if (wordChars > FORMULA_MAX_LONG_WORD_CHARS) return false
  return true
}

/** 公式行还要过一遍版面条件：不比正文大很多，也不是孤零零一个符号。 */
function isFormulaLine(line, bodyH) {
  if (!line || line.role !== 'body') return false
  if (!looksLikeFormula(line.text)) return false
  if (bodyH && line.h > bodyH * FORMULA_MAX_HEIGHT_FACTOR) return false
  return true
}

/** 公式编号通常写在行尾，形如 "(1)"、"(2a)"。 */
function formulaNumber(text) {
  const m = String(text || '').match(/\(\s*(\d{1,3}[a-z]?)\s*\)\s*$/)
  return m ? m[1] : ''
}

/**
 * 把连续的公式行合并成一条「公式（n）」占位。编号取同组最后一个带编号的行；
 * 已经带编号的行不会并入上一组（它自己就是一条独立公式）。
 */
function collapseFormulas(lines, baseH) {
  if (!lines.some(l => l.role === 'formula')) return lines
  const out = []
  let group = []
  const flush = () => {
    if (!group.length) return
    let num = ''
    for (let i = group.length - 1; i >= 0 && !num; i -= 1) num = formulaNumber(group[i].text)
    out.push({
      role: 'formula',
      band: group[0].band,
      y: group[0].y,
      h: group[0].h,
      x0: Math.min(...group.map(l => l.x0)),
      x1: Math.max(...group.map(l => l.x1)),
      font: group[0].font || '',
      text: num ? `公式（${num}）` : '公式',
      formulaLines: group.length,
    })
    group = []
  }
  const ordered = [...lines].sort((a, b) => (a.band ?? 0) - (b.band ?? 0) || b.y - a.y)
  for (const line of ordered) {
    if (line.role !== 'formula') {
      flush()
      out.push(line)
      continue
    }
    if (group.length) {
      const prev = group[group.length - 1]
      const gap = prev.y - line.y
      if ((prev.band ?? 0) !== (line.band ?? 0) || gap > Math.max(baseH * 3, 24) || formulaNumber(prev.text)) flush()
    }
    group.push(line)
  }
  flush()
  return out
}

function classify(line) {
  const t = line.text.replace(/\s+/g, ' ').trim()
  const compact = t.replace(/\s+/g, '')
  if (/^ABSTRACT$/i.test(compact)) return 'abstract-label'
  if (/^ARTICLEINFO$/i.test(compact)) return 'info-label'
  if (/^Keywords:?$/i.test(t)) return 'keywords-label'
  // 图注：编号后接大写单词才算（"Fig. 3 Wetting…"），正文里的 "Fig. 3c and S8†…"
  // 是引用不是图注，原来的纯编号匹配会把整句正文拽进图注块。
  if (/^(?:Fig(?:ure)?|Table|Scheme)\.?\s*S?\d+\s+[A-Z]/.test(t)) return 'caption'
  if (/^(?:Fig|Table|Scheme)\.?\s*S?\d+\.?$/.test(t)) return 'caption'
  // 章节标题：编号 + 以大写/数字开头的短语，且不含句中逗号冒号。
  const sec = t.match(/^(\d+(?:\.\d+){0,2})\.?\s+([^.;]+)$/)
  if (sec && sec[2].length <= 80 && /^[A-Z0-9]/.test(sec[2]) && !/[,;:!?]/.test(sec[2])) {
    return sec[1].includes('.') ? 'subheading' : 'heading'
  }
  if (/Corresponding authors?/i.test(t) || /^E-mail addresses:/i.test(t)) return 'correspondence'
  // 脚注符号行（† 补充材料、‡ 共同一作）属于版面上的附属信息，不该混进正文流。
  if (/^[†‡*]\s*\S/.test(t)) return 'affiliation'
  if (line.h > 0 && line.h <= 6.7 && /University|Institute|Department|School|Division|Sweden|China|Kingdom/i.test(t)) return 'affiliation'
  return 'body'
}

function median(nums) {
  if (!nums.length) return null
  const a = [...nums].sort((x, y) => x - y)
  return a[Math.floor(a.length / 2)]
}

function round2(n) {
  const value = Number(n)
  if (!Number.isFinite(value)) return null
  return Math.round(value * 100) / 100
}

/**
 * @param {Buffer|Uint8Array} pdfBytes
 * @param {{ collect?: Array, pdfInfo?: object }} [options] `collect` receives one layout
 *   record per page (lines, blocks, dropped-line counters) for the `_debug/` export layer;
 *   extraction results are identical with or without it.
 */
async function extractPdfPages(pdfBytes, options = {}) {
  const pdfjs = await import(pathToFileURL(pdfjsPath).href)
  const doc = await pdfjs.getDocument({ data: new Uint8Array(pdfBytes), useSystemFonts: true, disableWorker: true }).promise
  const pages = []
  const collect = Array.isArray(options.collect) ? options.collect : null
  const pdfInfo = options.pdfInfo && typeof options.pdfInfo === 'object' ? options.pdfInfo : null
  if (pdfInfo) {
    pdfInfo.numPages = doc.numPages
    pdfInfo.pageSizes = []
    try {
      const meta = await doc.getMetadata()
      const info = meta?.info || {}
      pdfInfo.info = {
        title: info.Title || '',
        author: info.Author || '',
        subject: info.Subject || '',
        keywords: info.Keywords || '',
        creator: info.Creator || '',
        producer: info.Producer || '',
        creationDate: info.CreationDate || '',
        modDate: info.ModDate || '',
        pdfFormatVersion: info.PDFFormatVersion || '',
        isAcroFormPresent: Boolean(info.IsAcroFormPresent),
        isLinearized: Boolean(info.IsLinearized),
      }
    } catch {
      pdfInfo.info = {}
    }
  }
  let frontSeen = false
  for (let index = 1; index <= doc.numPages; index++) {
    const page = await doc.getPage(index)
    const viewport = page.getViewport({ scale: 1 })
    const content = await page.getTextContent()
    const layout = layoutPage(content.items, viewport.width)
    const record = collect
      ? {
        index,
        width: round2(viewport.width),
        height: round2(viewport.height),
        baseH: round2(layout.baseH),
        rawLines: layout.lines.length,
        bands: layout.bands.length,
        dropped: { noise: 0, chrome: 0, marker: 0 },
        cover: false,
        front: false,
        lines: [],
        blocks: [],
      }
      : null
    if (pdfInfo) pdfInfo.pageSizes.push({ index, width: round2(viewport.width), height: round2(viewport.height) })
    // 封面页的判据本身就藏在刊头/版权行里，所以先判封面，再按干扰行过滤。
    const coverPage = isCoverPage(layout.lines)
    // `layout.lines` 已按阅读顺序排好，每条带 `band`（所属分区序号）。
    let lines = layout.lines.filter((l) => {
      if (isNoise(l.text)) {
        if (record) record.dropped.noise += 1
        return false
      }
      if (isJournalChrome(l.text)) {
        if (record) record.dropped.chrome += 1
        return false
      }
      return true
    })
    // drop isolated affiliation markers and stray hyphens
    lines = lines.filter((l) => {
      const drop = /^[a-d](?:\s+[a-d])*(?:\s*,\s*\*)?$/.test(l.text) && !/^[a-d],\*$/.test(l.text.replace(/\s/g, '')) && l.text !== '-' && l.text !== '−'
      return !drop
    })
    if (!lines.length || coverPage) {
      pages.push({ index, sourceText: '', cover: true })
      if (record) {
        record.cover = true
        collect.push(record)
      }
      continue
    }
    for (const l of lines) l.role = classify(l)
    const front = frontSeen ? false : assignFrontMatterRoles(lines)
    if (front) frontSeen = true

    const kwLabel = lines.find(l => l.role === 'keywords-label')
    const absLabel = lines.find(l => l.role === 'abstract-label')
    const intro = lines.find(l => l.role === 'heading')
    const frontBottom = intro ? intro.y + 2 : -1
    // Label-based fallbacks for layouts without a recognisable front block.
    if (!front && kwLabel) {
      for (const l of lines) {
        if (l.band === kwLabel.band && l.y < kwLabel.y - 1 && l.y > frontBottom && (l.role === 'body' || l.role === 'keyword')) l.role = 'keyword'
      }
    }
    if (!front && absLabel) {
      for (const l of lines) {
        if (l.y <= absLabel.y + 1 && l.y > frontBottom && l.role === 'body' && l.x0 > 150) l.role = 'abstract'
      }
    }

    const captions = lines.filter(l => l.role === 'caption')
    // Caption bodies wrap over several lines and end with a full stop; grow each caption
    // downwards over the lines that keep the same column and left edge, otherwise the
    // remaining caption text is spliced into the neighbouring body paragraph.
    for (let pass = 0; pass < 8; pass += 1) {
      let changed = false
      // 通栏图注的续行会落在左/右栏里，所以跨栏图注不能要求「同一分区」。
      const capWide = (cap) => (cap.x1 - cap.x0) >= viewport.width * 0.8
      for (const cap of lines.filter(l => l.role === 'caption')) {
        for (const l of lines) {
          if (l.role !== 'body') continue
          if (l.band !== cap.band && !capWide(cap)) continue
          if (l.x0 < cap.x0 - 25 || l.x0 > cap.x0 + 25) continue
          const gap = cap.y - l.y
          if (gap <= 0 || gap > Math.max(cap.h, 7) * 1.7) continue
          l.role = 'caption'
          changed = true
        }
      }
      if (!changed) break
    }

    // 公式：整行符号密集的行换成「公式（n）」占位，变量解释行留在正文里。
    for (const l of lines) {
      if (isFormulaLine(l, layout.baseH)) l.role = 'formula'
    }
    lines = collapseFormulas(lines, layout.baseH)

    const frontRoles = new Set(['title', 'author', 'affiliation', 'info-label', 'keywords-label', 'keyword', 'abstract-label', 'abstract', 'correspondence'])
    const blocks = []
    const sortedRole = (role) => lines.filter(l => l.role === role).sort((a, b) => b.y - a.y || a.x0 - b.x0)

    const titles = sortedRole('title')
    if (titles.length) blocks.push({ role: 'title', text: titles.map(l => l.text).join(' ') })
    const authors = sortedRole('author')
    if (authors.length) blocks.push({ role: 'author', text: authors.map(l => l.text).join(' ') })
    for (const l of sortedRole('affiliation')) blocks.push({ role: 'affiliation', text: l.text })
    const corr = sortedRole('correspondence')
    if (corr.length) blocks.push({ role: 'correspondence', text: corr.map(l => l.text).join(' ') })

    const abs = sortedRole('abstract')
    if (abs.length) {
      const ps = assembleParagraphs(abs, median(abs.map(l => l.x0)))
      blocks.push({ role: 'abstract', text: ps.map(p => p.text).join(' ') })
    }
    const kws = sortedRole('keyword')
    if (kws.length) blocks.push({ role: 'keywords', text: kws.map(l => l.text).join('; ') })

    // 正文按分区（栏）依次组装段落；分区顺序已由版面递归决定，不再依赖 `left`/`right`
    // 这类二分标签，因此摘要旁的边栏、通栏小标题都不会被塞进正文顺序里。
    const body = lines.filter(l => !frontRoles.has(l.role) && l.role !== 'caption')
    const bandIds = [...new Set(body.map(l => l.band))].sort((a, b) => a - b)
    // 分区版心：只有当相邻两段分别落在并排的两栏里时，才允许把它们接成一个段落；
    // 通栏元素（刊头、跨栏图注）与正文之间绝不接续。
    const bandBox = new Map()
    layout.bands.forEach((band, i) => bandBox.set(i, rowsBox(band.rows)))
    const isSiblingColumn = (a, b) => {
      const boxA = bandBox.get(a)
      const boxB = bandBox.get(b)
      if (!boxA || !boxB) return false
      const sideBySide = boxA.x1 <= boxB.x0 + 2 || boxB.x1 <= boxA.x0 + 2
      const narrow = Math.max(boxA.x1 - boxA.x0, boxB.x1 - boxB.x0) <= viewport.width * 0.8
      return sideBySide && narrow
    }
    const paras = []
    for (const id of bandIds) {
      const band = body.filter(l => l.band === id).sort((a, b) => b.y - a.y || a.x0 - b.x0)
      if (!band.length) continue
      const colLeft = median(band.filter(l => l.role === 'body').map(l => l.x0))
      const bandParas = assembleParagraphs(band, colLeft ?? null)
      for (const p of bandParas) p.band = id
      // 跨栏接续的段落：上一段没有句末标点时把首段并过去。
      const prev = paras[paras.length - 1]
      const first = bandParas[0]
      if (prev && first && prev.role === 'body' && first.role === 'body'
        && !/[.。:：!?！？]$/.test(prev.text.trim()) && isSiblingColumn(prev.band, id)) {
        prev.text = joinHyphen(prev.text, first.text) ?? `${prev.text} ${first.text}`
        bandParas.shift()
      }
      paras.push(...bandParas)
    }
    blocks.push(...paras)
    const caps = lines.filter(l => l.role === 'caption').sort((a, b) => b.y - a.y || a.x0 - b.x0)
    blocks.push(...assembleParagraphs(caps, null))

    const sourceText = blocks.map(b => {
      const text = b.text.replace(/[ \t]+/g, ' ').trim()
      if (!text) return ''
      // No horizontal rules anywhere: they were emitted under the title/abstract/keywords
      // and rendered as an <hr> right before the first section heading.
      if (b.role === 'title') return `# ${text}`
      if (b.role === 'abstract') return `## Abstract\n\n${text}`
      if (b.role === 'keywords') return `## Keywords\n\n${text}`
      if (b.role === 'heading') return `## ${text}`
      if (b.role === 'subheading') return `### ${text}`
      // 公式占位原样输出：不还原内容，读者按页对照原文查看。
      if (b.role === 'formula') return text
      return text
    }).filter(Boolean).join('\n\n')
    let cleaned = sourceText
      .replace(/([A-Za-z])-\s+([A-Za-z])/g, '$1-$2')
      .replace(/σ#/g, 'σ')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
    if (record) {
      record.front = Boolean(front)
      record.lines = lines.map((l) => ({
        y: round2(l.y),
        x0: round2(l.x0),
        x1: round2(l.x1),
        h: round2(l.h),
        band: l.band ?? 0,
        role: l.role || 'body',
        font: l.font || '',
        ...(l.formulaLines ? { formulaLines: l.formulaLines.length } : {}),
        text: l.text,
      }))
      record.blocks = blocks.map((b) => ({
        role: b.role || 'body',
        ...(b.band != null ? { band: b.band } : {}),
        text: b.text,
      }))
      collect.push(record)
    }
    pages.push({ index, sourceText: cleaned, ...(front ? { front: true } : {}) })
  }
  try { await doc.destroy?.() } catch {}
  return pages
}


async function translateText(ctx, input) {
  const chunks = splitText(input.text, MAX_CHARS_PER_CALL)
  const out = []
  const continuity = []
  // "Not the first page" is decided by the page that actually carries the paper
  // front matter (a PDF cover page may precede it), not by page index 1.
  if (Number(input.pageIndex) > Number(input.articlePageIndex || 1)) {
    continuity.push('说明：这不是论文首页。不要再次输出篇名、摘要或关键词；不要另起 # 全文标题。若本页从上一句中间开始，直接接着翻译。')
  }
  if (input.prevSourceTail) {
    continuity.push('【衔接参考·上一页原文末尾·勿翻译】')
    continuity.push(String(input.prevSourceTail))
  }
  if (input.prevTranslationTail) {
    continuity.push('【衔接参考·上一页译文末尾·勿重复】')
    continuity.push(String(input.prevTranslationTail))
  }
  if (continuity.length) continuity.push('【本页待译】')
  const continuityBlock = continuity.length ? `${continuity.join('\n')}\n` : ''

  for (let i = 0; i < chunks.length; i += 1) {
    input.signal?.throwIfAborted?.()
    const chunk = chunks[i]
    const startedAt = Date.now()
    const prefix = chunks.length > 1
      ? `（第 ${input.pageIndex} 页，片段 ${i + 1}/${chunks.length}）\n`
      : `（第 ${input.pageIndex} 页）\n`
    // Continuity context only on the first chunk to avoid repeating long tails.
    const head = i === 0 ? continuityBlock : ''
    const call = await ctx.llm.prepareCall({
      provider: input.provider,
      model: input.model,
      maxTokens: 8192,
      ...(input.reasoningEffort ? { reasoningEffort: input.reasoningEffort } : {}),
    }, input.signal)
    const options = {
      ...call.config,
      system: SYSTEM_PROMPT,
      messages: [{
        role: 'user',
        content: [{ type: 'text', text: `${head}${prefix}${chunk}` }],
      }],
      signal: input.signal,
    }
    let text = ''
    let usage = null
    for await (const chunkEvent of call.stream(options)) {
      input.signal?.throwIfAborted?.()
      if (chunkEvent?.type === 'text-delta' && typeof chunkEvent.text === 'string') {
        text += chunkEvent.text
      } else if (chunkEvent?.usage && typeof chunkEvent.usage === 'object') {
        usage = chunkEvent.usage
      }
    }
    // Metrics only — never affects the translated text.
    try {
      input.onCall?.({
        page: input.pageIndex,
        chunk: i + 1,
        chunks: chunks.length,
        inChars: chunk.length,
        headChars: head.length,
        outChars: text.length,
        ms: Date.now() - startedAt,
        usage,
      })
    } catch { /* logging must not break translation */ }
    out.push(normalizeTranslationMarkdown(text))
  }
  return out.filter(Boolean).join('\n\n')
}


function textTail(text, maxChars) {
  const source = String(text || '').trim()
  if (!source) return ''
  if (source.length <= maxChars) return source
  return source.slice(-maxChars)
}

function extractPaperTitleFromSource(sourceText) {
  const match = String(sourceText || '').match(/^#\s+(.+)$/m)
  return match ? match[1].replace(/\s+/g, ' ').trim() : ''
}

function extractPaperTitleFromTranslation(translation) {
  const lines = String(translation || '').split('\n')
  for (const line of lines) {
    const trimmed = line.trim()
    if (/^#\s+/.test(trimmed) && !/^##/.test(trimmed)) {
      return trimmed.replace(/^#\s+/, '').replace(/\s+/g, ' ').trim()
    }
  }
  return ''
}

function titleLineText(line) {
  let text = String(line || '').trim()
  text = text.replace(/^#{1,6}\s+/, '')
  text = text.replace(/^\*\*(.+)\*\*$/, '$1')
  text = text.replace(/^__(.+)__$/, '$1')
  return text.replace(/\s+/g, ' ').trim()
}

function lineMatchesPaperTitle(line, titles) {
  const text = titleLineText(line)
  if (!text) return false
  const norm = normHeadingText(text)
  return titles.some((title) => title && normHeadingText(title) === norm)
}

function sourceContainsPaperTitle(sourceText, titles) {
  const source = String(sourceText || '')
  if (!source.trim() || !titles.length) return false
  const normSource = normHeadingText(source)
  for (const title of titles) {
    const norm = normHeadingText(title)
    if (norm && normSource.includes(norm)) return true
  }
  const h1 = source.match(/^#\s+(.+)$/m)
  if (!h1) return false
  return titles.some((title) => headingsRoughlyEqual(h1[1], title))
}

function normHeadingText(text) {
  return String(text || '').replace(/\s+/g, ' ').trim().toLowerCase()
}

function headingsRoughlyEqual(a, b) {
  const left = normHeadingText(a)
  const right = normHeadingText(b)
  if (!left || !right) return false
  if (left === right) return true
  if (left.length >= 8 && right.includes(left)) return true
  if (right.length >= 8 && left.includes(right)) return true
  return false
}

function sourceHasMarkdownH1Title(sourceText, paperTitle) {
  const match = String(sourceText || '').match(/^#\s+(.+)$/m)
  if (!match) return false
  return headingsRoughlyEqual(match[1], paperTitle)
}

function sourceHasLeadingSection(sourceText, pattern) {
  const head = String(sourceText || '').trimStart().slice(0, 240)
  return pattern.test(head)
}

/**
 * Drop duplicated paper title / abstract / keywords that models often re-emit on later pages.
 * The repeated title may appear after a cross-page continuation, not only at the page start.
 * Does not remove section headings, and does not touch the article's own front page.
 */
function stripRepeatedFrontMatter(translation, { pageIndex, articlePageIndex, paperTitle, paperTitles, sourceText }) {
  if (Number(pageIndex) <= Number(articlePageIndex || 1)) return translation
  const titles = [...new Set([
    ...(Array.isArray(paperTitles) ? paperTitles : []),
    paperTitle,
  ].map((t) => String(t || '').replace(/\s+/g, ' ').trim()).filter(Boolean))]

  let lines = String(translation || '').split('\n')

  const consumeDivider = (i) => {
    let j = i
    while (j < lines.length && !lines[j].trim()) j += 1
    if (j < lines.length && /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(lines[j])) {
      j += 1
      while (j < lines.length && !lines[j].trim()) j += 1
    }
    return j
  }

  const skipBlanks = (i) => {
    let j = i
    while (j < lines.length && !lines[j].trim()) j += 1
    return j
  }

  const sourceHasTitle = sourceContainsPaperTitle(sourceText, titles)

  // Remove repeated paper-title lines anywhere on a later page, including after a
  // continuation paragraph. Match Markdown headings and standalone plain title lines.
  if (titles.length && !sourceHasTitle) {
    const kept = []
    for (let n = 0; n < lines.length; n += 1) {
      if (!lineMatchesPaperTitle(lines[n], titles)) {
        kept.push(lines[n])
        continue
      }
      // Drop a divider that immediately follows the repeated title.
      let next = n + 1
      while (next < lines.length && !lines[next].trim()) next += 1
      if (next < lines.length && /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(lines[next])) {
        n = next
      }
    }
    lines = kept
  }

  const stripLeadingNamedSection = (labelRe, sourceRe) => {
    let k = skipBlanks(0)
    if (k >= lines.length) return
    const label = lines[k].trim().replace(/^#+\s*/, '')
    if (!labelRe.test(label)) return
    if (sourceHasLeadingSection(sourceText, sourceRe)) return
    k += 1
    while (k < lines.length) {
      const raw = lines[k]
      if (/^#{1,6}\s+/.test(raw)) break
      if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(raw)) {
        k = consumeDivider(k)
        break
      }
      k += 1
    }
    lines = lines.slice(k)
  }

  // Avoid \\b after CJK labels — JS word boundaries do not treat Han as word chars.
  stripLeadingNamedSection(/^(?:摘要|abstract)(?:\s|$|：|:)/i, /^#{1,3}\s*(?:Abstract|摘要)\b/im)
  stripLeadingNamedSection(/^(?:关键词|关键字|keywords?)(?:\s|$|：|:)/i, /^#{1,3}\s*(?:Keywords?|关键词|关键字)\b/im)

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\n+/, '').trim()
}


function frontMatterBounds(lines) {
  const isDivider = (line) => /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)
  const isHeading = (line) => /^\s*#{1,4}\s+/.test(line)
  const headingText = (line) => line.replace(/^\s*#{1,4}\s+/, '').trim()
  const isAbstract = (line) => /^(摘要|abstract)(?:\s|$|：|:)/i.test(headingText(line))
  const isKeywords = (line) => /^(关键词|关键字|keywords?)(?:\s|$|：|:)/i.test(headingText(line))
  const isTitle = (line) => /^\s*#\s+/.test(line) && !isAbstract(line) && !isKeywords(line)
  const titleIdx = lines.findIndex(isTitle)
  if (titleIdx < 0) return null
  let start = titleIdx + 1
  while (start < lines.length && !lines[start].trim()) start += 1
  if (start < lines.length && isDivider(lines[start])) {
    start += 1
    while (start < lines.length && !lines[start].trim()) start += 1
  }
  let end = start
  while (end < lines.length) {
    if (isAbstract(lines[end]) || isKeywords(lines[end]) || (isHeading(lines[end]) && !isTitle(lines[end]))) break
    end += 1
  }
  while (end > start && !lines[end - 1].trim()) end -= 1
  return { start, end }
}


function omitAuthorsAndAffiliations(translation) {
  const lines = String(translation || '').split('\n')
  const bounds = frontMatterBounds(lines)
  if (!bounds || bounds.end <= bounds.start) return translation
  lines.splice(bounds.start, bounds.end - bounds.start)
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

function normalizeTranslationMarkdown(text) {
  let out = String(text || '').trim()
  out = out.replace(/^（第\s*\d+\s*页(?:，片段\s*\d+\/\d+)?）\s*/u, '')
  out = out.replace(/^\(page\s*\d+(?:\s*,\s*chunk\s*\d+\/\d+)?\)\s*/i, '')
  // If the model wrapped the whole page in a fence, unwrap once.
  const fenced = out.match(/^\x60\x60\x60(?:markdown|md)?\s*\n([\s\S]*?)\n\x60\x60\x60\s*$/i)
  if (fenced) out = fenced[1].trim()
  out = stripHorizontalRules(out)
  return out.trim()
}

/** Remove standalone `---` / `***` / `___` lines: the translation keeps structure via headings only. */
function stripHorizontalRules(text) {
  const lines = String(text || '').split('\n')
  const kept = lines.filter((line) => !/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line))
  return kept.join('\n').replace(/\n{3,}/g, '\n\n')
}

function lastHeadingText(text) {
  const lines = String(text || '').split('\n')
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const m = lines[i].match(/^\s{0,3}#{2,4}\s+(.+?)\s*$/)
    if (m) return m[1].trim()
  }
  return ''
}

/**
 * The previous page usually ends with its section heading, and the continuity hint
 * makes the model print the same heading again at the top of the next page.
 * Drop the copy so "2.1 …" does not appear twice in a row.
 */
function dropRepeatedLeadingHeading(translation, prevTranslationTail) {
  const prev = lastHeadingText(prevTranslationTail)
  if (!prev) return translation
  const lines = String(translation || '').split('\n')
  let i = 0
  while (i < lines.length && !lines[i].trim()) i += 1
  const m = lines[i]?.match(/^\s{0,3}(#{2,4})\s+(.+?)\s*$/)
  if (!m) return translation
  if (normHeadingText(m[2]) !== normHeadingText(prev)) return translation
  lines.splice(i, 1)
  while (i < lines.length && !lines[i].trim()) lines.splice(i, 1)
  return lines.join('\n').trim()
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
