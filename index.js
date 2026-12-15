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
  '11) 标题下方、摘要下方、关键词下方各单独占一行写 ---，用来和后面的内容区分。本页没有的项目不要补分割线。原文里已有的 --- 要保留。',
  '12) 文章末尾与正文无关的内容不要翻译，也不要输出：参考文献目录、致谢、数据可用性或数据说明、利益冲突或利益声明、作者贡献说明、补充材料说明，以及文末作者介绍。结论属于正文，要保留。图注和表注要保留。',
  '13) 若用户标明本页不是第 1 页：不要再次输出篇名、摘要或关键词；不要把本页当成新文章开头；若本页从上一句中间开始，直接接着翻译，不要另起 # 篇名。',
  '14) 若提供了「衔接参考」，只用于理解上下文，不要翻译、复述或扩写衔接参考本身。',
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
        const send = (obj) => {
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
          try { controller.close() } catch { /* already closed */ }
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
                emptyReason: 'no_source',
              }
              translated.push(row)
              send({ type: 'page', page: row, pageCount: pages.length })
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
              let prevSourceTail = ''
              let prevTranslationTail = ''
              for (let pi = translated.length - 1; pi >= 0; pi -= 1) {
                const prevRow = translated[pi]
                if (!prevRow) continue
                if (prevRow.sourceText) prevSourceTail = textTail(prevRow.sourceText, 500)
                if (prevRow.translation) prevTranslationTail = textTail(prevRow.translation, 400)
                if (prevSourceTail || prevTranslationTail) break
              }
              const page1Source = pages.find((p) => Number(p.index) === 1)?.sourceText
                || translated.find((p) => Number(p.index) === 1)?.sourceText
                || ''
              const page1Translation = translated.find((p) => Number(p.index) === 1)?.translation || ''
              const paperTitle = extractPaperTitleFromSource(page1Source)
              const paperTitles = [
                paperTitle,
                extractPaperTitleFromTranslation(page1Translation),
              ].filter(Boolean)

              const runOnce = async () => {
                const text = await translateText(ctx, {
                  provider,
                  model,
                  reasoningEffort,
                  text: sourceForTranslation,
                  pageIndex: page.index,
                  prevSourceTail,
                  prevTranslationTail,
                  // Aborted by the stop button; a client disconnect no longer reaches here.
                  signal: cancelController.signal,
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
              let translation = stripRepeatedFrontMatter(
                omitAuthorsAndAffiliations(await runOnce()),
                { pageIndex: page.index, paperTitle, paperTitles, sourceText: sourceForTranslation },
              )
              if (!String(translation || '').trim()) {
                translation = stripRepeatedFrontMatter(
                  omitAuthorsAndAffiliations(await runOnce()),
                  { pageIndex: page.index, paperTitle, paperTitles, sourceText: sourceForTranslation },
                )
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
const SUP = { '0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻','−':'⁻',',':',','a':'ᵃ','b':'ᵇ','c':'ᶜ','d':'ᵈ','e':'ᵉ','*':'*' }
const SUB = { '0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉' }

function mapChars(s, table) {
  return [...s].map(ch => table[ch] ?? ch).join('')
}
function collapseSpacedCaps(s) {
  return s.replace(/(?:\b[A-Z]\s+){2,}[A-Z]\b/g, m => m.replace(/\s+/g, ''))
}
function isNoise(text) {
  const t = text.replace(/\s+/g, ' ').trim()
  if (!t) return true
  if (/^\d{1,3}$/.test(t)) return true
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

function buildLines(items, pageWidth) {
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

  // Baseline groups by y, using larger glyphs as anchors.
  const anchors = raw.filter(it => it.h >= 7.4).sort((a, b) => b.y - a.y || a.x - b.x)
  const groups = []
  for (const it of anchors) {
    let g = groups.find(g => Math.abs(g.y - it.y) <= 2.3)
    if (!g) {
      g = { y: it.y, items: [] }
      groups.push(g)
    }
    g.items.push(it)
    g.y = (g.y * (g.items.length - 1) + it.y) / g.items.length
  }
  const leftovers = raw.filter(it => it.h < 7.4)
  for (const it of leftovers) {
    let best = null
    let bestDy = 1e9
    for (const g of groups) {
      const dy = it.y - g.y
      if (dy < -3.2 || dy > 6.5) continue
      const ady = Math.abs(dy)
      if (ady < bestDy) { bestDy = ady; best = g }
    }
    if (best) best.items.push(it)
    else groups.push({ y: it.y, items: [it] })
  }

  const segments = []
  for (const g of groups) {
    const itemsSorted = [...g.items].sort((a, b) => a.x - b.x)
    const mainH = Math.max(...itemsSorted.map(it => it.h), 0)
    let seg = []
    const flush = () => {
      if (seg.length) segments.push({ y: g.y, items: seg, mainH })
      seg = []
    }
    for (const it of itemsSorted) {
      if (seg.length) {
        const prev = seg[seg.length - 1]
        const gap = it.x - (prev.x + prev.w)
        if (gap > 14) flush()
      }
      seg.push(it)
    }
    flush()
  }

  const lines = []
  for (const seg of segments) {
    const base = seg.items.filter(it => it.h >= Math.max(6.2, seg.mainH * 0.82) || it.h === 0)
    const scripts = seg.items.filter(it => !base.includes(it))
    const ordered = [...seg.items].sort((a, b) => a.x - b.x)
    let text = ''
    let prev = null
    for (const it of ordered) {
      const isScript = scripts.includes(it)
      let piece = it.str
      if (isScript) {
        const kind = it.y >= seg.y + 1.0 ? 'sup' : 'sub'
        piece = kind === 'sup' ? mapChars(piece.replace(/\s+/g, ''), SUP) : mapChars(piece.replace(/\s+/g, ''), SUB)
        it.script = kind
      }
      if (prev) {
        const gap = it.x - (prev.x + prev.w)
        if (!isScript && !prev.script && gap > 1.3 && !/\s$/.test(text) && !/^\s/.test(piece)) text += ' '
      }
      text += piece
      prev = it
    }
    text = collapseSpacedCaps(text.replace(/[ \t]+/g, ' ').replace(/\s+([,.;:)])/g, '$1').trim())
    text = text.replace(/^([a-dᵃᵇᶜᵈ])(?=[A-Z])/, '$1 ')
    text = text.replace(/#(?=\s*\(\d+\)\s*$)/, '')
    const x0 = Math.min(...seg.items.map(it => it.x))
    const x1 = Math.max(...seg.items.map(it => it.x + it.w))
    const hs = base.map(it => it.h).filter(h => h > 0)
    const h = hs.length ? Math.max(...hs) : seg.mainH
    const font = (base.find(it => it.font) || seg.items[0]).font || ''
    let col = 'left'
    if (x0 >= pageWidth * 0.49) col = 'right'
    else if (x0 >= 170 && x1 > pageWidth * 0.7) col = 'right'
    lines.push({ text, x0, x1, y: seg.y, h, font, col })
  }
  return lines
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
    const structural = ['heading', 'subheading', 'title', 'author', 'affiliation'].includes(line.role)
    const indented = colLeft != null && line.x0 > colLeft + 6 && (line.role === 'body' || line.role === 'abstract')
    const gap = prev ? prev.y - line.y : 0
    const bigGap = prev && gap > Math.max(normal * 1.55, 13)
    const roleChange = prev && prev.role !== line.role
    const startNew = !cur || structural || indented || bigGap || roleChange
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

function classify(line, pageIndex = 1) {
  const t = line.text.replace(/\s+/g, ' ').trim()
  const compact = t.replace(/\s+/g, '')
  // Paper title / author lines only on page 1. Later pages: large type falls through to
  // heading patterns or body, so section titles are not emitted as "# … ---".
  if (pageIndex === 1 && line.h >= 12 && !/Sensors/i.test(t)) return 'title'
  if (pageIndex === 1 && line.h >= 10 && line.h < 12) return 'author'
  if (/^ABSTRACT$/i.test(compact)) return 'abstract-label'
  if (/^ARTICLEINFO$/i.test(compact)) return 'info-label'
  if (/^Keywords:?$/i.test(t)) return 'keywords-label'
  if (/^Fig(?:ure)?\.?\s*S?\d+/i.test(t)) return 'caption'
  if (/^\d+\.\d+\.\s+\S/.test(t)) return 'subheading'
  if (/^\d+\.\s+[\w\u4e00-\u9fff]/.test(t)) return 'heading'
  if (/Corresponding authors?/i.test(t) || /^E-mail addresses:/i.test(t)) return 'correspondence'
  if (line.h > 0 && line.h <= 6.7 && /University|Institute|Department|School|Division|Sweden|China|Kingdom/i.test(t)) return 'affiliation'
  return 'body'
}

function median(nums) {
  if (!nums.length) return null
  const a = [...nums].sort((x, y) => x - y)
  return a[Math.floor(a.length / 2)]
}

async function extractPdfPages(pdfBytes) {
  const pdfjs = await import(pathToFileURL(pdfjsPath).href)
  const doc = await pdfjs.getDocument({ data: new Uint8Array(pdfBytes), useSystemFonts: true, disableWorker: true }).promise
  const pages = []
  for (let index = 1; index <= doc.numPages; index++) {
    const page = await doc.getPage(index)
    const viewport = page.getViewport({ scale: 1 })
    const content = await page.getTextContent()
    let lines = buildLines(content.items, viewport.width)
    lines = lines.filter(l => !isNoise(l.text))
    // drop isolated affiliation markers and stray hyphens
    lines = lines.filter(l => !/^[a-d](?:\s+[a-d])*(?:\s*,\s*\*)?$/.test(l.text) && !/^[a-d],\*$/.test(l.text.replace(/\s/g, '')) && l.text !== '-' && l.text !== '−')
    for (const l of lines) l.role = classify(l, index)

    const kwLabel = lines.find(l => l.role === 'keywords-label')
    const absLabel = lines.find(l => l.role === 'abstract-label')
    const intro = lines.find(l => l.role === 'heading')
    const frontBottom = intro ? intro.y + 2 : -1
    if (kwLabel) {
      for (const l of lines) {
        if (l.col === 'left' && l.y < kwLabel.y - 1 && l.y > frontBottom && (l.role === 'body' || l.role === 'keyword')) l.role = 'keyword'
      }
    }
    if (absLabel) {
      for (const l of lines) {
        if (l.y <= absLabel.y + 1 && l.y > frontBottom && l.role === 'body' && l.x0 > 150) l.role = 'abstract'
      }
    }

    const captions = lines.filter(l => l.role === 'caption')
    for (const cap of captions) {
      for (const l of lines) {
        if (l.role !== 'body') continue
        if (Math.abs(l.x0 - cap.x0) < 36 && l.y < cap.y - 1 && cap.y - l.y < 16 && l.h <= 7.6) l.role = 'caption'
      }
    }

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

    const body = lines.filter(l => !frontRoles.has(l.role) && l.role !== 'caption')
    const left = body.filter(l => l.col !== 'right').sort((a, b) => b.y - a.y)
    const right = body.filter(l => l.col === 'right').sort((a, b) => b.y - a.y)
    const leftParas = assembleParagraphs(left, median(left.filter(l => l.role === 'body').map(l => Math.min(l.x0, 50))))
    const rightParas = assembleParagraphs(right, median(right.filter(l => l.role === 'body').map(l => l.x0)))
    if (leftParas.length && rightParas.length) {
      const last = leftParas[leftParas.length - 1]
      const first = rightParas[0]
      if (last.role === 'body' && first.role === 'body' && !/[.。:：!?！？]$/.test(last.text.trim())) {
        last.text = joinHyphen(last.text, first.text) ?? `${last.text} ${first.text}`
        rightParas.shift()
      }
    }
    blocks.push(...leftParas, ...rightParas)
    const caps = lines.filter(l => l.role === 'caption').sort((a, b) => b.y - a.y || a.x0 - b.x0)
    blocks.push(...assembleParagraphs(caps, null))

    const sourceText = blocks.map(b => {
      const text = b.text.replace(/[ \t]+/g, ' ').trim()
      if (!text) return ''
      if (b.role === 'title') return `# ${text}\n\n---`
      if (b.role === 'abstract') return `## Abstract\n\n${text}\n\n---`
      if (b.role === 'keywords') return `## Keywords\n\n${text}\n\n---`
      if (b.role === 'heading') return `## ${text}`
      if (b.role === 'subheading') return `### ${text}`
      return text
    }).filter(Boolean).join('\n\n')
    let cleaned = sourceText
      .replace(/([A-Za-z])-\s+([A-Za-z])/g, '$1-$2')
      .replace(/σ#/g, 'σ')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
    pages.push({ index, sourceText: cleaned })
  }
  try { await doc.destroy?.() } catch {}
  return pages
}


async function translateText(ctx, input) {
  const chunks = splitText(input.text, MAX_CHARS_PER_CALL)
  const out = []
  const continuity = []
  if (Number(input.pageIndex) > 1) {
    continuity.push('说明：这不是论文第 1 页。不要再次输出篇名、摘要或关键词；不要另起 # 全文标题。若本页从上一句中间开始，直接接着翻译。')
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
    for await (const chunkEvent of call.stream(options)) {
      input.signal?.throwIfAborted?.()
      if (chunkEvent?.type === 'text-delta' && typeof chunkEvent.text === 'string') {
        text += chunkEvent.text
      }
    }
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
 * Does not remove section headings, and does not touch page 1.
 */
function stripRepeatedFrontMatter(translation, { pageIndex, paperTitle, paperTitles, sourceText }) {
  if (Number(pageIndex) <= 1) return translation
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
  out = ensureFrontMatterDividers(out)
  return out.trim()
}

function ensureFrontMatterDividers(text) {
  const lines = String(text || '').split('\n')
  const isDivider = (line) => /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)
  const isHeading = (line) => /^\s*#{1,4}\s+/.test(line)
  const headingText = (line) => line.replace(/^\s*#{1,4}\s+/, '').trim()
  const isAbstract = (line) => isHeading(line) && /^(摘要|abstract)(?:\s|$|：|:)/i.test(headingText(line)) || /^(摘要|abstract)$/i.test(headingText(line))
  const isKeywords = (line) => isHeading(line) && /^(关键词|关键字|keywords?)(?:\s|$|：|:)/i.test(headingText(line)) || /^(关键词|关键字|keywords?)$/i.test(headingText(line))
  const isTitle = (line) => /^\s*#\s+/.test(line) && !isAbstract(line) && !isKeywords(line)

  function insertAfterBlock(startIdx) {
    let j = startIdx + 1
    while (j < lines.length && !lines[j].trim()) j += 1
    // consume block until blank line followed by heading/divider, or next heading
    let k = startIdx + 1
    while (k < lines.length) {
      if (isHeading(lines[k]) || isDivider(lines[k])) break
      k += 1
    }
    // if block already ends with divider, keep it
    let end = k
    while (end > startIdx + 1 && !lines[end - 1].trim()) end -= 1
    if (end > startIdx + 1 && isDivider(lines[end - 1])) return
    if (k < lines.length && isDivider(lines[k])) return
    lines.splice(k, 0, '', '---', '')
  }

  const titleIdx = lines.findIndex(isTitle)
  if (titleIdx >= 0) {
    let j = titleIdx + 1
    while (j < lines.length && !lines[j].trim()) j += 1
    if (!(j < lines.length && isDivider(lines[j]))) {
      lines.splice(titleIdx + 1, 0, '', '---')
    }
  }
  const absIdx = lines.findIndex(isAbstract)
  if (absIdx >= 0) insertAfterBlock(absIdx)
  const kwIdx = lines.findIndex(isKeywords)
  if (kwIdx >= 0) insertAfterBlock(kwIdx)
  return lines.join('\n').replace(/\n{3,}/g, '\n\n')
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
