/**
 * Host half of literature translation:
 * - extracts per-page text from an uploaded PDF
 * - translates each page to Simplified Chinese via ctx.llm.prepareCall
 * - exposes POST /api/literature-translation/translate for the Client panel
 */

import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const pdfjsPath = require.resolve('pdfjs-dist/legacy/build/pdf.mjs')

export const name = 'literature-translation'
export const inject = ['llm', 'connection']

export const TRANSLATE_PATH = '/api/literature-translation/translate'
export const TRANSLATE_ROUTE = TRANSLATE_PATH.slice(1)

const SYSTEM_PROMPT = [
  '你是学术文献翻译助手。',
  '将用户给出的英文（或其它非中文）论文段落准确翻译成简体中文。',
  '保留专有名词、公式符号、引用标记与段落结构；不要添加解释或前言。',
  '若原文已是中文，原样返回。',
  '只输出译文正文。',
].join('')

const MAX_CHARS_PER_CALL = 12000

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 */
export function apply(ctx) {
  ctx.effect(
    () => ctx.connection.fetch.register({
      path: TRANSLATE_PATH,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: request => handleTranslate(ctx, request),
    }),
    'literature-translation: translate route',
  )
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
        }, 502)
      }
    }

    return jsonResponse({
      ok: true,
      fileName,
      provider,
      model,
      pageCount: pages.length,
      pages: translated,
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
