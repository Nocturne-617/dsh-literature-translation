window.__ModuleLoader__.load({
  id: '@local/dsh-literature-translation',
  factory(require) {
    const React = require('react');
    const { useCallback, useEffect, useMemo, useRef, useState } = React;
    const h = React.createElement;

    const PANEL_ID = 'literature-translation';
    const NS = 'literatureTranslation';
    const TRANSLATE_ROUTE = 'api/literature-translation/translate';
    const CHAT_ROUTE = 'api/literature-translation/chat';
    const ARCHIVES_ROUTE = 'api/literature-translation/archives';
    const ARCHIVE_ROUTE = 'api/literature-translation/archive';
    const ARCHIVE_PDF_ROUTE = 'api/literature-translation/archive/pdf';
    const ARCHIVE_UPSERT_ROUTE = 'api/literature-translation/archive/upsert';
    const ARCHIVE_DELETE_ROUTE = 'api/literature-translation/archive/delete';
    const ARCHIVE_EXPORT_ROUTE = 'api/literature-translation/archive/export';
    const PDFJS_PDF = 'api/literature-translation/pdfjs/pdf.min.mjs';
    const PDFJS_WORKER = 'api/literature-translation/pdfjs/pdf.worker.min.mjs';

    const zh = {
      panel: '文献翻译',
      chooseFile: '选择文件',
      chooseModel: '选择模型',
      translationModel: '翻译模型',
      chatModel: '对话模型',
      separateChat: '对话单独使用',
      separateChatHint: '关闭时，临时对话使用翻译模型；打开后可为对话单独选择模型',
      chatModelDisabledHint: '「对话单独使用」已关闭，对话使用翻译模型',
      noChatModel: '未选择对话模型',
      chatNeedChatModel: '已开启「对话单独使用」，请先在顶部选择对话模型',
      thinking: '思考',
      thinkingLevel: '思考档位',
      thinkingOff: '关闭思考',
      startTranslate: '开始翻译',
      syncScroll: '同步滚动',
      refreshModels: '刷新模型',
      noFile: '未选择文件',
      noModel: '未选择模型',
      loadingModels: '正在加载模型列表…',
      noModels: '当前没有可用模型。请先在设置中配置模型服务商。',
      modelLoadError: '加载模型列表失败',
      translating: '正在翻译…',
      progressParsing: '正在解析 PDF…',
      progressSaving: '正在保存档案…',
      progressPage: '正在翻译第 {n}/{total} 页',
      statusIncomplete: '译文未完成，从第 {n} 页起可继续',
      continueTranslate: '继续翻译',
      leftTitle: '原文 PDF',
      rightTitle: '中文译文',
      emptyLeft: '请选择一个 PDF 文件',
      emptyRight: '译文将显示在这里',
      pageLabel: '第 {n} 页',
      skipped: '（本页无文本，已跳过）',
      statusReady: '已选择文件与模型，可以开始翻译',
      statusNeedBoth: '请先选择 PDF 文件和模型',
      statusDone: '翻译完成',
      statusError: '翻译出错',
      cancelled: '已取消',
      pickPdf: '请选择 PDF 文件',
      library: '文献库',
      libraryEmpty: '暂无已保存文献',
      openArchive: '打开',
      notesPanel: '笔记与对话',
      notesTitle: '笔记',
      chatTitle: '临时对话',
      addFreeNote: '添加自由笔记',
      freeNotePlaceholder: '记录结论、疑问或待查项…',
      noteCommentPlaceholder: '可选批注…',
      saveNote: '保存笔记',
      saveMark: '保存标记',
      cancel: '取消',
      deleteNote: '删除',
      jumpNote: '跳转',
      citeNote: '引用',
      citeAll: '引用全部笔记',
      clearCite: '清除引用',
      chatPlaceholder: '针对这篇文献提问…',
      sendChat: '发送',
      clearChat: '清空对话',
      chatting: '正在回答…',
      exportArchive: '导出',
      deleteArchive: '删除档案',
      confirmDelete: '确认删除这篇文献在插件中的全部档案（PDF 副本、译文、标记、笔记、对话）？不会删除你电脑上的原 PDF。',
      sideToggle: '笔记与对话',
      markHint: '在原文中划词后可添加标记（仅原文）',
      pendingMark: '已选原文',
      restored: '已从文献库恢复',
      saved: '已自动保存',
      blankWorkspace: '已打开空白工作区',
      noArchive: '当前没有可操作的档案',
      exportDone: '导出已开始下载',
      deleted: '档案已删除',
      renderingPdf: '正在渲染 PDF…',
      pdfRenderError: 'PDF 渲染失败',
      selectionPage: '第 {n} 页',
      noteTypeHighlight: '划词',
      noteTypeFree: '笔记',
      cited: '已引用 {n} 条',
      libraryRecent: '最近文献',
    };

    const en = {
      panel: 'Literature translation',
      chooseFile: 'Choose file',
      chooseModel: 'Choose model',
      translationModel: 'Translation model',
      chatModel: 'Chat model',
      separateChat: 'Separate chat model',
      separateChatHint: 'When off, the temporary chat uses the translation model; turn on to pick a separate model for chat',
      chatModelDisabledHint: '“Separate chat model” is off; chat uses the translation model',
      noChatModel: 'No chat model selected',
      chatNeedChatModel: '“Separate chat model” is on — choose a chat model in the toolbar first',
      thinking: 'Thinking',
      thinkingLevel: 'Thinking level',
      thinkingOff: 'Thinking off',
      startTranslate: 'Translate',
      syncScroll: 'Sync scroll',
      refreshModels: 'Refresh models',
      noFile: 'No file selected',
      noModel: 'No model selected',
      loadingModels: 'Loading models…',
      noModels: 'No models available. Configure a provider in Settings first.',
      modelLoadError: 'Failed to load models',
      translating: 'Translating…',
      progressParsing: 'Parsing PDF…',
      progressSaving: 'Saving archive…',
      progressPage: 'Translating page {n}/{total}',
      statusIncomplete: 'Translation incomplete — can continue from page {n}',
      continueTranslate: 'Continue translation',
      leftTitle: 'Original PDF',
      rightTitle: 'Chinese translation',
      emptyLeft: 'Choose a PDF file',
      emptyRight: 'Translation will appear here',
      pageLabel: 'Page {n}',
      skipped: '(No text on this page)',
      statusReady: 'File and model selected — ready to translate',
      statusNeedBoth: 'Choose a PDF and a model first',
      statusDone: 'Translation finished',
      statusError: 'Translation failed',
      cancelled: 'Cancelled',
      pickPdf: 'Please choose a PDF file',
      library: 'Library',
      libraryEmpty: 'No saved documents yet',
      openArchive: 'Open',
      notesPanel: 'Notes & chat',
      notesTitle: 'Notes',
      chatTitle: 'Temporary chat',
      addFreeNote: 'Add free note',
      freeNotePlaceholder: 'Conclusions, questions, follow-ups…',
      noteCommentPlaceholder: 'Optional comment…',
      saveNote: 'Save note',
      saveMark: 'Save mark',
      cancel: 'Cancel',
      deleteNote: 'Delete',
      jumpNote: 'Jump',
      citeNote: 'Cite',
      citeAll: 'Cite all notes',
      clearCite: 'Clear cites',
      chatPlaceholder: 'Ask about this document…',
      sendChat: 'Send',
      clearChat: 'Clear chat',
      chatting: 'Answering…',
      exportArchive: 'Export',
      deleteArchive: 'Delete archive',
      confirmDelete: 'Delete this document archive in the plugin (PDF copy, translation, marks, notes, chat)? Your original PDF on disk is not deleted.',
      sideToggle: 'Notes & chat',
      markHint: 'Select text on the original PDF to mark (original only)',
      pendingMark: 'Selection',
      restored: 'Restored from library',
      saved: 'Auto-saved',
      blankWorkspace: 'Blank workspace',
      noArchive: 'No archive open',
      exportDone: 'Export download started',
      deleted: 'Archive deleted',
      renderingPdf: 'Rendering PDF…',
      pdfRenderError: 'PDF render failed',
      selectionPage: 'Page {n}',
      noteTypeHighlight: 'Highlight',
      noteTypeFree: 'Note',
      cited: '{n} cited',
      libraryRecent: 'Recent',
    };

    function tr(dict, key, vars) {
      let s = dict[key] ?? zh[key] ?? key;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
      return s;
    }

    // Toolbar chat-model preference (global, not per document). Stored in browser localStorage.
    const CHAT_MODEL_PREF_KEY = 'dsh-literature-translation:chat-model-prefs';
    function modelEfforts(model) {
      return Array.isArray(model?.efforts) ? model.efforts : [];
    }
    function offEffort(model) {
      return modelEfforts(model).find(e => e.id === 'off') || null;
    }
    function levelEfforts(model) {
      return modelEfforts(model).filter(e => e.id !== 'off');
    }
    function resolvedEffort(model, chosen) {
      const efforts = modelEfforts(model);
      if (!efforts.length) return '';
      if (chosen && efforts.some(e => e.id === chosen)) return chosen;
      if (model.defaultEffort && efforts.some(e => e.id === model.defaultEffort)) return model.defaultEffort;
      const levels = levelEfforts(model);
      return levels.length ? levels[levels.length - 1].id : efforts[0].id;
    }
    function effortForRequest(model, chosen) {
      const effort = resolvedEffort(model, chosen);
      return effort || undefined;
    }

    function readChatModelPrefs() {
      try {
        const raw = window.localStorage.getItem(CHAT_MODEL_PREF_KEY);
        const obj = raw ? JSON.parse(raw) : null;
        return {
          separateChat: obj?.separateChat === true,
          chatSelection: typeof obj?.chatSelection === 'string' ? obj.chatSelection : '',
          chatEffort: typeof obj?.chatEffort === 'string' ? obj.chatEffort : '',
          translationEffort: typeof obj?.translationEffort === 'string' ? obj.translationEffort : '',
        };
      } catch {
        return { separateChat: false, chatSelection: '', chatEffort: '', translationEffort: '' };
      }
    }
    function writeChatModelPrefs(prefs) {
      try { window.localStorage.setItem(CHAT_MODEL_PREF_KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
    }

    function uid() {
      if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
      return `n-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }

    async function sha256Hex(buffer) {
      const digest = await crypto.subtle.digest('SHA-256', buffer);
      return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
    }

    function bytesToBase64(bytes) {
      let binary = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      return btoa(binary);
    }

    function PanelIcon({ size }) {
      const s = size || 20;
      return h('svg', {
        width: s, height: s, viewBox: '0 0 36 36', 'aria-hidden': true,
        style: { display: 'block' },
      },
        h('path', { d: 'M7.5 9.5c2.8-1.4 5.4-1.6 8.5-.2v17.2c-3.1-1.4-5.7-1.2-8.5.2V9.5Z', fill: 'currentColor', opacity: 0.85 }),
        h('path', { d: 'M28.5 9.5c-2.8-1.4-5.4-1.6-8.5-.2v17.2c3.1-1.4 5.7-1.2 8.5.2V9.5Z', fill: 'currentColor', opacity: 0.55 }),
        h('path', { d: 'M16 9.3v17.2', stroke: 'currentColor', strokeWidth: 1.2, fill: 'none' }),
      );
    }

    function escapeHtml(text) {
      return String(text || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }


    const MATH_SYMBOLS = {
      alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
      Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
      times: '×', cdot: '·', pm: '±', mp: '∓', leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', approx: '≈', sim: '∼', propto: '∝', infty: '∞', partial: '∂', nabla: '∇', sum: '∑', prod: '∏', int: '∫', sqrt: '√',
      rightarrow: '→', leftarrow: '←', Rightarrow: '⇒', Leftarrow: '⇐', to: '→', in: '∈', notin: '∉', subset: '⊂', cup: '∪', cap: '∩', forall: '∀', exists: '∃', degree: '°', circ: '∘', bullet: '•', ldots: '…', cdots: '⋯', dots: '…',
      '%': '%', '&': '&', '_': '_', '#': '#', '{': '{', '}': '}',
    };

    function renderMath(tex, display) {
      const src = String(tex || '').trim();
      let i = 0;
      const peek = () => src[i];
      const readGroup = () => {
        while (src[i] === ' ') i += 1;
        if (src[i] === '{') {
          i += 1;
          const start = i;
          let depth = 1;
          while (i < src.length && depth > 0) {
            if (src[i] === '{') depth += 1;
            else if (src[i] === '}') depth -= 1;
            if (depth > 0) i += 1;
          }
          const inner = src.slice(start, i);
          if (src[i] === '}') i += 1;
          return inner;
        }
        if (src[i] === '\\') {
          const start = i;
          i += 1;
          while (i < src.length && /[A-Za-z]/.test(src[i])) i += 1;
          if (i === start + 1 && i < src.length) i += 1;
          return src.slice(start, i);
        }
        if (i < src.length) {
          const ch = src[i];
          i += 1;
          return ch;
        }
        return '';
      };
      const render = (input) => {
        const saved = src;
        // local parse on substring by swapping? use recursive parser on current src only.
        return parseRange(input);
      };
      function parseRange(input) {
        let j = 0;
        const out = [];
        const group = () => {
          while (input[j] === ' ') j += 1;
          if (input[j] === '{') {
            j += 1;
            let depth = 1;
            const start = j;
            while (j < input.length && depth > 0) {
              if (input[j] === '{') depth += 1;
              else if (input[j] === '}') depth -= 1;
              if (depth > 0) j += 1;
            }
            const inner = input.slice(start, j);
            if (input[j] === '}') j += 1;
            return inner;
          }
          if (input[j] === '\\') {
            const start = j;
            j += 1;
            while (j < input.length && /[A-Za-z]/.test(input[j])) j += 1;
            if (j === start + 1 && j < input.length) j += 1;
            return input.slice(start, j);
          }
          if (j < input.length) return input[j++];
          return '';
        };
        while (j < input.length) {
          const ch = input[j];
          if (ch === '\\') {
            j += 1;
            let name = '';
            if (/[A-Za-z]/.test(input[j] || '')) {
              while (j < input.length && /[A-Za-z]/.test(input[j])) name += input[j++];
            } else {
              name = input[j] || '';
              j += 1;
            }
            if (name === 'frac' || name === 'dfrac' || name === 'tfrac') {
              const num = group();
              const den = group();
              out.push('<span class="lit-frac"><span class="lit-frac-num">' + parseRange(num) + '</span><span class="lit-frac-den">' + parseRange(den) + '</span></span>');
              continue;
            }
            if (name === 'sqrt') {
              const inner = group();
              out.push('<span class="lit-sqrt">√<span class="lit-sqrt-body">' + parseRange(inner) + '</span></span>');
              continue;
            }
            if (name === 'text' || name === 'mathrm' || name === 'mathbf' || name === 'mathit' || name === 'operatorname') {
              const inner = group();
              const cls = name === 'mathbf' ? 'lit-math-bf' : 'lit-math-rm';
              out.push('<span class="' + cls + '">' + escapeHtml(inner) + '</span>');
              continue;
            }
            if (name === 'tag') {
              const inner = group();
              out.push('<span class="lit-math-tag">(' + escapeHtml(inner) + ')</span>');
              continue;
            }
            if (name === 'left' || name === 'right') continue;
            if (name === ',' || name === ';' || name === '!' || name === ' ') {
              out.push(' ');
              continue;
            }
            if (Object.prototype.hasOwnProperty.call(MATH_SYMBOLS, name)) {
              out.push(escapeHtml(MATH_SYMBOLS[name]));
              continue;
            }
            out.push(escapeHtml(name));
            continue;
          }
          if (ch === '^' || ch === '_') {
            j += 1;
            const inner = group();
            const tag = ch === '^' ? 'sup' : 'sub';
            out.push('<' + tag + '>' + parseRange(inner) + '</' + tag + '>');
            continue;
          }
          if (ch === '{' || ch === '}') { j += 1; continue; }
          if (ch === '~') { out.push(' '); j += 1; continue; }
          out.push(escapeHtml(ch));
          j += 1;
        }
        return out.join('');
      }
      const body = parseRange(src);
      const cls = display ? 'lit-math lit-math-display' : 'lit-math lit-math-inline';
      return '<span class="' + cls + '">' + body + '</span>';
    }

    function protectMath(text) {
      const slots = [];
      let s = String(text || '');
      const keep = (tex, display) => {
        slots.push(renderMath(tex, display));
        return '\u0000M' + (slots.length - 1) + '\u0000';
      };
      s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => keep(tex, true));
      s = s.replace(/\\\[([\s\S]+?)\\\]/g, (_, tex) => keep(tex, true));
      s = s.replace(/\\\(([\s\S]+?)\\\)/g, (_, tex) => keep(tex, false));
      s = s.replace(/(^|[^\\$])\$([^$\n]+?)\$/g, (_, pre, tex) => pre + keep(tex, false));
      return { text: s, slots };
    }

    function restoreMath(html, slots) {
      return String(html || '').replace(/\u0000M(\d+)\u0000/g, (_, n) => slots[Number(n)] || '');
    }

    function inlineMarkdown(text) {
      const protectedMath = protectMath(text);
      let s = escapeHtml(protectedMath.text);
      s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
      s = s.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
      s = s.replace(/(^|[^_])_([^_]+)_(?!_)/g, '$1<em>$2</em>');
      s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer noopener">$1</a>');
      return restoreMath(s, protectedMath.slots);
    }

    function markdownToHtml(src) {
      const lines = String(src || '').replace(/\r\n?/g, '\n').split('\n');
      const html = [];
      let i = 0;
      let para = [];
      const flushPara = () => {
        if (!para.length) return;
        html.push('<p>' + inlineMarkdown(para.join(' ')) + '</p>');
        para = [];
      };
      while (i < lines.length) {
        const line = lines[i];
        const trimmed = line.trim();
        if (!trimmed) {
          flushPara();
          i += 1;
          continue;
        }
        if (/^```/.test(trimmed)) {
          flushPara();
          const fence = [];
          i += 1;
          while (i < lines.length && !/^```/.test(lines[i].trim())) {
            fence.push(escapeHtml(lines[i]));
            i += 1;
          }
          if (i < lines.length) i += 1;
          html.push('<pre><code>' + fence.join('\n') + '</code></pre>');
          continue;
        }
        if (/^\$\$/.test(trimmed) || /^\\\[/.test(trimmed)) {
          flushPara();
          const closer = trimmed.startsWith('$$') ? '$$' : '\\]';
          let buf = trimmed;
          if (!(trimmed.length > 2 && trimmed.endsWith(closer) && trimmed !== closer)) {
            i += 1;
            while (i < lines.length) {
              buf += '\n' + lines[i];
              if (lines[i].trim().endsWith(closer)) { i += 1; break; }
              i += 1;
            }
          } else {
            i += 1;
          }
          const tex = buf.replace(/^\$\$|^\\\[/, '').replace(/\$\$$|\\\]$/, '');
          html.push(renderMath(tex, true));
          continue;
        }
        const heading = /^(#{1,4})\s+(.+)$/.exec(trimmed);
        if (heading) {
          flushPara();
          const level = heading[1].length;
          html.push('<h' + level + '>' + inlineMarkdown(heading[2]) + '</h' + level + '>');
          i += 1;
          continue;
        }
        if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
          flushPara();
          html.push('<hr />');
          i += 1;
          continue;
        }
        if (/^>\s?/.test(trimmed)) {
          flushPara();
          const quote = [];
          while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
            quote.push(lines[i].trim().replace(/^>\s?/, ''));
            i += 1;
          }
          html.push('<blockquote><p>' + inlineMarkdown(quote.join(' ')) + '</p></blockquote>');
          continue;
        }
        if (/^\|/.test(trimmed) && trimmed.includes('|')) {
          flushPara();
          const rows = [];
          while (i < lines.length && /^\|/.test(lines[i].trim()) && lines[i].trim().includes('|')) {
            rows.push(lines[i].trim());
            i += 1;
          }
          if (rows.length) {
            const parseRow = (row) => row.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
            const head = parseRow(rows[0]);
            let bodyRows = rows.slice(1);
            if (bodyRows[0] && bodyRows[0].split('|').filter(Boolean).every((c) => /^:?-{3,}:?$/.test(c.trim()))) {
              bodyRows = bodyRows.slice(1);
            }
            let table = '<table><thead><tr>' + head.map((c) => '<th>' + inlineMarkdown(c) + '</th>').join('') + '</tr></thead>';
            if (bodyRows.length) {
              table += '<tbody>' + bodyRows.map((r) => '<tr>' + parseRow(r).map((c) => '<td>' + inlineMarkdown(c) + '</td>').join('') + '</tr>').join('') + '</tbody>';
            }
            table += '</table>';
            html.push(table);
          }
          continue;
        }
        if (/^([-*+])\s+/.test(trimmed) || /^\d+[.)]\s+/.test(trimmed)) {
          flushPara();
          const ordered = /^\d+[.)]\s+/.test(trimmed);
          const items = [];
          while (i < lines.length) {
            const t = lines[i].trim();
            if (!t) break;
            if (ordered) {
              if (!/^\d+[.)]\s+/.test(t)) break;
              items.push(t.replace(/^\d+[.)]\s+/, ''));
            } else {
              if (!/^([-*+])\s+/.test(t)) break;
              items.push(t.replace(/^([-*+])\s+/, ''));
            }
            i += 1;
          }
          const tag = ordered ? 'ol' : 'ul';
          html.push('<' + tag + '>' + items.map((it) => '<li>' + inlineMarkdown(it) + '</li>').join('') + '</' + tag + '>');
          continue;
        }
        para.push(trimmed);
        i += 1;
      }
      flushPara();
      return html.join('');
    }

    function MarkdownBlock({ text, fallback }) {
      const src = String(text || '');
      if (!src) return h('div', { className: 'lit-md lit-md-fallback' }, fallback || '');
      const html = markdownToHtml(src);
      return h('div', {
        className: 'lit-md',
        dangerouslySetInnerHTML: { __html: html },
      });
    }

    function useStyles() {
      useEffect(() => {
        const id = 'lit-trans-styles';
        if (document.getElementById(id)) return undefined;
        const style = document.createElement('style');
        style.id = id;
        style.textContent = `
.lit-root{display:flex;flex-direction:column;height:100%;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary)}
.lit-toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:12px 16px;border-bottom:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1)}
.lit-group{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.lit-btn,.lit-select,.lit-toggle,.lit-input,.lit-textarea{font:inherit;font-size:13px;border-radius:var(--dsw-radius-md,8px);border:1px solid var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);padding:6px 12px}
.lit-btn,.lit-toggle{cursor:pointer}
.lit-btn:hover:not(:disabled),.lit-toggle:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.lit-btn:disabled,.lit-select:disabled,.lit-toggle:disabled,.lit-input:disabled,.lit-textarea:disabled{opacity:.45;cursor:not-allowed}
.lit-btn-primary{background:var(--dsw-alias-brand-primary,var(--dsw-alias-state-business-primary));color:var(--dsw-alias-label-primary-foreground,#fff);border-color:transparent}
.lit-btn-primary:hover:not(:disabled){filter:brightness(1.05)}
.lit-btn-danger{border-color:var(--dsw-alias-state-error-primary);color:var(--dsw-alias-state-error-primary)}
.lit-select{min-width:180px;max-width:320px}
.lit-effort-select{min-width:88px;max-width:140px}
.lit-model-label[data-disabled=true]{opacity:.45}
.lit-chat-hint{font-size:12px;color:var(--dsw-alias-state-warn-primary)}
.lit-file-name,.lit-status,.lit-hint{font-size:12px;color:var(--dsw-alias-label-secondary)}
.lit-status[data-tone=error]{color:var(--dsw-alias-state-error-primary)}
.lit-status[data-tone=success]{color:var(--dsw-alias-state-success-primary)}
.lit-status[data-tone=warn]{color:var(--dsw-alias-state-warn-primary)}
.lit-toggle[aria-pressed=true]{background:var(--dsw-alias-interactive-bg-active);border-color:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-state-business-primary)}
.lit-main{display:flex;flex:1;min-height:0}
.lit-panes{display:grid;grid-template-columns:1fr 1fr;gap:0;flex:1;min-width:0;min-height:0}
.lit-pane{display:flex;flex-direction:column;min-width:0;min-height:0;border-right:1px solid var(--dsw-alias-border-l2)}
.lit-pane:last-child{border-right:none}
.lit-pane-head{padding:8px 12px;font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary);border-bottom:1px solid var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-layer-1);display:flex;justify-content:space-between;gap:8px;align-items:center}
.lit-pane-body{flex:1;min-height:0;overflow:auto;background:var(--dsw-alias-bg-base)}
.lit-empty{display:flex;align-items:center;justify-content:center;height:100%;padding:24px;text-align:center;color:var(--dsw-alias-label-tertiary);font-size:13px}
.lit-pages{padding:12px 16px 32px;display:flex;flex-direction:column;gap:16px}
.lit-page{border:1px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.lit-page-h{padding:6px 10px;font-size:11px;color:var(--dsw-alias-label-caption);background:var(--dsw-alias-bg-layer-2);border-bottom:1px solid var(--dsw-alias-border-l4)}
.lit-page-b{padding:12px 14px;word-break:break-word;font-size:14px;line-height:1.7}
.lit-md>:first-child{margin-top:0}
.lit-md>:last-child{margin-bottom:0}
.lit-md h1,.lit-md h2,.lit-md h3,.lit-md h4{margin:0.85em 0 0.4em;line-height:1.35;font-weight:700;color:var(--dsw-alias-label-primary)}
.lit-md h1{font-size:1.35em}
.lit-md h2{font-size:1.2em}
.lit-md h3{font-size:1.08em}
.lit-md h4{font-size:1em}
.lit-md p{margin:0 0 0.75em}
.lit-md ul,.lit-md ol{margin:0 0 0.75em;padding-left:1.4em}
.lit-md li{margin:0.2em 0}
.lit-md blockquote{margin:0 0 0.75em;padding:0.25em 0 0.25em 0.85em;border-left:3px solid var(--dsw-alias-border-l3);color:var(--dsw-alias-label-secondary)}
.lit-md hr{border:none;border-top:1px solid var(--dsw-alias-border-l3);margin:1em 0}
.lit-math{font-family:"Times New Roman",Times,serif}
.lit-math-display{display:block;text-align:center;margin:0.8em 0;overflow-x:auto}
.lit-math-inline{display:inline}
.lit-frac{display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;margin:0 0.15em}
.lit-frac-num{border-bottom:1px solid currentColor;padding:0 0.25em;line-height:1.15}
.lit-frac-den{padding:0 0.25em;line-height:1.15}
.lit-math-rm{font-family:"Times New Roman",Times,serif;font-style:normal}
.lit-math-bf{font-weight:700}
.lit-math-tag{margin-left:1.2em}
.lit-sqrt-body{border-top:1px solid currentColor;padding:0 0.1em}
.lit-md code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:0.92em;padding:0.1em 0.35em;border-radius:4px;background:var(--dsw-alias-bg-layer-2)}
.lit-md pre{margin:0 0 0.75em;padding:10px 12px;overflow:auto;border-radius:8px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l4)}
.lit-md pre code{padding:0;background:transparent}
.lit-md table{border-collapse:collapse;width:100%;margin:0 0 0.75em;font-size:13px}
.lit-md th,.lit-md td{border:1px solid var(--dsw-alias-border-l3);padding:6px 8px;vertical-align:top}
.lit-md th{background:var(--dsw-alias-bg-layer-2);font-weight:600}
.lit-md a{color:var(--dsw-alias-state-business-primary)}
.lit-md-fallback{white-space:pre-wrap}
.lit-hidden-input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
.lit-side{width:340px;min-width:280px;max-width:420px;border-left:1px solid var(--dsw-alias-border-l2);display:flex;flex-direction:column;min-height:0;background:var(--dsw-alias-bg-layer-1)}
.lit-side[data-collapsed=true]{display:none}
.lit-side-section{display:flex;flex-direction:column;min-height:0;flex:1;border-bottom:1px solid var(--dsw-alias-border-l3)}
.lit-side-section:last-child{border-bottom:none}
.lit-side-h{padding:8px 12px;font-size:12px;font-weight:600;display:flex;justify-content:space-between;align-items:center;gap:8px}
.lit-side-b{flex:1;min-height:0;overflow:auto;padding:8px 12px}
.lit-note{border:1px solid var(--dsw-alias-border-l3);border-radius:8px;padding:8px;margin-bottom:8px;background:var(--dsw-alias-bg-base)}
.lit-note[data-active=true]{border-color:var(--dsw-alias-state-business-primary)}
.lit-note-meta{font-size:11px;color:var(--dsw-alias-label-caption);margin-bottom:4px;display:flex;gap:6px;flex-wrap:wrap}
.lit-note-excerpt{font-size:12px;white-space:pre-wrap;word-break:break-word;color:var(--dsw-alias-label-secondary);margin-bottom:4px}
.lit-note-comment{font-size:13px;white-space:pre-wrap;word-break:break-word}
.lit-note-actions{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}
.lit-note-actions .lit-btn{padding:3px 8px;font-size:12px}
.lit-textarea{width:100%;min-height:64px;resize:vertical;box-sizing:border-box}
.lit-input{width:100%;box-sizing:border-box}
.lit-chat-log{display:flex;flex-direction:column;gap:8px}
.lit-bubble{padding:8px 10px;border-radius:8px;font-size:13px;line-height:1.55;white-space:pre-wrap;word-break:break-word}
.lit-bubble[data-role=user]{background:var(--dsw-alias-bg-layer-2)}
.lit-bubble[data-role=assistant]{background:var(--dsw-alias-interactive-bg-active,var(--dsw-alias-bg-layer-2))}
.lit-chat-compose{display:flex;flex-direction:column;gap:6px;padding:8px 12px;border-top:1px solid var(--dsw-alias-border-l3)}
.lit-pdf-stack{padding:12px;display:flex;flex-direction:column;gap:12px;align-items:center}
.lit-pdf-page{position:relative;box-shadow:0 1px 4px rgba(0,0,0,.12);background:#fff}
.lit-pdf-page canvas{display:block;width:100%;height:auto}
.lit-text-layer{position:absolute;inset:0;overflow:clip;line-height:1;opacity:1;pointer-events:auto}
.lit-text-layer span,.lit-text-layer br{position:absolute;white-space:pre;color:transparent;transform-origin:0% 0%;cursor:text}
.lit-text-layer > span,.lit-text-layer .markedContent span:not(.markedContent){z-index:1}
.lit-text-layer .lit-end-of-content{display:block;position:absolute;inset:100% 0 0;z-index:0;cursor:default;user-select:none}
.lit-text-layer.selecting .lit-end-of-content{top:0}
.lit-text-layer ::selection{background:rgba(0,100,255,.28)}
.lit-hl{position:absolute;background:rgba(255,214,10,.42);pointer-events:none;mix-blend-mode:multiply}
.lit-hl[data-flash=true]{outline:2px solid var(--dsw-alias-state-business-primary)}
.lit-mark-bar{display:flex;flex-direction:column;gap:6px;padding:8px;border:1px dashed var(--dsw-alias-border-l3);border-radius:8px;margin-bottom:8px;background:var(--dsw-alias-bg-base)}
.lit-lib{position:relative}
.lit-lib-menu{position:absolute;z-index:20;top:110%;left:0;min-width:280px;max-width:360px;max-height:320px;overflow:auto;border:1px solid var(--dsw-alias-border-l3);border-radius:8px;background:var(--dsw-alias-bg-layer-1);box-shadow:0 8px 24px rgba(0,0,0,.18);padding:6px}
.lit-lib-item{display:flex;flex-direction:column;gap:2px;padding:8px;border-radius:6px;cursor:pointer}
.lit-lib-item:hover{background:var(--dsw-alias-interactive-bg-hover)}
.lit-lib-title{font-size:13px;font-weight:600}
.lit-lib-sub{font-size:11px;color:var(--dsw-alias-label-caption)}
@media (max-width:1100px){
  .lit-main{flex-direction:column}
  .lit-side{width:100%;max-width:none;min-width:0;border-left:none;border-top:1px solid var(--dsw-alias-border-l2);max-height:42%}
  .lit-panes{grid-template-columns:1fr;grid-template-rows:1fr 1fr}
  .lit-pane{border-right:none;border-bottom:1px solid var(--dsw-alias-border-l2)}
}
`;
        document.head.appendChild(style);
        return () => { style.remove(); };
      }, []);
    }

    let pdfjsLoader = null;
    async function loadPdfjs() {
      if (pdfjsLoader) return pdfjsLoader;
      pdfjsLoader = (async () => {
        const mod = await import(`/${PDFJS_PDF}`);
        const workerRes = await fetch(PDFJS_WORKER, { credentials: 'include' });
        if (!workerRes.ok) throw new Error(`worker ${workerRes.status}`);
        const workerText = await workerRes.text();
        const blobUrl = URL.createObjectURL(new Blob([workerText], { type: 'text/javascript' }));
        mod.GlobalWorkerOptions.workerSrc = blobUrl;
        return mod;
      })();
      return pdfjsLoader;
    }



    function mulPdfMatrix(a, b) {
      return [
        a[0] * b[0] + a[2] * b[1],
        a[1] * b[0] + a[3] * b[1],
        a[0] * b[2] + a[2] * b[3],
        a[1] * b[2] + a[3] * b[3],
        a[0] * b[4] + a[2] * b[5] + a[4],
        a[1] * b[4] + a[3] * b[5] + a[5],
      ];
    }

    function compactMarkText(text) {
      return String(text || '').replace(/\s+/g, '').replace(/µ/g, 'μ');
    }

    function collectPositionedTextRuns(pdfjs, opList) {
      const OPS = pdfjs.OPS;
      const runs = [];
      let ctm = [1, 0, 0, 1, 0, 0];
      const stack = [];
      let tm = [1, 0, 0, 1, 0, 0];
      let fontName = '';
      let fontSize = 1;
      for (let i = 0; i < opList.fnArray.length; i += 1) {
        const fn = opList.fnArray[i];
        const args = opList.argsArray[i];
        if (fn === OPS.save) stack.push(ctm.slice());
        else if (fn === OPS.restore) ctm = stack.pop() || ctm;
        else if (fn === OPS.transform) ctm = mulPdfMatrix(ctm, args);
        else if (fn === OPS.beginText) tm = [1, 0, 0, 1, 0, 0];
        else if (fn === OPS.setFont) {
          fontName = args[0];
          fontSize = args[1];
        } else if (fn === OPS.setTextMatrix) tm = args.slice();
        else if (fn === OPS.moveText) tm = mulPdfMatrix(tm, [1, 0, 0, 1, args[0], args[1]]);
        else if (fn === OPS.showText || fn === OPS.showSpacedText) {
          const glyphs = args[0] || [];
          let text = '';
          let width = 0;
          let widthNoTrail = 0;
          const pieces = [];
          for (const glyph of glyphs) {
            if (typeof glyph === 'number') continue;
            const unicode = glyph.unicode || '';
            text += unicode;
            pieces.push(unicode);
          }
          const trm = mulPdfMatrix(ctm, mulPdfMatrix(tm, [fontSize, 0, 0, fontSize, 0, 0]));
          const size = Math.hypot(trm[0], trm[1]) || Math.hypot(trm[2], trm[3]);
          for (const glyph of glyphs) {
            if (typeof glyph === 'number') continue;
            width += ((glyph.width || 0) / 1000) * size;
          }
          const trimmed = text.replace(/\s+$/g, '');
          let seen = 0;
          widthNoTrail = 0;
          for (const glyph of glyphs) {
            if (typeof glyph === 'number') continue;
            const unicode = glyph.unicode || '';
            if (seen >= trimmed.length) break;
            widthNoTrail += ((glyph.width || 0) / 1000) * size;
            seen += unicode.length;
          }
          if (text) runs.push({
            text,
            x: trm[4],
            y: trm[5],
            size,
            width,
            widthNoTrail,
            fontName,
          });
        }
      }
      return runs;
    }

    function measureSpanTextWidth(span, length) {
      const node = span.firstChild;
      if (!node || node.nodeType !== 3 || length <= 0) return 0;
      const range = document.createRange();
      range.setStart(node, 0);
      range.setEnd(node, Math.min(length, node.textContent.length));
      return range.getBoundingClientRect().width;
    }

    function alignTextLayerRuns(layer, spans, items, runs, pageWidth, pageHeight, scale) {
      let runIndex = 0;
      const jobs = [];
      for (let i = 0; i < spans.length; i += 1) {
        const span = spans[i];
        const item = items[i];
        const target = compactMarkText(span.textContent);
        if (!target) continue;
        const group = [];
        let got = '';
        while (runIndex < runs.length && got.length < target.length) {
          const run = runs[runIndex];
          runIndex += 1;
          group.push(run);
          got += compactMarkText(run.text);
        }
        if (got !== target || group.length === 0) return false;
        jobs.push({ span, item, group });
      }
      for (const job of jobs) {
        const { span, item, group } = job;
        if (group.length === 1 && compactMarkText(group[0].text) === compactMarkText(span.textContent) && group[0].text.replace(/\s+/g, ' ') === span.textContent.replace(/\s+/g, ' ')) {
          // Still restyle a single run: the substitute font can be wider than the painted glyphs.
        }
        const parent = span.parentElement;
        const baseTop = parseFloat(span.style.top) || 0;
        const itemY = item.transform[5];
        const itemSize = item.height || Math.hypot(item.transform[2], item.transform[3]);
        for (const run of group) {
          const piece = document.createElement('span');
          piece.textContent = run.text;
          piece.dir = span.dir || 'ltr';
          piece.style.left = `${(100 * run.x / pageWidth).toFixed(2)}%`;
          const top = baseTop + (100 * (itemY - run.y) / pageHeight);
          piece.style.top = `${top.toFixed(2)}%`;
          if (itemSize && Math.abs(run.size - itemSize) > 0.05) {
            piece.style.fontSize = `calc(var(--scale-factor) * ${run.size.toFixed(2)}px)`;
          } else {
            piece.style.fontSize = span.style.fontSize;
          }
          const fontLoaded = run.fontName && [...document.fonts].some((font) => font.family === run.fontName && font.status === 'loaded');
          piece.style.fontFamily = fontLoaded ? `"${run.fontName}"` : span.style.fontFamily;
          parent.insertBefore(piece, span);
          const visibleLen = run.text.replace(/\s+$/g, '').length;
          const domWidth = measureSpanTextWidth(piece, visibleLen);
          const targetWidth = run.widthNoTrail > 0 ? run.widthNoTrail : run.width;
          if (domWidth > 0 && targetWidth > 0) {
            piece.style.transform = `scaleX(${(targetWidth * scale) / domWidth})`;
          }
        }
        span.remove();
      }
      return true;
    }

    const textLayerEnds = new Map();
    let textLayerSelectionBound = false;
    function bindTextLayerSelection(layer, end) {
      textLayerEnds.set(layer, end);
      layer.addEventListener('mousedown', () => { layer.classList.add('selecting'); });
      if (textLayerSelectionBound) return;
      textLayerSelectionBound = true;
      const reset = (endDiv, textLayer) => {
        if (!textLayer.isConnected) {
          textLayerEnds.delete(textLayer);
          return;
        }
        textLayer.append(endDiv);
        endDiv.style.width = '';
        endDiv.style.height = '';
        textLayer.classList.remove('selecting');
      };
      let pointerDown = false;
      let prevRange = null;
      document.addEventListener('pointerdown', () => { pointerDown = true; });
      document.addEventListener('pointerup', () => {
        pointerDown = false;
        textLayerEnds.forEach(reset);
      });
      window.addEventListener('blur', () => {
        pointerDown = false;
        textLayerEnds.forEach(reset);
      });
      document.addEventListener('selectionchange', () => {
        const selection = document.getSelection();
        if (!selection || selection.rangeCount === 0) {
          textLayerEnds.forEach(reset);
          prevRange = null;
          return;
        }
        const active = new Set();
        for (let i = 0; i < selection.rangeCount; i += 1) {
          const range = selection.getRangeAt(i);
          for (const layerDiv of textLayerEnds.keys()) {
            if (layerDiv.isConnected && range.intersectsNode(layerDiv)) active.add(layerDiv);
          }
        }
        for (const [layerDiv, endDiv] of textLayerEnds) {
          if (active.has(layerDiv)) layerDiv.classList.add('selecting');
          else reset(endDiv, layerDiv);
        }
        const range = selection.getRangeAt(0);
        const modifyStart = prevRange && (
          range.compareBoundaryPoints(Range.END_TO_END, prevRange) === 0
          || range.compareBoundaryPoints(Range.START_TO_END, prevRange) === 0
        );
        let anchor = modifyStart ? range.startContainer : range.endContainer;
        if (anchor.nodeType === 3) anchor = anchor.parentNode;
        const parentTextLayer = anchor.parentElement?.closest?.('.lit-text-layer');
        const endDiv = parentTextLayer && textLayerEnds.get(parentTextLayer);
        if (endDiv && anchor.parentElement) {
          endDiv.style.width = parentTextLayer.style.width;
          endDiv.style.height = parentTextLayer.style.height;
          anchor.parentElement.insertBefore(endDiv, modifyStart ? anchor : anchor.nextSibling);
        }
        prevRange = range.cloneRange();
      });
    }

    function PdfViewer({ data, notes, onSelection, leftRef, pageElsLeft, jumpRequest, onScroll, renderErrorLabel, renderingLabel }) {
      const hostRef = useRef(null);
      const [error, setError] = useState(null);
      const [ready, setReady] = useState(false);
      const docRef = useRef(null);

      useEffect(() => {
        let cancelled = false;
        const pageMap = pageElsLeft;
        setReady(false);
        setError(null);
        (async () => {
          try {
            const pdfjs = await loadPdfjs();
            if (cancelled) return;
            if (docRef.current) {
              try { await docRef.current.destroy(); } catch { /* ignore */ }
              docRef.current = null;
            }
            const loadingTask = pdfjs.getDocument({ data: data.slice(0) });
            const doc = await loadingTask.promise;
            if (cancelled) {
              try { await doc.destroy(); } catch { /* ignore */ }
              return;
            }
            docRef.current = doc;
            const host = hostRef.current;
            if (!host) return;
            host.innerHTML = '';
            pageMap.current.clear();
            const scale = 1.2;
            for (let i = 1; i <= doc.numPages; i += 1) {
              const page = await doc.getPage(i);
              if (cancelled) return;
              const viewport = page.getViewport({ scale });
              const pageEl = document.createElement('div');
              pageEl.className = 'lit-pdf-page';
              pageEl.dataset.page = String(i);
              pageEl.style.width = `${viewport.width}px`;
              pageEl.style.height = `${viewport.height}px`;

              const canvas = document.createElement('canvas');
              const ctx2d = canvas.getContext('2d');
              const outputScale = window.devicePixelRatio || 1;
              canvas.width = Math.floor(viewport.width * outputScale);
              canvas.height = Math.floor(viewport.height * outputScale);
              canvas.style.width = `${viewport.width}px`;
              canvas.style.height = `${viewport.height}px`;
              const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null;
              await page.render({ canvasContext: ctx2d, viewport, transform }).promise;

              const textLayerDiv = document.createElement('div');
              textLayerDiv.className = 'lit-text-layer';
              // pdf.js sizes text-layer glyphs with calc(var(--scale-factor) * …).
              // Without this variable the font-size declaration is invalid, spans
              // fall back to the inherited 16px, and selection boxes no longer
              // match the painted glyphs or stay inside one line.
              textLayerDiv.style.setProperty('--scale-factor', String(viewport.scale));
              textLayerDiv.style.width = `${viewport.width}px`;
              textLayerDiv.style.height = `${viewport.height}px`;
              const textContent = await page.getTextContent();
              const textLayer = new pdfjs.TextLayer({
                textContentSource: textContent,
                container: textLayerDiv,
                viewport,
              });
              await textLayer.render();
              const endOfContent = document.createElement('div');
              endOfContent.className = 'lit-end-of-content';
              textLayerDiv.appendChild(endOfContent);
              bindTextLayerSelection(textLayerDiv, endOfContent);

              const hlLayer = document.createElement('div');
              hlLayer.className = 'lit-hl-layer';
              hlLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
              hlLayer.dataset.hlPage = String(i);

              pageEl.appendChild(canvas);
              pageEl.appendChild(hlLayer);
              pageEl.appendChild(textLayerDiv);
              host.appendChild(pageEl);
              pageMap.current.set(i, pageEl);
              try {
                const opList = await page.getOperatorList();
                const runs = collectPositionedTextRuns(pdfjs, opList);
                const spans = [...textLayerDiv.querySelectorAll('span')].filter((span) => (
                  !span.classList.contains('markedContent')
                  && !span.classList.contains('lit-end-of-content')
                  && span.firstChild
                  && span.firstChild.nodeType === 3
                ));
                const items = textContent.items.filter((item) => item.str !== undefined && item.str !== '');
                if (spans.length === items.length) {
                  alignTextLayerRuns(
                    textLayerDiv,
                    spans,
                    items,
                    runs,
                    viewport.width / viewport.scale,
                    viewport.height / viewport.scale,
                    viewport.scale,
                  );
                }
              } catch { /* keep the pdf.js text layer if run alignment fails */ }
            }
            if (!cancelled) setReady(true);
          } catch (err) {
            if (!cancelled) setError(err instanceof Error ? err.message : String(err));
          }
        })();
        return () => {
          cancelled = true;
          if (docRef.current) {
            docRef.current.destroy?.();
            docRef.current = null;
          }
        };
      }, [data, pageElsLeft]);

      useEffect(() => {
        if (!ready || !hostRef.current) return undefined;
        const paint = () => {
          for (const pageEl of hostRef.current.querySelectorAll('.lit-pdf-page')) {
            const page = Number(pageEl.dataset.page);
            const layer = pageEl.querySelector('.lit-hl-layer');
            if (!layer) continue;
            layer.innerHTML = '';
            const pageNotes = (notes || []).filter(n => n.type === 'highlight' && Number(n.page) === page);
            for (const note of pageNotes) {
              for (const rect of note.rects || []) {
                const el = document.createElement('div');
                el.className = 'lit-hl';
                el.dataset.noteId = note.id;
                el.style.left = `${(rect.x || 0) * 100}%`;
                el.style.top = `${(rect.y || 0) * 100}%`;
                el.style.width = `${(rect.w || 0) * 100}%`;
                el.style.height = `${(rect.h || 0) * 100}%`;
                layer.appendChild(el);
              }
            }
          }
        };
        paint();
        return undefined;
      }, [notes, ready]);

      useEffect(() => {
        if (!jumpRequest || !ready) return;
        const pageEl = pageElsLeft.current.get(jumpRequest.page);
        if (pageEl) {
          pageEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          const marks = pageEl.querySelectorAll(`.lit-hl[data-note-id="${jumpRequest.id}"]`);
          marks.forEach((el) => {
            el.dataset.flash = 'true';
            setTimeout(() => { el.dataset.flash = 'false'; }, 1200);
          });
        }
      }, [jumpRequest, ready, pageElsLeft]);

      useEffect(() => {
        const host = hostRef.current;
        if (!host || !onSelection) return undefined;
        const onUp = () => {
          const sel = window.getSelection();
          if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
          const range = sel.getRangeAt(0);
          if (!host.contains(range.commonAncestorContainer)) return;
          const excerpt = String(sel.toString() || '').replace(/\s+/g, ' ').trim();
          if (!excerpt) return;
          let node = range.commonAncestorContainer;
          if (node.nodeType === 3) node = node.parentElement;
          const pageEl = node?.closest?.('.lit-pdf-page');
          if (!pageEl) return;
          const page = Number(pageEl.dataset.page);
          const pageRect = pageEl.getBoundingClientRect();
          const rects = [...range.getClientRects()]
            .filter(r => r.width > 1 && r.height > 1)
            .map(r => ({
              x: (r.left - pageRect.left) / pageRect.width,
              y: (r.top - pageRect.top) / pageRect.height,
              w: r.width / pageRect.width,
              h: r.height / pageRect.height,
            }));
          if (!rects.length) return;
          onSelection({ page, excerpt, rects });
        };
        host.addEventListener('mouseup', onUp);
        return () => host.removeEventListener('mouseup', onUp);
      }, [onSelection, ready]);

      return h('div', { className: 'lit-pane-body', ref: leftRef, onScroll },
        error
          ? h('div', { className: 'lit-empty' }, `${renderErrorLabel || 'PDF render failed'}: ${error}`)
          // The stack's contents are built imperatively by pdf.js below; React must not
          // own children inside it (host.innerHTML = '' would detach them and crash React).
          : [
              !ready && h('div', { key: 'rendering', className: 'lit-empty' }, renderingLabel || '…'),
              h('div', { key: 'stack', className: 'lit-pdf-stack', ref: hostRef }),
            ],
      );
    }


    function pageLooksComplete(row) {
      if (!row) return false;
      if (row.complete === true || row.skipped === true) return true;
      return typeof row.translation === 'string' && row.translation.trim().length > 0;
    }

    function findIncompleteFrom(pages, pageCount) {
      if (!Array.isArray(pages) || !pages.length) return null;
      const byIndex = new Map(pages.filter(p => p && p.index != null).map(p => [Number(p.index), p]));
      const max = Number(pageCount) > 0
        ? Number(pageCount)
        : Math.max(...[...byIndex.keys()]);
      for (let i = 1; i <= max; i += 1) {
        if (!pageLooksComplete(byIndex.get(i))) return i;
      }
      return null;
    }

    function upsertPageList(list, page) {
      const next = Array.isArray(list) ? [...list] : [];
      const idx = next.findIndex(p => Number(p.index) === Number(page.index));
      if (idx >= 0) next[idx] = page;
      else next.push(page);
      next.sort((a, b) => Number(a.index) - Number(b.index));
      return next;
    }

    function LiteratureTranslationPage({ remote, t }) {
      useStyles();
      const fileInputRef = useRef(null);
      const leftRef = useRef(null);
      const rightRef = useRef(null);
      const pageElsRight = useRef(new Map());
      const pageElsLeft = useRef(new Map());
      const abortRef = useRef(null);
      const chatAbortRef = useRef(null);
      const syncingRef = useRef(false);
      const saveTimerRef = useRef(null);
      const skipNextSaveRef = useRef(false);

      const [fileName, setFileName] = useState('');
      const [pdfBytes, setPdfBytes] = useState(null);
      const [pdfBase64, setPdfBase64] = useState(null);
      const [docHash, setDocHash] = useState(null);
      const [models, setModels] = useState([]);
      const [modelsStatus, setModelsStatus] = useState('idle');
      const [modelsError, setModelsError] = useState(null);
      const [selection, setSelection] = useState('');
      const chatPrefsInitRef = useRef(null);
      if (chatPrefsInitRef.current === null) chatPrefsInitRef.current = readChatModelPrefs();
      const [separateChat, setSeparateChat] = useState(chatPrefsInitRef.current.separateChat);
      const [chatSelection, setChatSelection] = useState(chatPrefsInitRef.current.chatSelection);
      const [translationEffort, setTranslationEffort] = useState(chatPrefsInitRef.current.translationEffort);
      const [chatEffort, setChatEffort] = useState(chatPrefsInitRef.current.chatEffort);
      const lastTranslationLevelRef = useRef('');
      const lastChatLevelRef = useRef('');
      const [syncScroll, setSyncScroll] = useState(false);
      const [busy, setBusy] = useState(false);
      const [chatBusy, setChatBusy] = useState(false);
      const [status, setStatus] = useState({ tone: 'warn', text: t('statusNeedBoth') });
      const [progressText, setProgressText] = useState('');
      const [docPageCount, setDocPageCount] = useState(null);
      const [pages, setPages] = useState(null);
      const [notes, setNotes] = useState([]);
      const [chat, setChat] = useState([]);
      const [sideOpen, setSideOpen] = useState(true);
      const [libraryOpen, setLibraryOpen] = useState(false);
      const [libraryItems, setLibraryItems] = useState([]);
      const [pendingMark, setPendingMark] = useState(null);
      const [markComment, setMarkComment] = useState('');
      const [freeNote, setFreeNote] = useState('');
      const [freeNotePage, setFreeNotePage] = useState('');
      const [chatInput, setChatInput] = useState('');
      const [citedIds, setCitedIds] = useState([]);
      const [jumpRequest, setJumpRequest] = useState(null);

      const selected = useMemo(() => models.find(m => m.key === selection) || null, [models, selection]);
      const selectedChat = useMemo(() => models.find(m => m.key === chatSelection) || null, [models, chatSelection]);
      // Model used by the document chat: translation model unless the separate switch is on.
      const chatTarget = separateChat ? selectedChat : selected;
      const chatModelMissing = separateChat && !selectedChat;
      const chatSelectValue = selectedChat ? chatSelection : '';

      useEffect(() => {
        writeChatModelPrefs({ separateChat, chatSelection, chatEffort, translationEffort });
      }, [separateChat, chatSelection, chatEffort, translationEffort]);
      const canTranslate = Boolean(pdfBase64 && selected && !busy);
      const incompleteFrom = useMemo(() => findIncompleteFrom(pages, docPageCount), [pages, docPageCount]);
      const hasIncompleteTranslation = incompleteFrom != null;

      const loadModels = useCallback(async () => {
        setModelsStatus('loading');
        setModelsError(null);
        try {
          // dsh >= 0.2.3-alpha.3 moved the model catalog to the models Remote namespace
          // (remote.models.catalog()); older dsh exposed remote.session.modelCatalog().
          const result = remote.models && typeof remote.models.catalog === 'function'
            ? await remote.models.catalog()
            : await remote.session.modelCatalog();
          if (!result.ok) throw new Error(`${result.error?.code || 'error'}: ${result.error?.message || t('modelLoadError')}`);
          const catalog = result.value;
          const options = [];
          for (const group of catalog.groups || []) {
            for (const model of group.models || []) {
              const efforts = Array.isArray(model.reasoning?.efforts)
                ? model.reasoning.efforts
                    .filter(e => e && typeof e.id === 'string' && e.id)
                    .map(e => ({ id: e.id, name: typeof e.name === 'string' && e.name ? e.name : e.id }))
                : [];
              options.push({
                key: `${group.id}::${model.id}`,
                provider: group.id,
                model: model.id,
                label: `${group.name || group.id} / ${model.name || model.id}`,
                efforts,
                defaultEffort: typeof model.reasoning?.defaultEffort === 'string' ? model.reasoning.defaultEffort : '',
              });
            }
          }
          setModels(options);
          setModelsStatus('ready');
          if (options.length === 1) setSelection(options[0].key);
          else if (catalog.default?.provider && catalog.default?.model) {
            const key = `${catalog.default.provider}::${catalog.default.model}`;
            if (options.some(o => o.key === key)) setSelection(key);
          }
        } catch (error) {
          setModels([]);
          setModelsStatus('error');
          setModelsError(error instanceof Error ? error.message : String(error));
        }
      }, [remote, t]);

      useEffect(() => { void loadModels(); }, [loadModels]);

      useEffect(() => {
        if (busy) return;
        setStatus((prev) => {
          // Keep failure reasons visible; do not overwrite with ready/done text.
          if (prev.tone === 'error') return prev;
          const incomplete = findIncompleteFrom(pages, docPageCount);
          if (pages && incomplete != null) {
            return { tone: 'warn', text: t('statusIncomplete', { n: incomplete }) };
          }
          if (pages) return { tone: 'success', text: t('statusDone') };
          if (pdfBase64 && selected) return { tone: 'muted', text: t('statusReady') };
          return { tone: 'warn', text: t('statusNeedBoth') };
        });
      }, [pdfBase64, selected, pages, docPageCount, busy, t]);

      const resetWorkspace = useCallback(() => {
        setFileName('');
        setPdfBytes(null);
        setPdfBase64(null);
        setDocHash(null);
        setPages(null);
        setDocPageCount(null);
        setNotes([]);
        setChat([]);
        setPendingMark(null);
        setMarkComment('');
        setCitedIds([]);
        setChatInput('');
        setJumpRequest(null);
      }, []);

      const refreshLibrary = useCallback(async () => {
        try {
          const res = await fetch(ARCHIVES_ROUTE, { credentials: 'include' });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.ok) setLibraryItems(data.items || []);
        } catch { /* ignore */ }
      }, []);

      useEffect(() => { void refreshLibrary(); }, [refreshLibrary]);

      const persistArchive = useCallback(async (override = {}) => {
        const hash = override.hash || docHash;
        if (!hash) return;
        const body = {
          hash,
          fileName: override.fileName ?? fileName,
          pages: override.pages ?? pages ?? [],
          notes: override.notes ?? notes,
          chat: override.chat ?? chat,
          provider: selected?.provider,
          model: selected?.model,
          pageCount: (override.pages ?? pages)?.length || undefined,
        };
        if (override.pdfBase64 || (!override.skipPdf && pdfBase64 && override.includePdf)) {
          body.pdfBase64 = override.pdfBase64 || pdfBase64;
        }
        const res = await fetch(ARCHIVE_UPSERT_ROUTE, {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.ok !== true) {
          throw new Error(data.message || 'save failed');
        }
        void refreshLibrary();
        return data.meta;
      }, [docHash, fileName, pages, notes, chat, selected, pdfBase64, refreshLibrary]);

      const scheduleSave = useCallback((override) => {
        if (skipNextSaveRef.current) {
          skipNextSaveRef.current = false;
          return;
        }
        if (!docHash && !override?.hash) return;
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          void persistArchive(override).then(() => {
            setStatus(s => ({ ...s, tone: s.tone === 'error' ? s.tone : 'success', text: t('saved') }));
          }).catch((err) => {
            setStatus({ tone: 'error', text: err instanceof Error ? err.message : String(err) });
          });
        }, 500);
      }, [docHash, persistArchive, t]);

      useEffect(() => () => clearTimeout(saveTimerRef.current), []);

      const flushSave = useCallback(async () => {
        if (!docHash) return;
        clearTimeout(saveTimerRef.current);
        try {
          await persistArchive({ includePdf: false });
        } catch { /* ignore flush errors when switching */ }
      }, [docHash, persistArchive]);

      useEffect(() => {
        if (!docHash) return;
        scheduleSave();
      }, [notes, chat, pages, docHash, scheduleSave]);

      const openBytes = useCallback(async (buffer, name, opts = {}) => {
        const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
        const hash = await sha256Hex(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
        const b64 = bytesToBase64(bytes);

        if (!opts.forceNew) {
          try {
            const res = await fetch(`${ARCHIVE_ROUTE}?hash=${encodeURIComponent(hash)}`, { credentials: 'include' });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.ok) {
              skipNextSaveRef.current = true;
              setDocHash(hash);
              setFileName(data.meta?.fileName || name);
              setPdfBytes(bytes);
              setPdfBase64(b64);
              setPages(Array.isArray(data.pages) && data.pages.length ? data.pages : null);
              setDocPageCount(typeof data.meta?.pageCount === 'number' ? data.meta.pageCount : (Array.isArray(data.pages) ? data.pages.length : null));
              setNotes(Array.isArray(data.notes) ? data.notes : []);
              setChat(Array.isArray(data.chat) ? data.chat : []);
              setPendingMark(null);
              setCitedIds([]);
              if (data.meta?.translationIncompleteFrom != null) {
                setStatus({ tone: 'warn', text: t('statusIncomplete', { n: data.meta.translationIncompleteFrom }) });
              } else {
                setStatus({ tone: 'success', text: t('restored') });
              }
              void refreshLibrary();
              return;
            }
          } catch { /* fall through to new archive */ }
        }

        setDocHash(hash);
        setFileName(name);
        setPdfBytes(bytes);
        setPdfBase64(b64);
        setPages(null);
        setDocPageCount(null);
        setNotes([]);
        setChat([]);
        setPendingMark(null);
        setCitedIds([]);
        try {
          await persistArchive({
            hash,
            fileName: name,
            pdfBase64: b64,
            includePdf: true,
            pages: [],
            notes: [],
            chat: [],
          });
          setStatus({ tone: 'muted', text: t('statusReady') });
        } catch (err) {
          setStatus({ tone: 'error', text: err instanceof Error ? err.message : String(err) });
        }
      }, [persistArchive, refreshLibrary, t]);

      const onFileChange = useCallback(async (event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        if (file.type && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
          setStatus({ tone: 'error', text: t('pickPdf') });
          return;
        }
        await flushSave();
        const buffer = await file.arrayBuffer();
        await openBytes(buffer, file.name, { forceNew: false });
      }, [openBytes, t, flushSave]);

      const openFromLibrary = useCallback(async (item) => {
        setLibraryOpen(false);
        await flushSave();
        try {
          const metaRes = await fetch(`${ARCHIVE_ROUTE}?hash=${encodeURIComponent(item.hash)}`, { credentials: 'include' });
          const metaData = await metaRes.json().catch(() => ({}));
          if (!metaRes.ok || !metaData.ok) throw new Error(metaData.message || 'open failed');
          const pdfRes = await fetch(`${ARCHIVE_PDF_ROUTE}?hash=${encodeURIComponent(item.hash)}`, { credentials: 'include' });
          if (!pdfRes.ok) throw new Error(`pdf ${pdfRes.status}`);
          const buffer = await pdfRes.arrayBuffer();
          const bytes = new Uint8Array(buffer);
          skipNextSaveRef.current = true;
          setDocHash(item.hash);
          setFileName(metaData.meta?.fileName || item.fileName || 'document.pdf');
          setPdfBytes(bytes);
          setPdfBase64(bytesToBase64(bytes));
          setPages(Array.isArray(metaData.pages) && metaData.pages.length ? metaData.pages : null);
          setDocPageCount(typeof metaData.meta?.pageCount === 'number' ? metaData.meta.pageCount : (Array.isArray(metaData.pages) ? metaData.pages.length : null));
          setNotes(Array.isArray(metaData.notes) ? metaData.notes : []);
          setChat(Array.isArray(metaData.chat) ? metaData.chat : []);
          setPendingMark(null);
          setCitedIds([]);
          if (metaData.meta?.translationIncompleteFrom != null) {
            setStatus({ tone: 'warn', text: t('statusIncomplete', { n: metaData.meta.translationIncompleteFrom }) });
          } else {
            setStatus({ tone: 'success', text: t('restored') });
          }
        } catch (err) {
          setStatus({ tone: 'error', text: err instanceof Error ? err.message : String(err) });
        }
      }, [t, flushSave]);

      const onTranslate = useCallback(async () => {
        if (!canTranslate || !selected || !pdfBase64 || !docHash) return;
        abortRef.current?.abort();
        const ac = new AbortController();
        abortRef.current = ac;
        setBusy(true);
        setProgressText(t('progressParsing'));
        setStatus({ tone: 'muted', text: t('progressParsing') });
        let sawTerminal = false;
        try {
          const response = await fetch(TRANSLATE_ROUTE, {
            method: 'POST',
            credentials: 'include',
            headers: { 'content-type': 'application/json', accept: 'application/x-ndjson, application/json' },
            signal: ac.signal,
            body: JSON.stringify({
              provider: selected.provider,
              model: selected.model,
              reasoningEffort: effortForRequest(selected, translationEffort),
              pdfBase64,
              fileName,
              hash: docHash,
            }),
          });

          const contentType = response.headers.get('content-type') || '';
          if (!response.ok && !contentType.includes('ndjson')) {
            const data = await response.json().catch(() => ({}));
            throw new Error(data.message || (t('statusError') + ' (' + response.status + ')'));
          }

          // Legacy JSON response fallback (non-streaming).
          if (contentType.includes('application/json') && !contentType.includes('ndjson')) {
            const data = await response.json().catch(() => ({}));
            if (!response.ok || data.ok !== true) {
              if (Array.isArray(data.pages) && data.pages.length) {
                skipNextSaveRef.current = true;
                setPages(data.pages);
              }
              throw new Error(data.message || (t('statusError') + ' (' + response.status + ')'));
            }
            skipNextSaveRef.current = true;
            setPages(data.pages || []);
            setStatus({ tone: 'success', text: t('statusDone') });
            setProgressText('');
            void refreshLibrary();
            sawTerminal = true;
            return;
          }

          if (!response.body) throw new Error(t('statusError'));
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';
          let latestPages = Array.isArray(pages) ? pages.slice() : [];

          const handleEvent = (ev) => {
            if (!ev || typeof ev !== 'object') return;
            if (ev.type === 'progress' && typeof ev.message === 'string') {
              if (typeof ev.pageCount === 'number' && ev.pageCount > 0) setDocPageCount(ev.pageCount);
              setProgressText(ev.message);
              setStatus({ tone: 'muted', text: ev.message });
              return;
            }
            if (ev.type === 'page' && ev.page && ev.page.index != null) {
              if (typeof ev.pageCount === 'number' && ev.pageCount > 0) setDocPageCount(ev.pageCount);
              latestPages = upsertPageList(latestPages, ev.page);
              skipNextSaveRef.current = true;
              setPages(latestPages);
              return;
            }
            if (ev.type === 'done') {
              sawTerminal = true;
              skipNextSaveRef.current = true;
              latestPages = Array.isArray(ev.pages) ? ev.pages : latestPages;
              if (typeof ev.pageCount === 'number' && ev.pageCount > 0) setDocPageCount(ev.pageCount);
              else setDocPageCount(latestPages.length || null);
              setPages(latestPages);
              setProgressText('');
              setStatus({ tone: 'success', text: t('statusDone') });
              void refreshLibrary();
              return;
            }
            if (ev.type === 'error' || ev.type === 'incomplete') {
              sawTerminal = true;
              if (typeof ev.pageCount === 'number' && ev.pageCount > 0) setDocPageCount(ev.pageCount);
              if (Array.isArray(ev.pages) && ev.pages.length) {
                skipNextSaveRef.current = true;
                latestPages = ev.pages;
                setPages(latestPages);
              }
              setProgressText('');
              const msg = typeof ev.message === 'string' && ev.message
                ? ev.message
                : t('statusError');
              setStatus({ tone: ev.type === 'incomplete' ? 'warn' : 'error', text: msg });
              void refreshLibrary();
            }
          };

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            let nl;
            while ((nl = buffer.indexOf('\n')) >= 0) {
              const line = buffer.slice(0, nl).trim();
              buffer = buffer.slice(nl + 1);
              if (!line) continue;
              let ev;
              try { ev = JSON.parse(line); } catch { continue; }
              handleEvent(ev);
            }
          }
          const tail = buffer.trim();
          if (tail) {
            try { handleEvent(JSON.parse(tail)); } catch { /* ignore */ }
          }
          if (!sawTerminal) {
            setProgressText('');
            const incomplete = findIncompleteFrom(latestPages, docPageCount);
            if (latestPages.length) {
              skipNextSaveRef.current = true;
              setPages(latestPages);
            }
            if (incomplete != null) {
              setStatus({ tone: 'warn', text: t('statusIncomplete', { n: incomplete }) });
            } else if (latestPages.length) {
              setStatus({ tone: 'success', text: t('statusDone') });
            } else {
              setStatus({ tone: 'error', text: t('statusError') });
            }
            void refreshLibrary();
          }
        } catch (error) {
          if (error?.name === 'AbortError') {
            setProgressText('');
            setStatus({ tone: 'warn', text: t('cancelled') });
          } else {
            setProgressText('');
            setStatus({ tone: 'error', text: error instanceof Error ? error.message : String(error) });
          }
        } finally {
          setBusy(false);
        }
      }, [canTranslate, selected, pdfBase64, fileName, docHash, t, refreshLibrary, translationEffort, pages]);

      const translationExcerptFor = useCallback((page, excerpt) => {
        if (!pages || !page) return '';
        const row = pages.find(p => Number(p.index) === Number(page));
        if (!row?.translation) return '';
        // Best-effort: include a slice of the page translation for model citation.
        const text = String(row.translation);
        if (!excerpt) return text.slice(0, 500);
        return text.slice(0, 800);
      }, [pages]);

      const savePendingMark = useCallback(() => {
        if (!pendingMark) return;
        const note = {
          id: uid(),
          type: 'highlight',
          page: pendingMark.page,
          excerpt: pendingMark.excerpt,
          comment: markComment.trim(),
          rects: pendingMark.rects,
          translationExcerpt: translationExcerptFor(pendingMark.page, pendingMark.excerpt),
          createdAt: new Date().toISOString(),
        };
        setNotes(prev => [note, ...prev]);
        setPendingMark(null);
        setMarkComment('');
        setSideOpen(true);
      }, [pendingMark, markComment, translationExcerptFor]);

      const addFreeformNote = useCallback(() => {
        const comment = freeNote.trim();
        if (!comment) return;
        const pageNum = freeNotePage.trim() ? Number(freeNotePage) : null;
        const note = {
          id: uid(),
          type: 'freeform',
          page: Number.isFinite(pageNum) && pageNum > 0 ? pageNum : null,
          excerpt: pageNum && pages ? String(pages.find(p => p.index === pageNum)?.sourceText || '').slice(0, 280) : '',
          comment,
          rects: [],
          translationExcerpt: pageNum ? translationExcerptFor(pageNum, '') : '',
          createdAt: new Date().toISOString(),
        };
        setNotes(prev => [note, ...prev]);
        setFreeNote('');
        setFreeNotePage('');
      }, [freeNote, freeNotePage, pages, translationExcerptFor]);

      const deleteNote = useCallback((id) => {
        setNotes(prev => prev.filter(n => n.id !== id));
        setCitedIds(prev => prev.filter(x => x !== id));
      }, []);

      const toggleCite = useCallback((id) => {
        setCitedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
      }, []);

      const sendChat = useCallback(async () => {
        if (!chatTarget || !chatInput.trim() || chatBusy) return;
        const question = chatInput.trim();
        const citedNotes = citedIds.length
          ? notes.filter(n => citedIds.includes(n.id))
          : [];
        const userMsg = {
          id: uid(),
          role: 'user',
          content: question,
          createdAt: new Date().toISOString(),
          citedNoteIds: citedNotes.map(n => n.id),
        };
        const history = [...chat, userMsg];
        setChat(history);
        setChatInput('');
        setChatBusy(true);
        chatAbortRef.current?.abort();
        const ac = new AbortController();
        chatAbortRef.current = ac;
        try {
          const relatedPages = [];
          const pageSet = new Set(citedNotes.map(n => n.page).filter(Boolean));
          if (pages) {
            for (const p of pages) {
              if (pageSet.size === 0 || pageSet.has(p.index)) relatedPages.push(p);
            }
          }
          const res = await fetch(CHAT_ROUTE, {
            method: 'POST',
            credentials: 'include',
            headers: { 'content-type': 'application/json' },
            signal: ac.signal,
            body: JSON.stringify({
              provider: chatTarget.provider,
              model: chatTarget.model,
              reasoningEffort: effortForRequest(chatTarget, separateChat ? chatEffort : translationEffort),
              hash: docHash,
              question,
              history: history.filter(m => m.role === 'user' || m.role === 'assistant').slice(0, -1).map(m => ({
                role: m.role,
                content: m.content,
              })),
              citedNotes,
              pages: relatedPages.slice(0, 6),
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || data.ok !== true) throw new Error(data.message || 'chat failed');
          setChat(prev => [...prev, data.message]);
        } catch (error) {
          if (error?.name !== 'AbortError') {
            setChat(prev => [...prev, {
              id: uid(),
              role: 'assistant',
              content: error instanceof Error ? error.message : String(error),
              createdAt: new Date().toISOString(),
            }]);
          }
        } finally {
          setChatBusy(false);
        }
      }, [chatTarget, chatInput, chatBusy, citedIds, notes, chat, pages, docHash]);

      const clearChat = useCallback(() => {
        setChat([]);
      }, []);

      const exportCurrent = useCallback(async () => {
        if (!docHash) {
          setStatus({ tone: 'warn', text: t('noArchive') });
          return;
        }
        try {
          await persistArchive({ includePdf: false });
          const res = await fetch(ARCHIVE_EXPORT_ROUTE, {
            method: 'POST',
            credentials: 'include',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ hash: docHash }),
          });
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw new Error(data.message || `export ${res.status}`);
          }
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${(fileName || 'document').replace(/\.pdf$/i, '')}.zip`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          setStatus({ tone: 'success', text: t('exportDone') });
        } catch (err) {
          setStatus({ tone: 'error', text: err instanceof Error ? err.message : String(err) });
        }
      }, [docHash, persistArchive, fileName, t]);

      const deleteCurrent = useCallback(async () => {
        if (!docHash) {
          setStatus({ tone: 'warn', text: t('noArchive') });
          return;
        }
        if (!window.confirm(t('confirmDelete'))) return;
        try {
          const res = await fetch(ARCHIVE_DELETE_ROUTE, {
            method: 'POST',
            credentials: 'include',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ hash: docHash }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || data.ok !== true) throw new Error(data.message || 'delete failed');
          resetWorkspace();
          setStatus({ tone: 'success', text: t('deleted') });
          void refreshLibrary();
        } catch (err) {
          setStatus({ tone: 'error', text: err instanceof Error ? err.message : String(err) });
        }
      }, [docHash, t, resetWorkspace, refreshLibrary]);

      const findDominantPage = useCallback((scroller, map) => {
        if (!scroller) return null;
        const mid = scroller.scrollTop + scroller.clientHeight * 0.25;
        let best = null;
        let bestDist = Infinity;
        for (const [index, el] of map.entries()) {
          const center = el.offsetTop + el.offsetHeight / 2;
          const dist = Math.abs(center - mid);
          if (dist < bestDist) { bestDist = dist; best = index; }
        }
        return best;
      }, []);

      const syncFromLeft = useCallback(() => {
        if (!syncScroll || syncingRef.current) return;
        const left = leftRef.current;
        const right = rightRef.current;
        if (!left || !right) return;
        syncingRef.current = true;
        if (pages && pages.length) {
          const page = findDominantPage(left, pageElsLeft.current);
          if (page != null) {
            const el = pageElsRight.current.get(page);
            if (el) right.scrollTop = Math.max(0, el.offsetTop - 8);
          }
        } else {
          const maxL = left.scrollHeight - left.clientHeight;
          const maxR = right.scrollHeight - right.clientHeight;
          if (maxL > 0 && maxR > 0) right.scrollTop = (left.scrollTop / maxL) * maxR;
        }
        requestAnimationFrame(() => { syncingRef.current = false; });
      }, [syncScroll, pages, findDominantPage]);

      const syncFromRight = useCallback(() => {
        if (!syncScroll || syncingRef.current) return;
        const left = leftRef.current;
        const right = rightRef.current;
        if (!left || !right) return;
        syncingRef.current = true;
        if (pages && pages.length) {
          const page = findDominantPage(right, pageElsRight.current);
          if (page != null) {
            const el = pageElsLeft.current.get(page);
            if (el) left.scrollTop = Math.max(0, el.offsetTop - 8);
          }
        } else {
          const maxL = left.scrollHeight - left.clientHeight;
          const maxR = right.scrollHeight - right.clientHeight;
          if (maxL > 0 && maxR > 0) left.scrollTop = (right.scrollTop / maxR) * maxL;
        }
        requestAnimationFrame(() => { syncingRef.current = false; });
      }, [syncScroll, pages, findDominantPage]);

      const rightContent = pages
        ? h('div', { className: 'lit-pages' },
            pages.map(page => h('div', {
              key: `r-${page.index}`,
              className: 'lit-page',
              ref: (el) => {
                if (el) pageElsRight.current.set(page.index, el);
                else pageElsRight.current.delete(page.index);
              },
              'data-page': page.index,
            },
              h('div', { className: 'lit-page-h' }, t('pageLabel', { n: page.index })),
              h('div', { className: 'lit-page-b' },
                page.skipped
                  ? t('skipped')
                  : h(MarkdownBlock, { text: page.translation || '', fallback: '' }),
              ),
            )),
          )
        : h('div', { className: 'lit-empty' }, busy ? (progressText || t('translating')) : t('emptyRight'));

      const citedNotes = notes.filter(n => citedIds.includes(n.id));

      return h('div', { className: 'lit-root', 'data-panel': PANEL_ID },
        h('div', { className: 'lit-toolbar' },
          h('div', { className: 'lit-group' },
            h('input', {
              ref: fileInputRef,
              className: 'lit-hidden-input',
              type: 'file',
              accept: 'application/pdf,.pdf',
              onChange: onFileChange,
            }),
            h('button', {
              type: 'button', className: 'lit-btn', disabled: busy,
              onClick: () => fileInputRef.current?.click(),
            }, t('chooseFile')),
            h('span', { className: 'lit-file-name' }, fileName || t('noFile')),
          ),
          h('div', { className: 'lit-group lit-lib' },
            h('button', {
              type: 'button', className: 'lit-toggle',
              'aria-pressed': libraryOpen ? 'true' : 'false',
              onClick: () => {
                setLibraryOpen(v => !v);
                void refreshLibrary();
              },
            }, t('library')),
            libraryOpen && h('div', { className: 'lit-lib-menu', role: 'menu' },
              libraryItems.length === 0
                ? h('div', { className: 'lit-lib-sub', style: { padding: 8 } }, t('libraryEmpty'))
                : libraryItems.map(item => h('div', {
                  key: item.hash,
                  className: 'lit-lib-item',
                  role: 'menuitem',
                  onClick: () => void openFromLibrary(item),
                },
                  h('div', { className: 'lit-lib-title' }, item.fileName || item.hash.slice(0, 12)),
                  h('div', { className: 'lit-lib-sub' },
                    `${(item.updatedAt || '').replace('T', ' ').slice(0, 19)} · ${item.hasTranslation ? '译文' : '无译文'} · 笔记 ${item.noteCount || 0}`,
                  ),
                )),
            ),
          ),
          h('div', { className: 'lit-group' },
            h('label', { className: 'lit-file-name', htmlFor: 'lit-model-select' }, t('translationModel')),
            h('select', {
              id: 'lit-model-select',
              className: 'lit-select',
              value: selection,
              disabled: busy || modelsStatus === 'loading',
              onChange: (e) => setSelection(e.target.value),
            },
              h('option', { value: '' }, modelsStatus === 'loading' ? t('loadingModels') : (models.length ? t('noModel') : t('noModels'))),
              ...models.map(m => h('option', { key: m.key, value: m.key }, m.label)),
            ),
            (() => {
              const efforts = modelEfforts(selected);
              if (!selected || !efforts.length) return null;
              const off = offEffort(selected);
              const levels = levelEfforts(selected);
              const current = resolvedEffort(selected, translationEffort);
              const thinkingOn = !(off && current === 'off');
              return h(React.Fragment, null,
                off ? h('button', {
                  type: 'button',
                  className: 'lit-toggle',
                  role: 'switch',
                  id: 'lit-translation-thinking-switch',
                  'aria-checked': thinkingOn ? 'true' : 'false',
                  'aria-pressed': thinkingOn ? 'true' : 'false',
                  disabled: busy,
                  onClick: () => {
                    if (thinkingOn) {
                      if (current && current !== 'off') lastTranslationLevelRef.current = current;
                      setTranslationEffort('off');
                    } else {
                      const remembered = lastTranslationLevelRef.current;
                      const fallback = (remembered && levels.some(e => e.id === remembered))
                        ? remembered
                        : ((selected.defaultEffort && selected.defaultEffort !== 'off' && levels.some(e => e.id === selected.defaultEffort))
                          ? selected.defaultEffort
                          : (levels[levels.length - 1] ? levels[levels.length - 1].id : ''));
                      setTranslationEffort(fallback);
                    }
                  },
                }, t('thinking')) : null,
                levels.length ? h('label', { className: 'lit-file-name', htmlFor: 'lit-translation-effort-select' }, t('thinkingLevel')) : null,
                levels.length ? h('select', {
                  id: 'lit-translation-effort-select',
                  className: 'lit-select lit-effort-select',
                  value: thinkingOn ? current : ((lastTranslationLevelRef.current && levels.some(e => e.id === lastTranslationLevelRef.current)) ? lastTranslationLevelRef.current : (levels[levels.length - 1] ? levels[levels.length - 1].id : '')),
                  disabled: busy || !thinkingOn,
                  onChange: (e) => setTranslationEffort(e.target.value),
                }, levels.map(e => h('option', { key: e.id, value: e.id }, e.name))) : null,
              );
            })(),
            h('button', {
              type: 'button',
              className: 'lit-toggle',
              role: 'switch',
              id: 'lit-separate-chat-switch',
              'aria-checked': separateChat ? 'true' : 'false',
              'aria-pressed': separateChat ? 'true' : 'false',
              title: t('separateChatHint'),
              disabled: busy,
              onClick: () => setSeparateChat(v => !v),
            }, t('separateChat')),
            h('label', {
              className: 'lit-file-name lit-model-label',
              htmlFor: 'lit-chat-model-select',
              'data-disabled': separateChat ? 'false' : 'true',
            }, t('chatModel')),
            h('select', {
              id: 'lit-chat-model-select',
              className: 'lit-select',
              value: chatSelectValue,
              disabled: !separateChat || busy || modelsStatus === 'loading',
              title: separateChat ? undefined : t('chatModelDisabledHint'),
              'aria-disabled': separateChat ? 'false' : 'true',
              onChange: (e) => setChatSelection(e.target.value),
            },
              h('option', { value: '' }, modelsStatus === 'loading' ? t('loadingModels') : (models.length ? t('noChatModel') : t('noModels'))),
              ...models.map(m => h('option', { key: m.key, value: m.key }, m.label)),
            ),
            (() => {
              const model = selectedChat;
              const efforts = modelEfforts(model);
              if (!separateChat || !model || !efforts.length) return null;
              const off = offEffort(model);
              const levels = levelEfforts(model);
              const current = resolvedEffort(model, chatEffort);
              const thinkingOn = !(off && current === 'off');
              return h(React.Fragment, null,
                off ? h('button', {
                  type: 'button',
                  className: 'lit-toggle',
                  role: 'switch',
                  id: 'lit-chat-thinking-switch',
                  'aria-checked': thinkingOn ? 'true' : 'false',
                  'aria-pressed': thinkingOn ? 'true' : 'false',
                  disabled: busy,
                  onClick: () => {
                    if (thinkingOn) {
                      if (current && current !== 'off') lastChatLevelRef.current = current;
                      setChatEffort('off');
                    } else {
                      const remembered = lastChatLevelRef.current;
                      const fallback = (remembered && levels.some(e => e.id === remembered))
                        ? remembered
                        : ((model.defaultEffort && model.defaultEffort !== 'off' && levels.some(e => e.id === model.defaultEffort))
                          ? model.defaultEffort
                          : (levels[levels.length - 1] ? levels[levels.length - 1].id : ''));
                      setChatEffort(fallback);
                    }
                  },
                }, t('thinking')) : null,
                levels.length ? h('label', { className: 'lit-file-name', htmlFor: 'lit-chat-effort-select' }, t('thinkingLevel')) : null,
                levels.length ? h('select', {
                  id: 'lit-chat-effort-select',
                  className: 'lit-select lit-effort-select',
                  value: thinkingOn ? current : ((lastChatLevelRef.current && levels.some(e => e.id === lastChatLevelRef.current)) ? lastChatLevelRef.current : (levels[levels.length - 1] ? levels[levels.length - 1].id : '')),
                  disabled: busy || !thinkingOn,
                  onChange: (e) => setChatEffort(e.target.value),
                }, levels.map(e => h('option', { key: e.id, value: e.id }, e.name))) : null,
              );
            })(),
            h('button', {
              type: 'button', className: 'lit-btn', disabled: busy,
              onClick: () => void loadModels(),
            }, t('refreshModels')),
          ),
          h('div', { className: 'lit-group' },
            h('button', {
              type: 'button',
              className: 'lit-btn lit-btn-primary',
              disabled: !canTranslate,
              onClick: () => void onTranslate(),
            }, busy ? (progressText || t('translating')) : (hasIncompleteTranslation ? t('continueTranslate') : t('startTranslate'))),
            h('button', {
              type: 'button',
              className: 'lit-toggle',
              role: 'switch',
              'aria-checked': syncScroll ? 'true' : 'false',
              'aria-pressed': syncScroll ? 'true' : 'false',
              onClick: () => setSyncScroll(v => !v),
            }, t('syncScroll')),
            h('button', {
              type: 'button',
              className: 'lit-toggle',
              'aria-pressed': sideOpen ? 'true' : 'false',
              onClick: () => setSideOpen(v => !v),
            }, t('sideToggle')),
            h('button', {
              type: 'button', className: 'lit-btn', disabled: !docHash || busy,
              onClick: () => void exportCurrent(),
            }, t('exportArchive')),
            h('button', {
              type: 'button', className: 'lit-btn lit-btn-danger', disabled: !docHash || busy,
              onClick: () => void deleteCurrent(),
            }, t('deleteArchive')),
          ),
          h('div', {
            className: 'lit-status',
            'data-tone': status.tone === 'muted' ? undefined : status.tone,
          }, modelsError ? `${t('modelLoadError')}: ${modelsError}` : status.text),
        ),
        h('div', { className: 'lit-main' },
          h('div', { className: 'lit-panes' },
            h('section', { className: 'lit-pane', 'aria-label': t('leftTitle') },
              h('div', { className: 'lit-pane-head' },
                h('span', null, t('leftTitle')),
                h('span', { className: 'lit-hint' }, t('markHint')),
              ),
              pdfBytes
                ? h(PdfViewer, {
                  data: pdfBytes,
                  notes,
                  leftRef,
                  pageElsLeft,
                  jumpRequest,
                  onScroll: syncFromLeft,
                  renderErrorLabel: t('pdfRenderError'),
                  renderingLabel: t('renderingPdf'),
                  onSelection: (mark) => {
                    setPendingMark(mark);
                    setMarkComment('');
                    setSideOpen(true);
                  },
                })
                : h('div', { className: 'lit-pane-body' }, h('div', { className: 'lit-empty' }, t('emptyLeft'))),
            ),
            h('section', { className: 'lit-pane', 'aria-label': t('rightTitle') },
              h('div', { className: 'lit-pane-head' }, t('rightTitle')),
              h('div', { className: 'lit-pane-body', ref: rightRef, onScroll: syncFromRight }, rightContent),
            ),
          ),
          h('aside', { className: 'lit-side', 'data-collapsed': sideOpen ? 'false' : 'true', 'aria-label': t('notesPanel') },
            h('div', { className: 'lit-side-section' },
              h('div', { className: 'lit-side-h' },
                h('span', null, t('notesTitle')),
                h('button', {
                  type: 'button', className: 'lit-btn',
                  onClick: () => {
                    if (citedIds.length) setCitedIds([]);
                    else setCitedIds(notes.map(n => n.id));
                  },
                }, citedIds.length ? t('clearCite') : t('citeAll')),
              ),
              h('div', { className: 'lit-side-b' },
                pendingMark && h('div', { className: 'lit-mark-bar' },
                  h('div', { className: 'lit-note-meta' },
                    `${t('pendingMark')} · ${t('selectionPage', { n: pendingMark.page })}`,
                  ),
                  h('div', { className: 'lit-note-excerpt' }, pendingMark.excerpt),
                  h('textarea', {
                    className: 'lit-textarea',
                    placeholder: t('noteCommentPlaceholder'),
                    value: markComment,
                    onChange: (e) => setMarkComment(e.target.value),
                  }),
                  h('div', { className: 'lit-note-actions' },
                    h('button', { type: 'button', className: 'lit-btn lit-btn-primary', onClick: savePendingMark }, t('saveMark')),
                    h('button', { type: 'button', className: 'lit-btn', onClick: () => setPendingMark(null) }, t('cancel')),
                  ),
                ),
                h('div', { className: 'lit-mark-bar' },
                  h('textarea', {
                    className: 'lit-textarea',
                    placeholder: t('freeNotePlaceholder'),
                    value: freeNote,
                    onChange: (e) => setFreeNote(e.target.value),
                  }),
                  h('input', {
                    className: 'lit-input',
                    placeholder: t('pageLabel', { n: '#' }),
                    value: freeNotePage,
                    onChange: (e) => setFreeNotePage(e.target.value),
                  }),
                  h('button', { type: 'button', className: 'lit-btn', onClick: addFreeformNote }, t('addFreeNote')),
                ),
                notes.length === 0
                  ? h('div', { className: 'lit-hint' }, t('markHint'))
                  : notes.map(note => h('div', {
                    key: note.id,
                    className: 'lit-note',
                    'data-active': citedIds.includes(note.id) ? 'true' : 'false',
                  },
                    h('div', { className: 'lit-note-meta' },
                      h('span', null, note.type === 'highlight' ? t('noteTypeHighlight') : t('noteTypeFree')),
                      note.page != null && h('span', null, t('pageLabel', { n: note.page })),
                    ),
                    note.excerpt ? h('div', { className: 'lit-note-excerpt' }, note.excerpt) : null,
                    note.comment ? h('div', { className: 'lit-note-comment' }, note.comment) : null,
                    h('div', { className: 'lit-note-actions' },
                      note.type === 'highlight' && h('button', {
                        type: 'button', className: 'lit-btn',
                        onClick: () => setJumpRequest({ id: note.id, page: note.page, ts: Date.now() }),
                      }, t('jumpNote')),
                      h('button', {
                        type: 'button', className: 'lit-btn',
                        onClick: () => toggleCite(note.id),
                      }, t('citeNote')),
                      h('button', {
                        type: 'button', className: 'lit-btn lit-btn-danger',
                        onClick: () => deleteNote(note.id),
                      }, t('deleteNote')),
                    ),
                  )),
              ),
            ),
            h('div', { className: 'lit-side-section' },
              h('div', { className: 'lit-side-h' },
                h('span', null, t('chatTitle')),
                h('span', { className: 'lit-hint' }, t('cited', { n: citedNotes.length })),
              ),
              h('div', { className: 'lit-side-b' },
                h('div', { className: 'lit-chat-log' },
                  chat.map(msg => h('div', {
                    key: msg.id,
                    className: 'lit-bubble',
                    'data-role': msg.role,
                  }, msg.content)),
                ),
              ),
              h('div', { className: 'lit-chat-compose' },
                chatModelMissing && h('div', { className: 'lit-chat-hint', role: 'status' }, t('chatNeedChatModel')),
                h('textarea', {
                  className: 'lit-textarea',
                  placeholder: t('chatPlaceholder'),
                  value: chatInput,
                  disabled: chatBusy || (!separateChat && !selected),
                  onChange: (e) => setChatInput(e.target.value),
                }),
                h('div', { className: 'lit-group' },
                  h('button', {
                    type: 'button',
                    className: 'lit-btn lit-btn-primary',
                    disabled: chatBusy || !chatTarget || !chatInput.trim(),
                    title: chatModelMissing ? t('chatNeedChatModel') : undefined,
                    onClick: () => void sendChat(),
                  }, chatBusy ? t('chatting') : t('sendChat')),
                  h('button', {
                    type: 'button', className: 'lit-btn', disabled: chatBusy || chat.length === 0,
                    onClick: clearChat,
                  }, t('clearChat')),
                ),
              ),
            ),
          ),
        ),
      );
    }

    return {
      inject: ['slots', 'locale', 'layout', 'remote', 'remote.session', 'remote.models'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'literature-translation: dictionaries');
        const bind = ctx.locale.bind(NS);

        ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: () => ({ remote: ctx.remote }),
        }, function MainPanel(props) {
          const translate = (key, vars) => {
            try { return bind(key, vars); } catch { return tr(zh, key, vars); }
          };
          const tFn = typeof bind === 'function'
            ? (key, vars) => {
                const raw = bind(key);
                if (!vars) return raw;
                let s = String(raw);
                for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
                return s;
              }
            : translate;
          return h(LiteratureTranslationPage, { remote: props.remote || ctx.remote, t: tFn });
        })), 'literature-translation: main panel');

        ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 25,
          label: () => (typeof bind === 'function' ? bind('panel') : zh.panel),
          locale: NS,
        }, PanelIcon)), 'literature-translation: sidebar entry');
      },
    };
  },
});
