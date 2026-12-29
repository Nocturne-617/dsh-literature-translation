window.__ModuleLoader__.load({
  id: '@local/dsh-literature-translation',
  factory(require) {
    const React = require('react');
    const { useCallback, useEffect, useMemo, useRef, useState } = React;
    const h = React.createElement;

    const PANEL_ID = 'literature-translation';
    const NS = 'literatureTranslation';
    const TRANSLATE_ROUTE = 'api/literature-translation/translate';
    const TRANSLATE_JOB_ROUTE = 'api/literature-translation/translate/job';
    const TRANSLATE_CANCEL_ROUTE = 'api/literature-translation/translate/cancel';
    const CHAT_ROUTE = 'api/literature-translation/chat';
    const LAST_DOC_HASH_KEY = 'dsh-literature-translation:last-doc-hash';

    /** Survives panel unmount within the same page session (not a full refresh). */
    const workspaceSession = {
      snapshot: null,
      listeners: new Set(),
      getSnapshot() {
        return this.snapshot;
      },
      update(patch, options = {}) {
        const emit = options.emit !== false;
        this.snapshot = { ...(this.snapshot || {}), ...patch, _ts: Date.now() };
        if (typeof patch.docHash === 'string' && patch.docHash) {
          try { window.localStorage.setItem(LAST_DOC_HASH_KEY, patch.docHash); } catch { /* ignore */ }
        }
        if (emit) {
          for (const fn of this.listeners) {
            try { fn(this.snapshot); } catch { /* ignore */ }
          }
        }
      },
      subscribe(fn) {
        this.listeners.add(fn);
        return () => { this.listeners.delete(fn); };
      },
    };

    function readLastDocHash() {
      try { return window.localStorage.getItem(LAST_DOC_HASH_KEY) || ''; } catch { return ''; }
    }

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
      zoomOut: '缩小',
      zoomIn: '放大',
      zoomReset: '默认',
      zoomLevel: '{n}%',
      refreshModels: '刷新模型',
      noFile: '未选择文件',
      noModel: '未选择模型',
      loadingModels: '正在加载模型列表…',
      noModels: '当前没有可用模型。请先在设置中配置模型服务商。',
      modelLoadError: '加载模型列表失败',
      modelCatalogUnavailable: '当前 dsh 版本没有可用的模型目录接口，请升级 dsh 后重试',
      translating: '正在翻译…',
      progressParsing: '正在解析 PDF…',
      progressSaving: '正在保存档案…',
      progressPage: '正在翻译第 {n}/{total} 页',
      statusIncomplete: '译文未完成，从第 {n} 页起可继续',
      statusStopped: '已停止翻译，可从第 {n} 页继续',
      continueTranslate: '继续翻译',
      stopTranslate: '停止翻译',
      stopping: '正在停止…',
      stopNoJob: '当前没有正在进行的翻译',
      leftTitle: '原文 PDF',
      rightTitle: '中文译文',
      emptyLeft: '请选择一个 PDF 文件',
      emptyRight: '译文将显示在这里',
      pageLabel: '第 {n} 页',
      skipped: '（本页无文本，已跳过）',
      skippedCover: '（期刊封面页，无论文正文，已跳过）',
      skippedBackMatter: '（本页为文末无关内容，已省略）',
      emptyTranslation: '（本页译文为空，可继续翻译重试）',
      statusReady: '已选择文件与模型，可以开始翻译',
      statusNeedBoth: '请先选择 PDF 文件和模型',
      statusDone: '翻译完成',
      statusError: '翻译出错',
      cancelled: '已取消',
      pickPdf: '请选择 PDF 文件',
      dropHint: '松开鼠标，打开这份 PDF',
      dropSub: '与「选择文件」相同：按内容建立或恢复文献档案',
      dropBusy: '翻译还在进行，请先停止或等它结束再拖入新的 PDF',
      dropBadType: '只能拖入 PDF 文件（收到：{name}）',
      dropUnknownType: '未知类型',
      dropMultiple: '一次只打开一份文献，已打开其中的第一个 PDF',
      dropReadFailed: '读取拖入的文件失败：{msg}',
      library: '文献库',
      libraryEmpty: '还没有保存的文献。用「选择文件」导入 PDF 后会自动建立档案。',
      libraryRefresh: '刷新',
      libraryLoading: '正在加载文献库…',
      libraryCount: '共 {n} 篇',
      librarySearch: '搜索文件名、模型或哈希',
      libraryNoMatch: '没有匹配的文献',
      libraryUntitled: '未命名文献',
      libraryCurrent: '当前',
      libraryPages: '第 {n} 页',
      libraryNotes: '{n} 条笔记',
      libraryUpdated: '更新于 {at}',
      libraryTranslated: '已翻译',
      libraryIncomplete: '未翻完',
      libraryIncompleteFrom: '未翻完（自第 {n} 页）',
      libraryUntranslated: '未翻译',
      libraryDeleteHint: '删除后不可恢复',
      libraryClose: '关闭',
      delete: '删除',
      confirmDeleteShort: '确认删除',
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
      jumpCite: '跳转到原文与译文',
      citeJumpNoRight: '该页暂无译文可跳转',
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
      zoomOut: 'Zoom out',
      zoomIn: 'Zoom in',
      zoomReset: 'Reset',
      zoomLevel: '{n}%',
      refreshModels: 'Refresh models',
      noFile: 'No file selected',
      noModel: 'No model selected',
      loadingModels: 'Loading models…',
      noModels: 'No models available. Configure a provider in Settings first.',
      modelLoadError: 'Failed to load models',
      modelCatalogUnavailable: 'This dsh build exposes no model catalog API; upgrade dsh and retry',
      translating: 'Translating…',
      progressParsing: 'Parsing PDF…',
      progressSaving: 'Saving archive…',
      progressPage: 'Translating page {n}/{total}',
      statusIncomplete: 'Translation incomplete — can continue from page {n}',
      statusStopped: 'Translation stopped — can continue from page {n}',
      continueTranslate: 'Continue translation',
      stopTranslate: 'Stop translation',
      stopping: 'Stopping…',
      stopNoJob: 'No translation in progress',
      leftTitle: 'Original PDF',
      rightTitle: 'Chinese translation',
      emptyLeft: 'Choose a PDF file',
      emptyRight: 'Translation will appear here',
      pageLabel: 'Page {n}',
      skipped: '(No text on this page)',
      skippedCover: '(Journal cover page — no article text, skipped)',
      skippedBackMatter: '(Back-matter on this page was omitted)',
      emptyTranslation: '(Empty translation — continue to retry)',
      statusReady: 'File and model selected — ready to translate',
      statusNeedBoth: 'Choose a PDF and a model first',
      statusDone: 'Translation finished',
      statusError: 'Translation failed',
      cancelled: 'Cancelled',
      pickPdf: 'Please choose a PDF file',
      dropHint: 'Release to open this PDF',
      dropSub: 'Same as “Choose file”: creates or restores the archive by content',
      dropBusy: 'Translation is running. Stop it or wait until it finishes before dropping a new PDF',
      dropBadType: 'Only PDF files can be dropped (got: {name})',
      dropUnknownType: 'unknown type',
      dropMultiple: 'Only one document is opened at a time; opened the first PDF among the {n} files',
      dropReadFailed: 'Could not read the dropped file: {msg}',
      library: 'Library',
      libraryEmpty: 'No saved documents yet. Import a PDF with “Choose file” to create an archive.',
      libraryRefresh: 'Refresh',
      libraryLoading: 'Loading library…',
      libraryCount: '{n} documents',
      librarySearch: 'Search file name, model or hash',
      libraryNoMatch: 'No matching documents',
      libraryUntitled: 'Untitled document',
      libraryCurrent: 'Current',
      libraryPages: 'Page {n}',
      libraryNotes: '{n} notes',
      libraryUpdated: 'Updated {at}',
      libraryTranslated: 'Translated',
      libraryIncomplete: 'Incomplete',
      libraryIncompleteFrom: 'Incomplete (from page {n})',
      libraryUntranslated: 'Not translated',
      libraryDeleteHint: 'This cannot be undone',
      libraryClose: 'Close',
      delete: 'Delete',
      confirmDeleteShort: 'Delete now',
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
      jumpCite: 'Jump to original and translation',
      citeJumpNoRight: 'No translation on this page to jump to',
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

    /** Local time for the library list: YYYY-MM-DD HH:mm. */
    function formatTime(value) {
      const date = new Date(value);
      if (!value || Number.isNaN(date.getTime())) return '';
      const pad = (n) => String(n).padStart(2, '0');
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} `
        + `${pad(date.getHours())}:${pad(date.getMinutes())}`;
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
/* ===== BA (Blue Archive) style — prefix: lit =====
   Colors and geometry adapted from Tommhy0/ba-frontend-style (MIT, commit 55b91f0).
   No game logos, character art, brand marks, cursors, sounds or click effects.
   Background grid and skewed button faces are drawn with CSS only.
   Single theme: the former host-variable theme has been replaced, not overridden. */
.lit-root{--ba-navy:#2d4c72;--ba-ink:#2d4664;--ba-icon:#466397;--ba-cyan:#72daff;--ba-pale:#eaf4ff;--ba-yellow:#ffd340;--ba-line:#d4e2eb;--ba-muted:#4c5866;
  position:relative;display:flex;flex-direction:column;height:100%;min-height:0;color:var(--ba-ink);color-scheme:light;
  background-color:#e6f3fb;
  background-image:linear-gradient(rgba(120,180,220,.20) 1px, transparent 1px),linear-gradient(90deg, rgba(120,180,220,.20) 1px, transparent 1px),linear-gradient(180deg,#d4ecf9 0%,#e8f4fb 55%,#f2f9fd 100%);
  background-size:36px 36px,36px 36px,auto;
  font-family:"Noto Sans SC","Noto Sans CJK SC","Microsoft YaHei","PingFang SC",system-ui,sans-serif}
.lit-drop{position:absolute;inset:0;z-index:80;pointer-events:none;display:flex;align-items:center;justify-content:center;background:rgba(114,218,255,.22);border:2px dashed #3fbdf0;border-radius:12px;margin:6px}
.lit-drop[data-blocked=true]{background:rgba(180,120,20,.10);border-color:#c9962e}
.lit-drop-inner{background:#fff;border:1px solid #3fbdf0;border-radius:12px;padding:16px 24px;text-align:center;box-shadow:0 10px 30px #172b4038;max-width:80%;color:var(--ba-ink)}
.lit-drop[data-blocked=true] .lit-drop-inner{border-color:#c9962e}
.lit-drop-title{font-size:14px;font-weight:600;color:var(--ba-navy);margin-bottom:4px}
.lit-drop-sub{font-size:12px;color:var(--ba-muted)}
.lit-toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:14px 16px;border-bottom:1px solid #d7e8f3;background:rgba(255,255,255,.94);box-shadow:0 3px 8px #2d4c7214;position:relative;z-index:2}
.lit-group{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.lit-btn,.lit-select,.lit-toggle,.lit-input,.lit-textarea{font:inherit;font-size:13px;padding:6px 12px}
.lit-select,.lit-input,.lit-textarea{border-radius:4px;border:1px solid #a6bfd1;background:#f3f8fc;color:var(--ba-ink)}
.lit-select:focus,.lit-input:focus,.lit-textarea:focus{outline:none;border-color:var(--ba-icon);box-shadow:0 0 0 3px #72daff55}
.lit-select option{background:#fff;color:#2d4664}
.lit-btn,.lit-toggle{cursor:pointer;position:relative;isolation:isolate;z-index:0;border-radius:4px;border:1px solid transparent;background:transparent;color:var(--ba-navy);font-weight:600;padding-left:16px;padding-right:16px}
.lit-btn::before,.lit-toggle::before{content:"";position:absolute;inset:0;z-index:-1;transform:skewX(-10deg);border-radius:4px;background:var(--ba-pale);border:1px solid #cfe3f2;box-shadow:0 3px 5px #2d4c7226;transition:filter 120ms ease}
.lit-btn::after{content:"";position:absolute;inset:2px;z-index:-1;pointer-events:none;transform:skewX(-10deg);background:linear-gradient(120deg,transparent 56%,#ffffff70 56%,#ffffff70 75%,transparent 75%);border-radius:3px}
.lit-toggle::before{background:#fff;border-color:#b9d4e6}
.lit-btn:hover:not(:disabled)::before{filter:brightness(1.04);background:#dff0ff}
.lit-toggle:hover:not(:disabled)::before{filter:brightness(1.04);background:#f2fbff}
.lit-btn:disabled,.lit-toggle:disabled{opacity:1;color:#617386;cursor:not-allowed}
.lit-btn:disabled::before,.lit-toggle:disabled::before{background:#dce3e9;border-color:#d0d8df;box-shadow:none}
.lit-btn:disabled::after{display:none}
.lit-select:disabled,.lit-input:disabled,.lit-textarea:disabled{background:#e6ecf1;color:#617386;opacity:1;cursor:not-allowed}
.lit-btn-primary{color:var(--ba-navy);font-weight:700}
.lit-btn-primary::before{background:var(--ba-cyan);border-color:#5ccdf6}
.lit-btn-primary:hover:not(:disabled)::before{background:#86e0ff}
.lit-btn-danger{color:#fff}
.lit-btn-danger::before{background:#d9575a;border-color:#c9484b}
.lit-btn-danger:hover:not(:disabled)::before{background:#e26568}
.lit-select{min-width:180px;max-width:320px}
.lit-effort-select{min-width:88px;max-width:140px}
.lit-model-label[data-disabled=true]{opacity:.45}
.lit-chat-hint{font-size:12px;color:#9a6a00}
.lit-file-name,.lit-status,.lit-hint{font-size:12px;color:var(--ba-muted)}
.lit-status[data-tone=error]{color:#b23b3b}
.lit-status[data-tone=success]{color:#2e7d4f}
.lit-status[data-tone=warn]{color:#9a6a00}
.lit-toggle[aria-pressed=true]{color:var(--ba-navy)}
.lit-toggle[aria-pressed=true]::before{background:var(--ba-cyan);border-color:#5ccdf6;box-shadow:inset 0 -3px 0 #ffd340,0 3px 5px #2d4c7226}
.lit-main{display:flex;flex:1;min-height:0}
.lit-panes{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:12px;box-sizing:border-box;flex:1;min-width:0;min-height:0}
.lit-pane{display:flex;flex-direction:column;min-width:0;min-height:0;background:rgba(255,255,255,.96);border:1px solid #dce9f2;border-radius:8px;box-shadow:0 3px 9px #2d4c7218;overflow:hidden}
.lit-pane-head{position:relative;padding:8px 12px 10px;font-size:12px;font-weight:700;color:var(--ba-navy);border-bottom:1px solid #e3eef6;background:#fff;display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap}
.lit-pane-head::after{content:"";position:absolute;left:12px;bottom:4px;width:42px;height:3px;background:#ffee00;opacity:.937}
.lit-zoom-bar{display:flex;align-items:center;gap:4px;margin-left:auto}
.lit-zoom-bar .lit-btn{padding:2px 8px;min-width:28px;font-size:12px}
.lit-zoom-level{font-size:12px;color:var(--ba-muted);min-width:3.2em;text-align:center}
.lit-pane-body{flex:1;min-height:0;overflow:auto;background:#fff}
.lit-empty{display:flex;align-items:center;justify-content:center;height:100%;padding:24px;text-align:center;color:var(--ba-muted);font-size:13px}
.lit-pages{padding:12px 16px 32px;display:flex;flex-direction:column;gap:16px}
.lit-page{border:1px solid #d4e2eb;border-radius:8px;background:#fff;overflow:hidden}
.lit-page-h{padding:6px 10px;font-size:11px;color:var(--ba-muted);background:#f3f8fc;border-bottom:1px solid #e3eef6}
.lit-page-b{padding:12px 14px;word-break:break-word;font-size:14px;line-height:1.7}
.lit-md>:first-child{margin-top:0}
.lit-md>:last-child{margin-bottom:0}
.lit-md h1,.lit-md h2,.lit-md h3,.lit-md h4{margin:0.85em 0 0.4em;line-height:1.35;font-weight:700;color:var(--ba-navy)}
.lit-md h1{font-size:1.35em}
.lit-md h2{font-size:1.2em}
.lit-md h3{font-size:1.08em}
.lit-md h4{font-size:1em}
.lit-md p{margin:0 0 0.75em}
.lit-md ul,.lit-md ol{margin:0 0 0.75em;padding-left:1.4em}
.lit-md li{margin:0.2em 0}
.lit-md blockquote{margin:0 0 0.75em;padding:0.25em 0 0.25em 0.85em;border-left:3px solid #8fd4f2;color:var(--ba-muted)}
.lit-md hr{border:none;border-top:1px solid #d4e2eb;margin:1em 0}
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
.lit-md code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:0.92em;padding:0.1em 0.35em;border-radius:4px;background:#eef4f8}
.lit-md pre{margin:0 0 0.75em;padding:10px 12px;overflow:auto;border-radius:8px;background:#f3f8fc;border:1px solid #e3eef6}
.lit-md pre code{padding:0;background:transparent}
.lit-md table{border-collapse:collapse;width:100%;margin:0 0 0.75em;font-size:13px}
.lit-md th,.lit-md td{border:1px solid #d4e2eb;padding:6px 8px;vertical-align:top}
.lit-md th{background:#eaf4ff;color:var(--ba-navy);font-weight:600}
.lit-md a{color:#168dc3}
.lit-md-fallback{white-space:pre-wrap}
.lit-hidden-input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
.lit-side{width:340px;min-width:280px;max-width:420px;border:1px solid #d7e8f3;margin:12px 12px 12px 0;border-radius:8px;box-shadow:0 3px 9px #2d4c7218;overflow:hidden;display:flex;flex-direction:column;min-height:0;background:rgba(255,255,255,.96)}
.lit-side[data-collapsed=true]{display:none}
.lit-side-section{display:flex;flex-direction:column;min-height:0;flex:1;border-bottom:1px solid #e3eef6}
.lit-side-section:last-child{border-bottom:none}
.lit-side-h{position:relative;padding:8px 12px 10px;font-size:12px;font-weight:700;color:var(--ba-navy);background:#fff;border-bottom:1px solid #e3eef6;display:flex;justify-content:space-between;align-items:center;gap:8px}
.lit-side-h::after{content:"";position:absolute;left:12px;bottom:3px;width:36px;height:3px;background:#ffee00;opacity:.937}
.lit-side-b{flex:1;min-height:0;overflow:auto;padding:8px 12px}
.lit-note{border:1px solid #d4e2eb;border-left:4px solid var(--ba-cyan);border-radius:6px;padding:8px;margin-bottom:8px;background:#fff;box-shadow:0 2px 4px #2d4c7214}
.lit-note[data-active=true]{border-color:#5ccdf6;box-shadow:inset 0 -2px 0 #ffd340,0 2px 4px #2d4c7214}
.lit-note-meta{font-size:11px;color:var(--ba-muted);margin-bottom:4px;display:flex;gap:6px;flex-wrap:wrap}
.lit-note-excerpt{font-size:12px;white-space:pre-wrap;word-break:break-word;color:var(--ba-muted);margin-bottom:4px}
.lit-note-comment{font-size:13px;white-space:pre-wrap;word-break:break-word}
.lit-note-actions{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}
.lit-note-actions .lit-btn{padding:3px 8px;font-size:12px}
.lit-textarea{width:100%;min-height:64px;resize:vertical;box-sizing:border-box}
.lit-input{width:100%;box-sizing:border-box}
.lit-chat-log{display:flex;flex-direction:column;gap:8px}
.lit-bubble{padding:8px 10px;border-radius:8px;font-size:13px;line-height:1.55;white-space:pre-wrap;word-break:break-word;color:var(--ba-ink)}
.lit-bubble[data-role=user]{background:#eaf4ff}
.lit-bubble[data-role=assistant]{background:#f4f8fb;border:1px solid #dce9f2}
.lit-chat-compose{display:flex;flex-direction:column;gap:6px;padding:8px 12px;border-top:1px solid #e3eef6}
.lit-pdf-stack{padding:12px;display:flex;flex-direction:column;gap:12px;align-items:center;min-width:min-content}
.lit-pdf-page{position:relative;box-shadow:0 1px 4px rgba(0,0,0,.12);background:#fff}
.lit-pdf-page[data-render-state=placeholder]{background:#eef3f6}
.lit-pdf-page[data-render-state=rendering]{background:#eef3f6}
.lit-pdf-page canvas{display:block;width:100%;height:auto}
.lit-text-layer{position:absolute;inset:0;overflow:clip;line-height:1;opacity:1;pointer-events:auto}
.lit-text-layer span,.lit-text-layer br{position:absolute;white-space:pre;color:transparent;transform-origin:0% 0%;cursor:text}
.lit-text-layer > span,.lit-text-layer .markedContent span:not(.markedContent){z-index:1}
.lit-text-layer .lit-end-of-content{display:block;position:absolute;inset:100% 0 0;z-index:0;cursor:default;user-select:none}
.lit-text-layer.selecting .lit-end-of-content{top:0}
.lit-text-layer ::selection{background:rgba(0,100,255,.28)}
.lit-hl{position:absolute;background:rgba(255,214,10,.42);pointer-events:none;mix-blend-mode:multiply}
.lit-hl[data-flash=true]{outline:2px solid #2f9fd6}
.lit-temp-flash{position:absolute;background:rgba(64,158,255,.28);pointer-events:none;outline:2px solid #2f9fd6;z-index:5;border-radius:2px}
.lit-cite-link{display:inline;padding:0 2px;margin:0 1px;border:none;border-radius:3px;background:rgba(114,218,255,.28);color:#168dc3;font:inherit;line-height:inherit;cursor:pointer;text-decoration:underline;text-underline-offset:2px}
.lit-cite-link:hover{filter:brightness(0.95)}
.lit-page[data-cite-flash=true],.lit-pdf-page[data-cite-flash=true]{outline:2px solid #2f9fd6;outline-offset:2px}
.lit-md-cite-mark{background:rgba(114,218,255,.35);border-radius:2px;outline:1px solid #2f9fd6}
.lit-mark-bar{display:flex;flex-direction:column;gap:6px;padding:8px;border:1px dashed #b9d4e6;border-radius:8px;margin-bottom:8px;background:#f3f8fc}
.lit-modal{position:fixed;inset:0;background:rgba(0,0,0,.498);display:flex;align-items:center;justify-content:center;z-index:60;padding:24px;color:var(--ba-ink);color-scheme:light;
  font-family:"Noto Sans SC","Noto Sans CJK SC","Microsoft YaHei","PingFang SC",system-ui,sans-serif}
.lit-modal-card{width:min(760px,100%);max-height:82vh;display:flex;flex-direction:column;background:#f4f7f8;border:1px solid #ffffffad;border-radius:12px;overflow:hidden;box-shadow:0 18px 50px #172b4059}
.lit-modal-head{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:12px 16px;border-bottom:2px solid #d7dfe2;background:#eef3f4}
.lit-modal-head-title{position:relative;display:flex;align-items:baseline;gap:8px;font-size:14px;font-weight:800;color:var(--ba-navy);min-width:0}
.lit-modal-body{padding:12px 16px;overflow:auto;display:flex;flex-direction:column;gap:10px}
.lit-modal-search .lit-input{width:100%}
.lit-modal-empty{padding:24px;text-align:center;color:var(--ba-muted);font-size:13px}
.lit-archive-row{display:flex;gap:12px;justify-content:space-between;align-items:flex-start;border:1px solid #d4e2eb;border-left:5px solid var(--ba-cyan);border-radius:8px;padding:10px 12px;background:#fff;box-shadow:0 2px 4px #2d4c7214}
.lit-archive-row[data-current=true]{border-color:#5ccdf6;background:#f2fbff}
.lit-archive-main{min-width:0;flex:1;display:flex;flex-direction:column;gap:3px;cursor:pointer}
.lit-archive-main:focus-visible{outline:2px solid #2f9fd6;outline-offset:2px;border-radius:6px}
.lit-archive-title{font-size:13px;font-weight:600;color:var(--ba-navy);display:flex;align-items:center;gap:6px;flex-wrap:wrap;word-break:break-word}
.lit-archive-meta{font-size:12px;color:var(--ba-muted);word-break:break-word}
.lit-archive-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
.lit-archive-actions{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;align-items:center;flex-shrink:0;max-width:56%}
.lit-archive-confirm{display:flex;align-items:center;gap:6px;justify-content:flex-end;flex-wrap:wrap}
.lit-badge{font-size:11px;padding:1px 6px;border-radius:999px;background:#eaf4ff;color:var(--ba-navy);font-weight:500;flex-shrink:0}
.lit-badge-warn{background:rgba(196,122,44,.16);color:#9a6a00}
.lit-warn{color:#9a6a00;font-size:12px}
.lit-btn-sm{padding:3px 8px;font-size:12px}
@media (max-width:1100px){
  .lit-main{flex-direction:column}
  .lit-side{width:auto;max-width:none;min-width:0;margin:0 12px 12px;max-height:42%}
  .lit-panes{grid-template-columns:1fr;grid-template-rows:1fr 1fr}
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

      // Cache loaded font families once per page instead of scanning document.fonts per run.
      const loadedFonts = new Set();
      try {
        for (const font of document.fonts) {
          if (font.status === 'loaded') loadedFonts.add(font.family);
        }
      } catch { /* ignore */ }

      // Insert all replacement spans first, then measure, then write scaleX —
      // avoids forcing layout on every piece.
      const measureJobs = [];
      for (const job of jobs) {
        const { span, item, group } = job;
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
          const fontLoaded = run.fontName && loadedFonts.has(run.fontName);
          piece.style.fontFamily = fontLoaded ? `"${run.fontName}"` : span.style.fontFamily;
          parent.insertBefore(piece, span);
          measureJobs.push({
            piece,
            visibleLen: run.text.replace(/\s+$/g, '').length,
            targetWidth: run.widthNoTrail > 0 ? run.widthNoTrail : run.width,
          });
        }
        span.remove();
      }
      for (const job of measureJobs) {
        const domWidth = measureSpanTextWidth(job.piece, job.visibleLen);
        if (domWidth > 0 && job.targetWidth > 0) {
          job.piece.style.transform = `scaleX(${(job.targetWidth * scale) / domWidth})`;
        }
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
        const candidates = new Set();
        for (let i = 0; i < selection.rangeCount; i += 1) {
          const range = selection.getRangeAt(i);
          const nodes = [range.commonAncestorContainer, range.startContainer, range.endContainer];
          for (const node of nodes) {
            const el = node && node.nodeType === 3 ? node.parentElement : node;
            const layer = el && el.closest ? el.closest('.lit-text-layer') : null;
            if (layer && textLayerEnds.has(layer)) candidates.add(layer);
          }
        }
        // Always reconsider layers that were selecting, so cross-page shrink still resets.
        for (const layerDiv of textLayerEnds.keys()) {
          if (layerDiv.classList.contains('selecting')) candidates.add(layerDiv);
        }
        for (let i = 0; i < selection.rangeCount; i += 1) {
          const range = selection.getRangeAt(i);
          for (const layerDiv of candidates) {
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


    /** Structured cite: 【第 n 页】 or 【第 n 页｜摘录】; plain 第 n 页 only when no structured cites. */
    const CHAT_CITE_STRUCTURED = /【第\s*(\d+)\s*页(?:\s*[｜|/／]\s*([^】]*))?】/g;
    const CHAT_CITE_PLAIN = /第\s*(\d+)\s*页/g;

    function parseChatCitationSegments(text, pageCount) {
      const source = String(text || '');
      const structured = [];
      CHAT_CITE_STRUCTURED.lastIndex = 0;
      let m;
      while ((m = CHAT_CITE_STRUCTURED.exec(source))) {
        const page = Number(m[1]);
        if (!Number.isFinite(page) || page < 1) continue;
        if (pageCount != null && page > pageCount) continue;
        structured.push({
          start: m.index,
          end: m.index + m[0].length,
          page,
          excerpt: String(m[2] || '').trim(),
          label: m[0],
        });
      }
      const plains = [];
      if (structured.length === 0) {
        CHAT_CITE_PLAIN.lastIndex = 0;
        while ((m = CHAT_CITE_PLAIN.exec(source))) {
          const page = Number(m[1]);
          if (!Number.isFinite(page) || page < 1) continue;
          if (pageCount != null && page > pageCount) continue;
          plains.push({
            start: m.index,
            end: m.index + m[0].length,
            page,
            excerpt: '',
            label: m[0],
          });
        }
      }
      const cites = [...structured, ...plains].sort((a, b) => a.start - b.start);
      const segments = [];
      let cursor = 0;
      for (const cite of cites) {
        if (cite.start > cursor) segments.push({ type: 'text', value: source.slice(cursor, cite.start) });
        segments.push({ type: 'cite', page: cite.page, excerpt: cite.excerpt, label: cite.label });
        cursor = cite.end;
      }
      if (cursor < source.length) segments.push({ type: 'text', value: source.slice(cursor) });
      if (!segments.length) segments.push({ type: 'text', value: source });
      return segments;
    }

    function flashPageShell(pageEl) {
      if (!pageEl) return;
      pageEl.dataset.citeFlash = 'true';
      setTimeout(() => { pageEl.dataset.citeFlash = 'false'; }, 1200);
    }

    /** Briefly mark excerpt in translation DOM; does not create a note. */
    function flashExcerptInDom(root, excerpt) {
      if (!root || !excerpt) return false;
      const needle = String(excerpt).replace(/\s+/g, ' ').trim();
      if (!needle) return false;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let full = '';
      const pieces = [];
      let node;
      while ((node = walker.nextNode())) {
        const value = node.nodeValue || '';
        pieces.push({ node, start: full.length, end: full.length + value.length });
        full += value;
      }
      let idx = full.indexOf(needle);
      if (idx < 0) {
        const normFull = full.replace(/\s+/g, ' ');
        if (normFull.indexOf(needle) < 0) return false;
        flashPageShell(root.closest?.('.lit-page') || root);
        return true;
      }
      const end = idx + needle.length;
      let startPiece = null;
      let endPiece = null;
      for (const p of pieces) {
        if (!startPiece && idx >= p.start && idx < p.end) startPiece = p;
        if (end > p.start && end <= p.end) endPiece = p;
      }
      if (!startPiece || !endPiece) {
        flashPageShell(root.closest?.('.lit-page') || root);
        return true;
      }
      try {
        const range = document.createRange();
        range.setStart(startPiece.node, idx - startPiece.start);
        range.setEnd(endPiece.node, end - endPiece.start);
        const mark = document.createElement('mark');
        mark.className = 'lit-md-cite-mark';
        range.surroundContents(mark);
        setTimeout(() => {
          if (!mark.parentNode) return;
          const parent = mark.parentNode;
          while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
          parent.removeChild(mark);
          parent.normalize?.();
        }, 1200);
        mark.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return true;
      } catch {
        flashPageShell(root.closest?.('.lit-page') || root);
        return true;
      }
    }

    /** Temporary overlay on PDF page for excerpt; never writes a note. */
    function flashExcerptInPdfPage(pageEl, excerpt) {
      if (!pageEl || !excerpt) return false;
      pageEl.querySelectorAll('.lit-temp-flash').forEach((el) => el.remove());
      const needle = String(excerpt).replace(/\s+/g, ' ').trim();
      if (!needle) return false;
      const layer = pageEl.querySelector('.lit-text-layer');
      if (!layer) return false;
      const spans = [...layer.querySelectorAll('span')];
      if (!spans.length) return false;
      const parts = spans.map((span) => ({ span, text: span.textContent || '' }));
      const joined = parts.map((p) => p.text).join('');
      const start = joined.indexOf(needle);
      if (start < 0) {
        const collapsed = joined.replace(/\s+/g, ' ');
        if (collapsed.indexOf(needle) < 0) return false;
        return false;
      }
      const end = start + needle.length;
      let cursor = 0;
      const pageRect = pageEl.getBoundingClientRect();
      const boxes = [];
      for (const part of parts) {
        const next = cursor + part.text.length;
        if (next > start && cursor < end) {
          const rect = part.span.getBoundingClientRect();
          if (pageRect.width > 0 && pageRect.height > 0) {
            boxes.push({
              left: ((rect.left - pageRect.left) / pageRect.width) * 100,
              top: ((rect.top - pageRect.top) / pageRect.height) * 100,
              width: (rect.width / pageRect.width) * 100,
              height: (rect.height / pageRect.height) * 100,
            });
          }
        }
        cursor = next;
      }
      if (!boxes.length) return false;
      for (const box of boxes) {
        const el = document.createElement('div');
        el.className = 'lit-temp-flash';
        el.style.left = `${box.left}%`;
        el.style.top = `${box.top}%`;
        el.style.width = `${box.width}%`;
        el.style.height = `${box.height}%`;
        pageEl.appendChild(el);
        setTimeout(() => { el.remove(); }, 1200);
      }
      return true;
    }


    const DEFAULT_PDF_SCALE = 1.2;
    const MIN_PDF_SCALE = 0.7;
    const MAX_PDF_SCALE = 2.8;
    const PDF_SCALE_STEP = 0.2;

    function clampPdfScale(scale) {
      const n = Number(scale);
      if (!Number.isFinite(n)) return DEFAULT_PDF_SCALE;
      return Math.min(MAX_PDF_SCALE, Math.max(MIN_PDF_SCALE, Math.round(n * 100) / 100));
    }

    const PDF_RENDER_BUFFER = 2;
    const MAX_PDF_OUTPUT_SCALE = 1.5;

    function PdfViewer({ data, notes, onSelection, leftRef, pageElsLeft, jumpRequest, onScroll, scale = DEFAULT_PDF_SCALE, renderErrorLabel, renderingLabel }) {
      const hostRef = useRef(null);
      const [error, setError] = useState(null);
      const [ready, setReady] = useState(false);
      const [docVersion, setDocVersion] = useState(0);
      const docRef = useRef(null);
      const pdfjsRef = useRef(null);
      const renderGenRef = useRef(0);
      const scrollAnchorRef = useRef(null);
      const dataRef = useRef(data);
      const notesRef = useRef(notes);
      const syncVisibleTimerRef = useRef(null);
      const renderingPagesRef = useRef(new Set());
      const pdfScale = clampPdfScale(scale);
      notesRef.current = notes;

      const paintPageHighlights = useCallback((pageEl, pageNum, noteList) => {
        if (!pageEl) return;
        const layer = pageEl.querySelector('.lit-hl-layer');
        if (!layer) return;
        layer.innerHTML = '';
        const pageNotes = (noteList || []).filter(n => n.type === 'highlight' && Number(n.page) === pageNum);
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
      }, []);

      // Load the PDF document once per byte buffer. Zoom reuses this document.
      useEffect(() => {
        let cancelled = false;
        setReady(false);
        setError(null);
        (async () => {
          try {
            const pdfjs = await loadPdfjs();
            if (cancelled) return;
            pdfjsRef.current = pdfjs;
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
            setDocVersion((v) => v + 1);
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
      }, [data]);

      // Build exact-size placeholders for every page, then lazily render the visible window.
      useEffect(() => {
        const doc = docRef.current;
        if (!doc || !docVersion) return undefined;
        let cancelled = false;
        const gen = ++renderGenRef.current;
        const pageMap = pageElsLeft;
        renderingPagesRef.current = new Set();
        setReady(false);

        const scroller = leftRef?.current;
        const hostExisting = hostRef.current;
        // A different file must not inherit the previous document's scroll position:
        // the pages still in the host belong to the old document, so both the anchor
        // and the scroll offset have to be dropped before the new pages are built.
        const docChanged = dataRef.current !== data;
        dataRef.current = data;
        if (docChanged) {
          scrollAnchorRef.current = null;
          if (scroller) scroller.scrollTop = 0;
        } else if (scroller && hostExisting && hostExisting.querySelector('.lit-pdf-page')) {
          const mid = scroller.scrollTop + scroller.clientHeight * 0.3;
          let anchor = null;
          for (const pageEl of hostExisting.querySelectorAll('.lit-pdf-page')) {
            const top = pageEl.offsetTop;
            const bottom = top + pageEl.offsetHeight;
            if (bottom > mid) {
              anchor = {
                page: Number(pageEl.dataset.page),
                ratio: pageEl.offsetHeight > 0 ? (mid - top) / pageEl.offsetHeight : 0,
              };
              break;
            }
          }
          scrollAnchorRef.current = anchor;
        }

        const releasePage = (pageEl) => {
          if (!pageEl || pageEl.dataset.renderState !== 'ready') return;
          const textLayer = pageEl.querySelector('.lit-text-layer');
          if (textLayer) {
            textLayerEnds.delete(textLayer);
            textLayer.remove();
          }
          pageEl.querySelector('canvas')?.remove();
          pageEl.dataset.renderState = 'placeholder';
        };

        const renderPage = async (pageIndex) => {
          if (cancelled || gen !== renderGenRef.current) return;
          const pageEl = pageMap.current.get(pageIndex);
          if (!pageEl) return;
          const state = pageEl.dataset.renderState || 'placeholder';
          if (state === 'ready' || state === 'rendering') return;
          if (renderingPagesRef.current.has(pageIndex)) return;
          renderingPagesRef.current.add(pageIndex);
          pageEl.dataset.renderState = 'rendering';
          try {
            const pdfjs = pdfjsRef.current || await loadPdfjs();
            pdfjsRef.current = pdfjs;
            const page = await doc.getPage(pageIndex);
            if (cancelled || gen !== renderGenRef.current) return;
            const viewport = page.getViewport({ scale: pdfScale });
            pageEl.style.width = `${viewport.width}px`;
            pageEl.style.height = `${viewport.height}px`;

            const canvas = document.createElement('canvas');
            const ctx2d = canvas.getContext('2d');
            const outputScale = Math.min(window.devicePixelRatio || 1, MAX_PDF_OUTPUT_SCALE);
            canvas.width = Math.floor(viewport.width * outputScale);
            canvas.height = Math.floor(viewport.height * outputScale);
            canvas.style.width = `${viewport.width}px`;
            canvas.style.height = `${viewport.height}px`;
            const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : null;
            await page.render({ canvasContext: ctx2d, viewport, transform }).promise;
            if (cancelled || gen !== renderGenRef.current) return;

            const textLayerDiv = document.createElement('div');
            textLayerDiv.className = 'lit-text-layer';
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
            if (cancelled || gen !== renderGenRef.current) return;
            const endOfContent = document.createElement('div');
            endOfContent.className = 'lit-end-of-content';
            textLayerDiv.appendChild(endOfContent);
            bindTextLayerSelection(textLayerDiv, endOfContent);

            // Replace previous content but keep highlight layer.
            pageEl.querySelector('canvas')?.remove();
            const oldText = pageEl.querySelector('.lit-text-layer');
            if (oldText) {
              textLayerEnds.delete(oldText);
              oldText.remove();
            }
            let hlLayer = pageEl.querySelector('.lit-hl-layer');
            if (!hlLayer) {
              hlLayer = document.createElement('div');
              hlLayer.className = 'lit-hl-layer';
              hlLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
              hlLayer.dataset.hlPage = String(pageIndex);
              pageEl.appendChild(hlLayer);
            }
            pageEl.insertBefore(canvas, hlLayer);
            pageEl.appendChild(textLayerDiv);

            // Align only when span/item counts match; skip getOperatorList otherwise.
            try {
              const spans = [...textLayerDiv.querySelectorAll('span')].filter((span) => (
                !span.classList.contains('markedContent')
                && !span.classList.contains('lit-end-of-content')
                && span.firstChild
                && span.firstChild.nodeType === 3
              ));
              const items = textContent.items.filter((item) => item.str !== undefined && item.str !== '');
              if (spans.length === items.length && spans.length > 0) {
                const opList = await page.getOperatorList();
                const runs = collectPositionedTextRuns(pdfjs, opList);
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

            pageEl.dataset.renderState = 'ready';
            paintPageHighlights(pageEl, pageIndex, notesRef.current);
            // If the user scrolled away while this page was rendering, free it again.
            const { from, to } = visiblePageRange();
            if (pageIndex < from || pageIndex > to) releasePage(pageEl);
          } catch (err) {
            if (pageEl) pageEl.dataset.renderState = 'placeholder';
            if (!cancelled && gen === renderGenRef.current) {
              console.warn('pdf page render failed', pageIndex, err);
            }
          } finally {
            renderingPagesRef.current.delete(pageIndex);
          }
        };

        const visiblePageRange = () => {
          const scrollerNow = leftRef?.current;
          const total = doc.numPages;
          if (!scrollerNow || total < 1) return { from: 1, to: Math.min(total, 1 + PDF_RENDER_BUFFER) };
          const viewTop = scrollerNow.scrollTop;
          const viewBottom = viewTop + scrollerNow.clientHeight;
          let from = total;
          let to = 1;
          for (let i = 1; i <= total; i += 1) {
            const el = pageMap.current.get(i);
            if (!el) continue;
            const top = el.offsetTop;
            const bottom = top + el.offsetHeight;
            if (bottom >= viewTop - 8 && top <= viewBottom + 8) {
              if (i < from) from = i;
              if (i > to) to = i;
            }
          }
          if (from > to) {
            // Fallback before layout settles: first pages.
            from = 1;
            to = Math.min(total, 1 + PDF_RENDER_BUFFER);
          }
          from = Math.max(1, from - PDF_RENDER_BUFFER);
          to = Math.min(total, to + PDF_RENDER_BUFFER);
          return { from, to };
        };

        const syncVisiblePages = async () => {
          if (cancelled || gen !== renderGenRef.current) return;
          const { from, to } = visiblePageRange();
          const keep = new Set();
          for (let i = from; i <= to; i += 1) keep.add(i);
          for (let i = 1; i <= doc.numPages; i += 1) {
            const el = pageMap.current.get(i);
            if (!el) continue;
            if (keep.has(i)) {
              if (el.dataset.renderState === 'placeholder') void renderPage(i);
            } else if (el.dataset.renderState === 'ready') {
              releasePage(el);
            }
          }
        };

        const scheduleSyncVisible = () => {
          if (syncVisibleTimerRef.current) window.clearTimeout(syncVisibleTimerRef.current);
          syncVisibleTimerRef.current = window.setTimeout(() => {
            void syncVisiblePages();
          }, 50);
        };

        (async () => {
          try {
            const pdfjs = pdfjsRef.current || await loadPdfjs();
            pdfjsRef.current = pdfjs;
            if (cancelled || gen !== renderGenRef.current) return;
            const host = hostRef.current;
            if (!host) return;
            host.innerHTML = '';
            pageMap.current.clear();

            // Exact placeholders first so jump / sync-scroll / zoom anchors stay correct.
            for (let i = 1; i <= doc.numPages; i += 1) {
              if (cancelled || gen !== renderGenRef.current) return;
              const page = await doc.getPage(i);
              const viewport = page.getViewport({ scale: pdfScale });
              const pageEl = document.createElement('div');
              pageEl.className = 'lit-pdf-page';
              pageEl.dataset.page = String(i);
              pageEl.dataset.renderState = 'placeholder';
              pageEl.style.width = `${viewport.width}px`;
              pageEl.style.height = `${viewport.height}px`;
              const hlLayer = document.createElement('div');
              hlLayer.className = 'lit-hl-layer';
              hlLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
              hlLayer.dataset.hlPage = String(i);
              pageEl.appendChild(hlLayer);
              host.appendChild(pageEl);
              pageMap.current.set(i, pageEl);
              paintPageHighlights(pageEl, i, notesRef.current);
              if (i % 8 === 0) {
                await new Promise((resolve) => requestAnimationFrame(resolve));
              }
            }

            if (cancelled || gen !== renderGenRef.current) return;
            setReady(true);

            const anchor = scrollAnchorRef.current;
            if (anchor && leftRef?.current) {
              const pageEl = pageMap.current.get(anchor.page);
              if (pageEl) {
                const ratio = Math.min(1, Math.max(0, Number(anchor.ratio) || 0));
                leftRef.current.scrollTop = Math.max(
                  0,
                  pageEl.offsetTop + pageEl.offsetHeight * ratio - leftRef.current.clientHeight * 0.3,
                );
              }
            }

            await syncVisiblePages();
          } catch (err) {
            if (!cancelled && gen === renderGenRef.current) {
              setError(err instanceof Error ? err.message : String(err));
            }
          }
        })();

        // Expose sync helper on the host for scroll wrapping.
        const hostEl = hostRef.current;
        if (hostEl) hostEl.__litSyncVisible = scheduleSyncVisible;

        return () => {
          cancelled = true;
          if (syncVisibleTimerRef.current) {
            window.clearTimeout(syncVisibleTimerRef.current);
            syncVisibleTimerRef.current = null;
          }
          if (hostEl && hostEl.__litSyncVisible === scheduleSyncVisible) {
            delete hostEl.__litSyncVisible;
          }
        };
      }, [docVersion, pdfScale, pageElsLeft, leftRef, paintPageHighlights]);

      useEffect(() => {
        if (!ready || !hostRef.current) return undefined;
        // Highlights are percentage-based and live on the hl layer that survives
        // placeholder / release cycles, so paint every page — not only ready ones.
        for (const pageEl of hostRef.current.querySelectorAll('.lit-pdf-page')) {
          paintPageHighlights(pageEl, Number(pageEl.dataset.page), notes);
        }
        return undefined;
      }, [notes, ready, paintPageHighlights]);

      useEffect(() => {
        if (!jumpRequest || !ready) return;
        const pageEl = pageElsLeft.current.get(jumpRequest.page);
        if (!pageEl) return;
        pageEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        // Ask lazy renderer to materialize this page (and neighbors) before flashing.
        const host = hostRef.current;
        if (host && typeof host.__litSyncVisible === 'function') host.__litSyncVisible();
        const tryFlash = () => {
          const el = pageElsLeft.current.get(jumpRequest.page);
          if (!el) return;
          if (el.dataset.renderState !== 'ready') {
            window.setTimeout(tryFlash, 80);
            return;
          }
          if (jumpRequest.id) {
            const marks = el.querySelectorAll(`.lit-hl[data-note-id="${jumpRequest.id}"]`);
            marks.forEach((mark) => {
              mark.dataset.flash = 'true';
              setTimeout(() => { mark.dataset.flash = 'false'; }, 1200);
            });
          }
          if (jumpRequest.excerpt) {
            const ok = flashExcerptInPdfPage(el, jumpRequest.excerpt);
            if (!ok) flashPageShell(el);
          } else if (!jumpRequest.id) {
            flashPageShell(el);
          }
        };
        window.setTimeout(tryFlash, 60);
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

      const handleScroll = useCallback((event) => {
        const host = hostRef.current;
        if (host && typeof host.__litSyncVisible === 'function') host.__litSyncVisible();
        if (typeof onScroll === 'function') onScroll(event);
      }, [onScroll]);

      return h('div', { className: 'lit-pane-body', ref: leftRef, onScroll: handleScroll },
        error
          ? h('div', { className: 'lit-empty' }, `${renderErrorLabel || 'PDF render failed'}: ${error}`)
          : [
              !ready && h('div', { key: 'rendering', className: 'lit-empty' }, renderingLabel || '…'),
              h('div', { key: 'stack', className: 'lit-pdf-stack', ref: hostRef }),
            ],
      );
    }



    function pageLooksComplete(row) {
      if (!row) return false;
      if (row.skipped === true) return true;
      if (row.emptyReason === 'back_matter' || row.emptyReason === 'no_source' || row.emptyReason === 'cover') return true;
      return typeof row.translation === 'string' && row.translation.trim().length > 0;
    }

    function pageTranslationPlaceholder(page, t) {
      if (!page) return '';
      if (page.emptyReason === 'cover') return t('skippedCover');
      if (page.skipped || page.emptyReason === 'no_source') return t('skipped');
      if (page.emptyReason === 'back_matter') return t('skippedBackMatter');
      if (!(page.translation || '').trim()) return t('emptyTranslation');
      return null;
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

    /**
     * First page that still needs translation. Pages are the authoritative signal:
     * archives written before meta.translationIncompleteFrom existed, or whose empty
     * pages were stored as complete, still contain gaps that must be surfaced.
     */
    function resolveIncompleteFrom(metaPageCount, pages, metaIncompleteFrom) {
      const count = Number(metaPageCount) > 0
        ? Number(metaPageCount)
        : (Array.isArray(pages) ? pages.length : 0);
      const fromPages = findIncompleteFrom(pages, count);
      if (fromPages != null) return fromPages;
      const fromMeta = Number(metaIncompleteFrom);
      if (Number.isFinite(fromMeta) && fromMeta > 0) return fromMeta;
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

    /**
     * Read the model catalog through whichever API the running dsh exposes.
     *
     * `remote.models` only exists where the settings-controller client namespace is
     * composed; older builds keep the catalog on `remote.session.modelCatalog()`.
     * Neither namespace may be reached through a hard `inject` entry — dsh waits for
     * every declared service forever, so the panel would never activate on builds
     * without `remote.models` (boot reports "pending (waiting for service: remote.models)").
     *
     * @param remote - the injected `remote` service.
     * @param modelsApi - resolver for the optional `remote.models` namespace, may return undefined.
     * @param unavailableMessage - message used when the build exposes neither API.
     * @returns the catalog response, shaped `{ ok, value, error }`.
     */
    async function requestModelCatalog(remote, modelsApi, unavailableMessage) {
      let models;
      try {
        models = typeof modelsApi === 'function' ? modelsApi() : undefined;
      } catch { /* optional namespace absent in this build */ }
      if (!models) {
        try { models = remote && remote.models; } catch { models = undefined; }
      }
      if (models && typeof models.catalog === 'function') return models.catalog();
      let legacy;
      try { legacy = remote && remote.session; } catch { legacy = undefined; }
      if (legacy && typeof legacy.modelCatalog === 'function') return legacy.modelCatalog();
      throw new Error(unavailableMessage);
    }

    function LiteratureTranslationPage({ remote, modelsApi, t }) {
      useStyles();
      const fileInputRef = useRef(null);
      const [dragActive, setDragActive] = useState(false);
      const rootRef = useRef(null);
      const windowDropRef = useRef(null);
      const leftRef = useRef(null);
      const rightRef = useRef(null);
      const pageElsRight = useRef(new Map());
      const pageElsLeft = useRef(new Map());
      const abortRef = useRef(null);
      const translateStreamActiveRef = useRef(false);
      const chatAbortRef = useRef(null);
      const syncingRef = useRef(false);
      const saveTimerRef = useRef(null);
      const skipNextSaveRef = useRef(false);

      const sessionSnap = workspaceSession.getSnapshot();
      const [fileName, setFileName] = useState(() => sessionSnap?.fileName || '');
      const [pdfBytes, setPdfBytes] = useState(() => sessionSnap?.pdfBytes || null);
      const [pdfBase64, setPdfBase64] = useState(() => sessionSnap?.pdfBase64 || null);
      const [docHash, setDocHash] = useState(() => sessionSnap?.docHash || null);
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
      const [pdfScale, setPdfScale] = useState(() => (
        typeof sessionSnap?.pdfScale === 'number' ? clampPdfScale(sessionSnap.pdfScale) : DEFAULT_PDF_SCALE
      ));
      const [busy, setBusy] = useState(() => Boolean(sessionSnap?.busy));
      // "Stopped by the button": the stop control turns into 继续翻译 until resumed.
      const [stoppedTranslate, setStoppedTranslate] = useState(false);
      const [stopping, setStopping] = useState(false);
      const [chatBusy, setChatBusy] = useState(false);
      const [status, setStatus] = useState(() => (
        sessionSnap?.status && typeof sessionSnap.status === 'object'
          ? sessionSnap.status
          : { tone: 'warn', text: t('statusNeedBoth') }
      ));
      const [progressText, setProgressText] = useState(() => sessionSnap?.progressText || '');
      const [docPageCount, setDocPageCount] = useState(() => sessionSnap?.docPageCount ?? null);
      const [pages, setPages] = useState(() => (sessionSnap?.pages != null ? sessionSnap.pages : null));
      const [notes, setNotes] = useState(() => (Array.isArray(sessionSnap?.notes) ? sessionSnap.notes : []));
      const [chat, setChat] = useState(() => (Array.isArray(sessionSnap?.chat) ? sessionSnap.chat : []));
      const autoRestoreTriedRef = useRef(false);
      const jobPollRef = useRef(null);
      const [sideOpen, setSideOpen] = useState(true);
      const [libraryOpen, setLibraryOpen] = useState(false);
      const [libraryItems, setLibraryItems] = useState([]);
      const [libraryLoading, setLibraryLoading] = useState(false);
      const [libraryError, setLibraryError] = useState(null);
      const [libraryQuery, setLibraryQuery] = useState('');
      // Row-level busy flag: 'open:<hash>' | 'export:<hash>' | 'delete:<hash>'.
      const [libraryBusy, setLibraryBusy] = useState(null);
      const [libraryConfirmDelete, setLibraryConfirmDelete] = useState(null);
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

      // Keep a module-level snapshot so switching panels does not wipe the workspace.
      useEffect(() => {
        workspaceSession.update({
          fileName,
          pdfBytes,
          pdfBase64,
          docHash,
          pages,
          notes,
          chat,
          busy,
          progressText,
          status,
          docPageCount,
          pdfScale,
        }, { emit: false });
      }, [fileName, pdfBytes, pdfBase64, docHash, pages, notes, chat, busy, progressText, status, docPageCount, pdfScale]);

      useEffect(() => workspaceSession.subscribe((snap) => {
        if (!snap) return;
        if (typeof snap.fileName === 'string') setFileName(snap.fileName);
        if (snap.pdfBytes !== undefined) setPdfBytes(snap.pdfBytes || null);
        if (snap.pdfBase64 !== undefined) setPdfBase64(snap.pdfBase64 || null);
        if (snap.docHash !== undefined) setDocHash(snap.docHash || null);
        if (snap.pages !== undefined) setPages(snap.pages);
        if (Array.isArray(snap.notes)) setNotes(snap.notes);
        if (Array.isArray(snap.chat)) setChat(snap.chat);
        if (typeof snap.busy === 'boolean') setBusy(snap.busy);
        if (typeof snap.progressText === 'string') setProgressText(snap.progressText);
        if (snap.status && typeof snap.status === 'object') setStatus(snap.status);
        if (snap.docPageCount !== undefined) setDocPageCount(snap.docPageCount);
        if (typeof snap.pdfScale === 'number') setPdfScale(clampPdfScale(snap.pdfScale));
      }), []);

      // Switching documents (or restoring one) always starts at page 1 in both panes,
      // instead of keeping the scroll offset of the file that was open before.
      useEffect(() => {
        if (leftRef.current) leftRef.current.scrollTop = 0;
        if (rightRef.current) rightRef.current.scrollTop = 0;
        setStoppedTranslate(false);
        setStopping(false);
      }, [docHash]);

      const canTranslate = Boolean(pdfBase64 && selected && !busy);
      const incompleteFrom = useMemo(() => findIncompleteFrom(pages, docPageCount), [pages, docPageCount]);
      const hasIncompleteTranslation = incompleteFrom != null;

      const loadModels = useCallback(async () => {
        setModelsStatus('loading');
        setModelsError(null);
        try {
          const result = await requestModelCatalog(remote, modelsApi, t('modelCatalogUnavailable'));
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
      }, [remote, modelsApi, t]);

      useEffect(() => { void loadModels(); }, [loadModels]);

      useEffect(() => {
        if (busy) return;
        setStatus((prev) => {
          // Keep failure reasons visible; do not overwrite with ready/done text.
          if (prev.tone === 'error') return prev;
          const incomplete = findIncompleteFrom(pages, docPageCount);
          if (stoppedTranslate) {
            return { tone: 'warn', text: t('statusStopped', { n: incomplete != null ? incomplete : 1 }) };
          }
          if (pages && incomplete != null) {
            return { tone: 'warn', text: t('statusIncomplete', { n: incomplete }) };
          }
          if (pages) return { tone: 'success', text: t('statusDone') };
          if (pdfBase64 && selected) return { tone: 'muted', text: t('statusReady') };
          return { tone: 'warn', text: t('statusNeedBoth') };
        });
      }, [pdfBase64, selected, pages, docPageCount, busy, stoppedTranslate, t]);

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
        setPdfScale(DEFAULT_PDF_SCALE);
        setBusy(false);
        setStoppedTranslate(false);
        setStopping(false);
        setProgressText('');
        setStatus({ tone: 'warn', text: t('statusNeedBoth') });
        workspaceSession.update({
          fileName: '',
          pdfBytes: null,
          pdfBase64: null,
          docHash: null,
          pages: null,
          notes: [],
          chat: [],
          busy: false,
          progressText: '',
          status: { tone: 'warn', text: t('statusNeedBoth') },
          docPageCount: null,
          pdfScale: DEFAULT_PDF_SCALE,
        }, { emit: false });
        try { window.localStorage.removeItem(LAST_DOC_HASH_KEY); } catch { /* ignore */ }
      }, [t]);

      const refreshLibrary = useCallback(async () => {
        setLibraryLoading(true);
        setLibraryError(null);
        try {
          const res = await fetch(ARCHIVES_ROUTE, { credentials: 'include' });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || data.ok !== true) throw new Error(data.message || `list ${res.status}`);
          setLibraryItems(Array.isArray(data.items) ? data.items : []);
        } catch (error) {
          setLibraryItems([]);
          setLibraryError(error instanceof Error ? error.message : String(error));
        } finally {
          setLibraryLoading(false);
        }
      }, []);

      useEffect(() => { void refreshLibrary(); }, [refreshLibrary]);

      // Esc closes the library dialog; the panel keeps its state underneath.
      useEffect(() => {
        if (!libraryOpen) return undefined;
        const onKeyDown = (event) => {
          if (event.key !== 'Escape') return;
          setLibraryOpen(false);
          setLibraryConfirmDelete(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
      }, [libraryOpen]);

      // After a full refresh, reopen the last document from the archive; poll job if still running.
      useEffect(() => {
        if (autoRestoreTriedRef.current) return undefined;
        const snap = workspaceSession.getSnapshot();
        if (snap?.pdfBytes && snap?.docHash) {
          autoRestoreTriedRef.current = true;
          return undefined;
        }
        const hash = (snap?.docHash || readLastDocHash() || '').toLowerCase();
        if (!/^[a-f0-9]{64}$/.test(hash)) return undefined;
        let cancelled = false;
        (async () => {
          try {
            const metaRes = await fetch(`${ARCHIVE_ROUTE}?hash=${encodeURIComponent(hash)}`, { credentials: 'include' });
            const metaData = await metaRes.json().catch(() => ({}));
            if (cancelled || !metaRes.ok || metaData.ok !== true) return;
            autoRestoreTriedRef.current = true;
            const pdfRes = await fetch(`${ARCHIVE_PDF_ROUTE}?hash=${encodeURIComponent(hash)}`, { credentials: 'include' });
            if (cancelled || !pdfRes.ok) return;
            const buffer = await pdfRes.arrayBuffer();
            const bytes = new Uint8Array(buffer);
            skipNextSaveRef.current = true;
            setDocHash(hash);
            setFileName(metaData.meta?.fileName || 'document.pdf');
            setPdfBytes(bytes);
            setPdfBase64(bytesToBase64(bytes));
            setPages(Array.isArray(metaData.pages) && metaData.pages.length ? metaData.pages : null);
            setDocPageCount(typeof metaData.meta?.pageCount === 'number' ? metaData.meta.pageCount : (Array.isArray(metaData.pages) ? metaData.pages.length : null));
            setNotes(Array.isArray(metaData.notes) ? metaData.notes : []);
            setChat(Array.isArray(metaData.chat) ? metaData.chat : []);
            setPendingMark(null);
            setCitedIds([]);
            setPdfScale(DEFAULT_PDF_SCALE);

            let jobRunning = false;
            try {
              const jobRes = await fetch(`${TRANSLATE_JOB_ROUTE}?hash=${encodeURIComponent(hash)}`, { credentials: 'include' });
              const jobData = await jobRes.json().catch(() => ({}));
              if (jobRes.ok && jobData.ok && jobData.running) {
                jobRunning = true;
                setBusy(true);
                setProgressText(jobData.message || t('translating'));
                setStatus({ tone: 'muted', text: jobData.message || t('translating') });
              }
            } catch { /* ignore */ }

            if (!jobRunning) {
              const restoredIncompleteFrom = resolveIncompleteFrom(
                metaData.meta?.pageCount,
                metaData.pages,
                metaData.meta?.translationIncompleteFrom,
              );
              if (restoredIncompleteFrom != null) {
                setStatus({ tone: 'warn', text: t('statusIncomplete', { n: restoredIncompleteFrom }) });
              } else if (Array.isArray(metaData.pages) && metaData.pages.some((p) => p && (p.translation || '').trim())) {
                setStatus({ tone: 'success', text: t('restored') });
              } else {
                setStatus({ tone: 'muted', text: t('statusReady') });
              }
            }
            void refreshLibrary();
          } catch { /* ignore auto-restore errors */ }
        })();
        return () => {
          cancelled = true;
          // A dependency change or quick unmount can cancel the load before it finishes.
          // Allow the next mount or rerun to try again.
          autoRestoreTriedRef.current = false;
        };
      }, [t, refreshLibrary]);

      // While a server-side job is running (e.g. after refresh), refresh archive pages.
      useEffect(() => {
        if (!busy || !docHash) return undefined;
        let stopped = false;
        let seenRunning = false;
        let unknownPolls = 0;
        const poll = async () => {
          if (stopped) return;
          try {
            const jobRes = await fetch(`${TRANSLATE_JOB_ROUTE}?hash=${encodeURIComponent(docHash)}`, { credentials: 'include' });
            const jobData = await jobRes.json().catch(() => ({}));
            if (stopped) return;
            if (jobRes.ok && jobData.ok && jobData.running) {
              seenRunning = true;
              unknownPolls = 0;
              if (typeof jobData.message === 'string' && jobData.message) {
                setProgressText(jobData.message);
                setStatus({ tone: 'muted', text: jobData.message });
              }
              if (typeof jobData.pageCount === 'number' && jobData.pageCount > 0) {
                setDocPageCount(jobData.pageCount);
              }
              try {
                const metaRes = await fetch(`${ARCHIVE_ROUTE}?hash=${encodeURIComponent(docHash)}`, { credentials: 'include' });
                const metaData = await metaRes.json().catch(() => ({}));
                if (!stopped && metaRes.ok && metaData.ok && Array.isArray(metaData.pages)) {
                  skipNextSaveRef.current = true;
                  setPages(metaData.pages);
                }
              } catch { /* ignore */ }
            } else if (translateStreamActiveRef.current) {
              // The original translation stream is still being read. Do not let a
              // previous finished job record clear the in-progress state.
            } else if (jobRes.ok && jobData.ok && !jobData.running && (seenRunning || jobData.known)) {
              // Job finished in the background — pull final archive once.
              try {
                const metaRes = await fetch(`${ARCHIVE_ROUTE}?hash=${encodeURIComponent(docHash)}`, { credentials: 'include' });
                const metaData = await metaRes.json().catch(() => ({}));
                if (!stopped && metaRes.ok && metaData.ok) {
                  skipNextSaveRef.current = true;
                  if (Array.isArray(metaData.pages)) setPages(metaData.pages);
                  setDocPageCount(typeof metaData.meta?.pageCount === 'number' ? metaData.meta.pageCount : null);
                  setBusy(false);
                  setProgressText('');
                  if (metaData.meta?.translationIncompleteFrom != null) {
                    setStatus({ tone: 'warn', text: t('statusIncomplete', { n: metaData.meta.translationIncompleteFrom }) });
                  } else {
                    setStatus({ tone: 'success', text: t('statusDone') });
                  }
                  workspaceSession.update({
                    busy: false,
                    progressText: '',
                    pages: metaData.pages,
                    status: metaData.meta?.translationIncompleteFrom != null
                      ? { tone: 'warn', text: t('statusIncomplete', { n: metaData.meta.translationIncompleteFrom }) }
                      : { tone: 'success', text: t('statusDone') },
                  });
                  void refreshLibrary();
                  return;
                }
              } catch { /* ignore */ }
            } else if (jobRes.ok && jobData.ok && !jobData.running && !seenRunning && !jobData.known) {
              // No job record yet: the translation may not have registered, or the server restarted.
              unknownPolls += 1;
              if (unknownPolls >= 8) {
                try {
                  const metaRes = await fetch(`${ARCHIVE_ROUTE}?hash=${encodeURIComponent(docHash)}`, { credentials: 'include' });
                  const metaData = await metaRes.json().catch(() => ({}));
                  if (!stopped && metaRes.ok && metaData.ok) {
                    skipNextSaveRef.current = true;
                    if (Array.isArray(metaData.pages)) setPages(metaData.pages);
                    setBusy(false);
                    setProgressText('');
                    if (metaData.meta?.translationIncompleteFrom != null) {
                      setStatus({ tone: 'warn', text: t('statusIncomplete', { n: metaData.meta.translationIncompleteFrom }) });
                    }
                    workspaceSession.update({ busy: false, progressText: '' });
                    return;
                  }
                } catch { /* ignore */ }
              }
            }
          } catch { /* ignore */ }
          if (!stopped) jobPollRef.current = window.setTimeout(poll, 2000);
        };
        jobPollRef.current = window.setTimeout(poll, 1500);
        return () => {
          stopped = true;
          if (jobPollRef.current) {
            window.clearTimeout(jobPollRef.current);
            jobPollRef.current = null;
          }
        };
      }, [busy, docHash, t, refreshLibrary]);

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
              setPdfScale(DEFAULT_PDF_SCALE);
              const restoredIncompleteFrom = resolveIncompleteFrom(
                data.meta?.pageCount,
                data.pages,
                data.meta?.translationIncompleteFrom,
              );
              if (restoredIncompleteFrom != null) {
                setStatus({ tone: 'warn', text: t('statusIncomplete', { n: restoredIncompleteFrom }) });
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
        setPdfScale(DEFAULT_PDF_SCALE);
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

      // 「选择文件」和把 PDF 拖进面板走同一条路：校验、先保存当前文献、再按内容哈希打开。
      const openPickedFile = useCallback(async (file) => {
        if (!file) return;
        if (file.type && file.type !== 'application/pdf' && !String(file.name || '').toLowerCase().endsWith('.pdf')) {
          setStatus({ tone: 'error', text: t('pickPdf') });
          return;
        }
        await flushSave();
        const buffer = await file.arrayBuffer();
        await openBytes(buffer, file.name, { forceNew: false });
      }, [openBytes, t, flushSave]);

      const onFileChange = useCallback(async (event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        await openPickedFile(file);
      }, [openPickedFile]);

      // 拖拽：借鉴数据分析插件的做法。dragenter/dragleave 会在子元素之间反复触发，
      // 所以 dragleave 只看「离开后落到哪」：还在面板里就保持提示，落到外面才收起。
      const isFileDrag = (ev) => {
        const dt = ev.dataTransfer;
        if (!dt) return false;
        const types = dt.types ? Array.from(dt.types) : [];
        return types.includes('Files');
      };
      const isPdfFile = (file) => {
        if (!file) return false;
        const name = String(file.name || '').toLowerCase();
        return file.type === 'application/pdf' || name.endsWith('.pdf');
      };
      const onDragEnter = (ev) => {
        if (!isFileDrag(ev)) return;
        ev.preventDefault();
        setDragActive(true);
      };
      const onDragOver = (ev) => {
        if (!isFileDrag(ev)) return;
        // 不拦下 dragover，浏览器会把 PDF 当成导航目标直接打开，当前页面和插件状态全丢
        ev.preventDefault();
        try { ev.dataTransfer.dropEffect = busy ? 'none' : 'copy'; } catch { /* ignore */ }
      };
      const onDragLeave = (ev) => {
        if (!isFileDrag(ev)) return;
        ev.preventDefault();
        const next = ev.relatedTarget;
        const root = ev.currentTarget;
        if (next && root && typeof root.contains === 'function' && root.contains(next)) return;
        setDragActive(false);
      };
      const handleDroppedFiles = async (files) => {
        if (!files.length) return;
        if (busy) {
          // 「选择文件」按钮在翻译进行中是禁用的，拖入也一样不换文献
          setStatus({ tone: 'warn', text: t('dropBusy') });
          return;
        }
        const pdfs = files.filter(isPdfFile);
        if (!pdfs.length) {
          const first = files[0];
          const label = first?.name || first?.type || t('dropUnknownType');
          setStatus({ tone: 'error', text: t('dropBadType', { name: label }) });
          return;
        }
        const file = pdfs[0];
        try {
          // 与「选择文件」共用 openPickedFile：先保存当前文献，再按内容哈希建立或恢复档案
          await openPickedFile(file);
        } catch (err) {
          setStatus({ tone: 'error', text: t('dropReadFailed', { msg: err instanceof Error ? err.message : String(err) }) });
          return;
        }
        if (files.length > 1) {
          const note = t('dropMultiple', { n: String(files.length) });
          setStatus(prev => ({ ...prev, text: prev && prev.text ? `${prev.text}；${note}` : note }));
        }
        if (libraryOpen) { setLibraryOpen(false); setLibraryConfirmDelete(null); }
      };

      const onDrop = (ev) => {
        const files = ev.dataTransfer && ev.dataTransfer.files ? Array.from(ev.dataTransfer.files) : [];
        if (!files.length && !isFileDrag(ev)) return;
        ev.preventDefault();
        // 不让 drop 冒泡到 dsh 文档级的附件拖放处理，免得同一份 PDF 又被当成对话附件
        ev.stopPropagation();
        setDragActive(false);
        void handleDroppedFiles(files);
      };
      windowDropRef.current = handleDroppedFiles;

      // 「拖进窗口」：文献翻译面板显示期间，落在面板以外（如侧边栏）的文件拖放也由这里接手，
      // 否则浏览器会直接打开该文件、离开 dsh 页面。面板卸载（切到别的面板）后监听随之移除。
      useEffect(() => {
        const fileDrag = (ev) => {
          const dt = ev.dataTransfer;
          if (!dt) return false;
          const types = dt.types ? Array.from(dt.types) : [];
          return types.includes('Files');
        };
        const insidePanel = (ev) => {
          const root = rootRef.current;
          return Boolean(root && ev.target instanceof Node && root.contains(ev.target));
        };
        const onWinOver = (ev) => {
          if (!fileDrag(ev) || insidePanel(ev)) return;
          ev.preventDefault();
          try { ev.dataTransfer.dropEffect = 'copy'; } catch { /* ignore */ }
          setDragActive(true);
        };
        const onWinLeave = (ev) => {
          if (!fileDrag(ev)) return;
          const leftWindow = ev.relatedTarget == null && (ev.clientX <= 0 || ev.clientY <= 0
            || ev.clientX >= window.innerWidth || ev.clientY >= window.innerHeight);
          if (leftWindow) setDragActive(false);
        };
        const onWinDrop = (ev) => {
          const files = ev.dataTransfer && ev.dataTransfer.files ? Array.from(ev.dataTransfer.files) : [];
          if ((!files.length && !fileDrag(ev)) || insidePanel(ev)) return;
          ev.preventDefault();
          ev.stopPropagation();
          setDragActive(false);
          void windowDropRef.current?.(files);
        };
        window.addEventListener('dragenter', onWinOver);
        window.addEventListener('dragover', onWinOver);
        window.addEventListener('dragleave', onWinLeave);
        window.addEventListener('drop', onWinDrop);
        return () => {
          window.removeEventListener('dragenter', onWinOver);
          window.removeEventListener('dragover', onWinOver);
          window.removeEventListener('dragleave', onWinLeave);
          window.removeEventListener('drop', onWinDrop);
        };
      }, []);

      const openFromLibrary = useCallback(async (item) => {
        if (!item?.hash || libraryBusy) return;
        setLibraryBusy('open:' + item.hash);
        setLibraryError(null);
        try {
          // The current document may hold unsaved notes; persist before switching.
          await flushSave();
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
          setPdfScale(DEFAULT_PDF_SCALE);
          const restoredIncompleteFrom = resolveIncompleteFrom(
            metaData.meta?.pageCount,
            metaData.pages,
            metaData.meta?.translationIncompleteFrom,
          );
          if (restoredIncompleteFrom != null) {
            setStatus({ tone: 'warn', text: t('statusIncomplete', { n: restoredIncompleteFrom }) });
          } else {
            setStatus({ tone: 'success', text: t('restored') });
          }
          setLibraryOpen(false);
          setLibraryConfirmDelete(null);
        } catch (err) {
          setLibraryError(err instanceof Error ? err.message : String(err));
        } finally {
          setLibraryBusy(null);
        }
      }, [t, flushSave, libraryBusy]);

      // Export / delete straight from the library list, without switching documents.
      const exportArchiveItem = useCallback(async (item) => {
        if (!item?.hash || libraryBusy) return;
        setLibraryBusy('export:' + item.hash);
        setLibraryError(null);
        try {
          // The open document may hold unsaved notes; flush it before zipping.
          if (item.hash === docHash) await flushSave();
          const res = await fetch(ARCHIVE_EXPORT_ROUTE, {
            method: 'POST',
            credentials: 'include',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ hash: item.hash }),
          });
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw new Error(data.message || `export ${res.status}`);
          }
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${(item.fileName || 'document').replace(/\.pdf$/i, '')}-${String(item.hash).slice(0, 8)}.zip`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
        } catch (err) {
          setLibraryError(err instanceof Error ? err.message : String(err));
        } finally {
          setLibraryBusy(null);
        }
      }, [docHash, flushSave, libraryBusy]);

      const deleteArchiveItem = useCallback(async (item) => {
        if (!item?.hash || libraryBusy) return;
        setLibraryBusy('delete:' + item.hash);
        setLibraryError(null);
        try {
          const res = await fetch(ARCHIVE_DELETE_ROUTE, {
            method: 'POST',
            credentials: 'include',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ hash: item.hash }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || data.ok !== true) throw new Error(data.message || 'delete failed');
          setLibraryConfirmDelete(null);
          const wasCurrent = item.hash === docHash;
          if (wasCurrent) resetWorkspace();
          await refreshLibrary();
          if (!wasCurrent) setStatus({ tone: 'success', text: t('deleted') });
        } catch (err) {
          setLibraryError(err instanceof Error ? err.message : String(err));
        } finally {
          setLibraryBusy(null);
        }
      }, [docHash, libraryBusy, resetWorkspace, refreshLibrary, t]);

      const onTranslate = useCallback(async () => {
        if (!canTranslate || !selected || !pdfBase64 || !docHash) return;
        abortRef.current?.abort();
        const ac = new AbortController();
        abortRef.current = ac;
        translateStreamActiveRef.current = true;
        setStoppedTranslate(false);
        setBusy(true);
        setProgressText(t('progressParsing'));
        setStatus({ tone: 'muted', text: t('progressParsing') });
        workspaceSession.update({
          busy: true,
          progressText: t('progressParsing'),
          status: { tone: 'muted', text: t('progressParsing') },
          docHash,
          fileName,
          pdfBytes,
          pdfBase64,
        });
        let sawTerminal = false;
        let keepBusy = false;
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
            if (response.status === 409 && data.error === 'already_running') {
              sawTerminal = true;
              keepBusy = true;
              translateStreamActiveRef.current = false;
              setBusy(true);
              setProgressText(data.message || t('translating'));
              setStatus({ tone: 'muted', text: data.message || t('translating') });
              workspaceSession.update({
                busy: true,
                progressText: data.message || t('translating'),
                status: { tone: 'muted', text: data.message || t('translating') },
                docHash,
              });
              return;
            }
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
              workspaceSession.update({
                busy: true,
                progressText: ev.message,
                status: { tone: 'muted', text: ev.message },
                docPageCount: typeof ev.pageCount === 'number' ? ev.pageCount : undefined,
                docHash,
              });
              return;
            }
            if (ev.type === 'page' && ev.page && ev.page.index != null) {
              if (typeof ev.pageCount === 'number' && ev.pageCount > 0) setDocPageCount(ev.pageCount);
              latestPages = upsertPageList(latestPages, ev.page);
              skipNextSaveRef.current = true;
              setPages(latestPages);
              workspaceSession.update({
                busy: true,
                pages: latestPages,
                docPageCount: typeof ev.pageCount === 'number' ? ev.pageCount : undefined,
                docHash,
              });
              return;
            }
            if (ev.type === 'done') {
              sawTerminal = true;
              setStoppedTranslate(false);
              skipNextSaveRef.current = true;
              latestPages = Array.isArray(ev.pages) ? ev.pages : latestPages;
              if (typeof ev.pageCount === 'number' && ev.pageCount > 0) setDocPageCount(ev.pageCount);
              else setDocPageCount(latestPages.length || null);
              setPages(latestPages);
              setProgressText('');
              setStatus({ tone: 'success', text: t('statusDone') });
              workspaceSession.update({
                busy: false,
                progressText: '',
                pages: latestPages,
                status: { tone: 'success', text: t('statusDone') },
                docPageCount: typeof ev.pageCount === 'number' ? ev.pageCount : latestPages.length || null,
                docHash,
              });
              void refreshLibrary();
              return;
            }
            if (ev.type === 'stopped') {
              sawTerminal = true;
              setStoppedTranslate(true);
              setStopping(false);
              if (typeof ev.pageCount === 'number' && ev.pageCount > 0) setDocPageCount(ev.pageCount);
              if (Array.isArray(ev.pages) && ev.pages.length) {
                skipNextSaveRef.current = true;
                latestPages = ev.pages;
                setPages(latestPages);
              }
              setProgressText('');
              // Status text comes from the status effect (stoppedTranslate), so the
              // "已停止翻译，可从第 n 页继续" wording survives later re-renders.
              workspaceSession.update({
                busy: false,
                progressText: '',
                pages: latestPages,
                docHash,
              });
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
              const nextStatus = { tone: ev.type === 'incomplete' ? 'warn' : 'error', text: msg };
              setStatus(nextStatus);
              workspaceSession.update({
                busy: false,
                progressText: '',
                pages: latestPages,
                status: nextStatus,
                docHash,
              });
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
            let nextStatus;
            if (incomplete != null) {
              nextStatus = { tone: 'warn', text: t('statusIncomplete', { n: incomplete }) };
            } else if (latestPages.length) {
              nextStatus = { tone: 'success', text: t('statusDone') };
            } else {
              nextStatus = { tone: 'error', text: t('statusError') };
            }
            setStatus(nextStatus);
            workspaceSession.update({
              busy: false,
              progressText: '',
              pages: latestPages,
              status: nextStatus,
              docHash,
            });
            void refreshLibrary();
          }
        } catch (error) {
          if (error?.name === 'AbortError') {
            // User started a new translation or cancelled. Server may still finish the
            // previous job for this hash; job polling will pick it up if still running.
            setProgressText('');
            setStatus({ tone: 'warn', text: t('cancelled') });
            workspaceSession.update({
              busy: false,
              progressText: '',
              status: { tone: 'warn', text: t('cancelled') },
              docHash,
            });
          } else {
            setProgressText('');
            const msg = error instanceof Error ? error.message : String(error);
            setStatus({ tone: 'error', text: msg });
            workspaceSession.update({
              busy: false,
              progressText: '',
              status: { tone: 'error', text: msg },
              docHash,
            });
          }
        } finally {
          if (!keepBusy) {
            translateStreamActiveRef.current = false;
            setBusy(false);
          }
        }
      }, [canTranslate, selected, pdfBase64, fileName, docHash, t, refreshLibrary, translationEffort, pages]);

      // Stops the running job on the Host: the in-flight page call is aborted, pages
      // already finished stay saved, and the stream answers with a `stopped` event.
      const stopTranslation = useCallback(async () => {
        if (!docHash || stopping || !busy) return;
        setStopping(true);
        setStatus({ tone: 'muted', text: t('stopping') });
        try {
          const res = await fetch(TRANSLATE_CANCEL_ROUTE, {
            method: 'POST',
            credentials: 'include',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ hash: docHash }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || data.ok !== true) throw new Error(data.message || `stop ${res.status}`);
          if (data.cancelled === false) {
            setStopping(false);
            setStatus({ tone: 'warn', text: t('stopNoJob') });
            return;
          }
          // Safety net: never leave the button stuck on "正在停止…" if the
          // stopped event does not reach us (e.g. the stream died first).
          window.setTimeout(() => setStopping(false), 15000);
        } catch (err) {
          setStopping(false);
          setStatus({ tone: 'error', text: err instanceof Error ? err.message : String(err) });
        }
      }, [docHash, busy, stopping, t]);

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

      const jumpToCite = useCallback((page, excerpt) => {
        const pageNum = Number(page);
        if (!Number.isFinite(pageNum) || pageNum < 1) return;
        setJumpRequest({
          id: null,
          page: pageNum,
          excerpt: excerpt ? String(excerpt).trim() : '',
          ts: Date.now(),
        });
        const rightPage = pageElsRight.current.get(pageNum);
        if (rightPage) {
          rightPage.scrollIntoView({ behavior: 'smooth', block: 'center' });
          const body = rightPage.querySelector('.lit-page-b');
          if (excerpt && body) {
            const found = flashExcerptInDom(body, excerpt);
            if (!found) flashPageShell(rightPage);
          } else {
            flashPageShell(rightPage);
          }
        } else if (pages && pages.length) {
          setStatus({ tone: 'warn', text: t('citeJumpNoRight') });
        }
      }, [pages, t]);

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
                (() => {
                  const placeholder = pageTranslationPlaceholder(page, t);
                  if (placeholder) return placeholder;
                  return h(MarkdownBlock, { text: page.translation || '', fallback: '' });
                })(),
              ),
            )),
          )
        : h('div', { className: 'lit-empty' }, busy ? (progressText || t('translating')) : t('emptyRight'));

      const citedNotes = notes.filter(n => citedIds.includes(n.id));

      return h('div', {
        className: 'lit-root',
        'data-panel': PANEL_ID,
        ref: rootRef,
        'data-dragging': dragActive ? '1' : undefined,
        onDragEnter,
        onDragOver,
        onDragLeave,
        onDrop,
      },
        dragActive ? h('div', { className: 'lit-drop', 'data-drop-zone': '1', 'data-blocked': busy ? 'true' : undefined },
          h('div', { className: 'lit-drop-inner' },
            h('div', { className: 'lit-drop-title' }, busy ? t('dropBusy') : t('dropHint')),
            h('div', { className: 'lit-drop-sub' }, t('dropSub')),
          ),
        ) : null,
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
          h('div', { className: 'lit-group' },
            h('button', {
              type: 'button', className: 'lit-toggle',
              'aria-haspopup': 'dialog',
              'aria-expanded': libraryOpen ? 'true' : 'false',
              onClick: () => {
                setLibraryConfirmDelete(null);
                setLibraryOpen(true);
                void refreshLibrary();
              },
            }, t('library')),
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
            // Once the user stops the job, the stop control below takes over 「继续翻译」,
            // so the primary button steps aside instead of showing the same action twice.
            !stoppedTranslate && h('button', {
              type: 'button',
              className: 'lit-btn lit-btn-primary',
              disabled: !canTranslate,
              onClick: () => void onTranslate(),
            }, busy ? (progressText || t('translating')) : (hasIncompleteTranslation ? t('continueTranslate') : t('startTranslate'))),
            h('button', {
              type: 'button',
              className: 'lit-btn',
              disabled: stopping || (!busy && !stoppedTranslate) || (stoppedTranslate && !canTranslate),
              title: stoppedTranslate ? t('statusStopped', { n: (incompleteFrom != null ? incompleteFrom : 1) }) : undefined,
              onClick: () => {
                if (busy) void stopTranslation();
                else if (stoppedTranslate) void onTranslate();
              },
            }, stopping
              ? t('stopping')
              : (busy ? t('stopTranslate') : (stoppedTranslate ? t('continueTranslate') : t('stopTranslate')))),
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
                pdfBytes && h('div', { className: 'lit-zoom-bar', role: 'group', 'aria-label': t('leftTitle') },
                  h('button', {
                    type: 'button',
                    className: 'lit-btn',
                    title: t('zoomOut'),
                    disabled: pdfScale <= MIN_PDF_SCALE,
                    onClick: () => setPdfScale((s) => clampPdfScale(s - PDF_SCALE_STEP)),
                  }, '−'),
                  h('span', { className: 'lit-zoom-level' }, t('zoomLevel', { n: Math.round(pdfScale * 100) })),
                  h('button', {
                    type: 'button',
                    className: 'lit-btn',
                    title: t('zoomIn'),
                    disabled: pdfScale >= MAX_PDF_SCALE,
                    onClick: () => setPdfScale((s) => clampPdfScale(s + PDF_SCALE_STEP)),
                  }, '+'),
                  h('button', {
                    type: 'button',
                    className: 'lit-btn',
                    title: t('zoomReset'),
                    disabled: Math.abs(pdfScale - DEFAULT_PDF_SCALE) < 0.001,
                    onClick: () => setPdfScale(DEFAULT_PDF_SCALE),
                  }, t('zoomReset')),
                ),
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
                  scale: pdfScale,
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
                  chat.map(msg => {
                    // Citations are valid up to the document's page count, not up to the
                    // number of pages translated so far: while translation is incomplete a
                    // reference to a later page must still be clickable.
                    const pageCount = Number(docPageCount) > 0 ? Number(docPageCount) : (pages?.length || null);
                    const isAssistant = msg.role === 'assistant';
                    const segments = isAssistant
                      ? parseChatCitationSegments(msg.content, pageCount)
                      : [{ type: 'text', value: msg.content }];
                    return h('div', {
                      key: msg.id,
                      className: 'lit-bubble',
                      'data-role': msg.role,
                    }, segments.map((seg, i) => {
                      if (seg.type === 'cite') {
                        return h('button', {
                          key: `c-${i}`,
                          type: 'button',
                          className: 'lit-cite-link',
                          title: t('jumpCite'),
                          onClick: () => jumpToCite(seg.page, seg.excerpt),
                        }, seg.label);
                      }
                      return h('span', { key: `t-${i}` }, seg.value);
                    }));
                  }),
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
        // Library dialog: fixed overlay above the panel, closed by Esc / backdrop.
        libraryOpen && h('div', {
          className: 'lit-modal',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': t('library'),
          onClick: () => { setLibraryOpen(false); setLibraryConfirmDelete(null); },
        },
          h('div', { className: 'lit-modal-card', onClick: (event) => event.stopPropagation() },
            h('div', { className: 'lit-modal-head' },
              h('div', { className: 'lit-modal-head-title' },
                h('span', null, t('library')),
                h('span', { className: 'lit-hint' }, t('libraryCount', { n: libraryItems.length })),
              ),
              h('div', { className: 'lit-group' },
                h('button', {
                  type: 'button', className: 'lit-btn lit-btn-sm', disabled: libraryLoading,
                  onClick: () => void refreshLibrary(),
                }, libraryLoading ? t('libraryLoading') : t('libraryRefresh')),
                h('button', {
                  type: 'button', className: 'lit-btn lit-btn-sm',
                  onClick: () => { setLibraryOpen(false); setLibraryConfirmDelete(null); },
                }, t('libraryClose')),
              ),
            ),
            h('div', { className: 'lit-modal-body' },
              libraryItems.length > 1 && h('div', { className: 'lit-modal-search' },
                h('input', {
                  className: 'lit-input',
                  type: 'search',
                  placeholder: t('librarySearch'),
                  value: libraryQuery,
                  onChange: (event) => setLibraryQuery(event.target.value),
                }),
              ),
              libraryError && h('div', { className: 'lit-warn' }, libraryError),
              (() => {
                const query = libraryQuery.trim().toLowerCase();
                const visible = query
                  ? libraryItems.filter((item) => [item.fileName, item.provider, item.model, item.hash]
                    .filter(Boolean).join(' ').toLowerCase().includes(query))
                  : libraryItems;
                if (!visible.length) {
                  return h('div', { className: 'lit-modal-empty' },
                    libraryLoading ? t('libraryLoading') : (query ? t('libraryNoMatch') : t('libraryEmpty')));
                }
                return visible.map((item) => {
                  const isCurrent = item.hash === docHash;
                  const rowBusy = Boolean(libraryBusy);
                  const translating = item.hasTranslation && item.translationIncompleteFrom == null;
                  return h('div', {
                    key: item.hash,
                    className: 'lit-archive-row',
                    'data-current': isCurrent ? 'true' : 'false',
                  },
                    h('div', {
                      className: 'lit-archive-main',
                      role: 'button',
                      tabIndex: 0,
                      title: t('openArchive'),
                      onClick: () => void openFromLibrary(item),
                      onKeyDown: (event) => {
                        if (event.key !== 'Enter' && event.key !== ' ') return;
                        event.preventDefault();
                        void openFromLibrary(item);
                      },
                    },
                      h('div', { className: 'lit-archive-title' },
                        h('span', { className: 'lit-archive-name' }, item.fileName || t('libraryUntitled')),
                        isCurrent && h('span', { className: 'lit-badge' }, t('libraryCurrent')),
                        !item.hasTranslation && h('span', { className: 'lit-badge' }, t('libraryUntranslated')),
                        item.hasTranslation && item.translationIncompleteFrom != null
                          && h('span', { className: 'lit-badge lit-badge-warn' }, t('libraryIncompleteFrom', { n: item.translationIncompleteFrom })),
                        translating && h('span', { className: 'lit-badge' }, t('libraryTranslated')),
                      ),
                      h('div', { className: 'lit-archive-meta' }, [
                        item.pageCount ? t('libraryPages', { n: item.pageCount }) : '',
                        item.noteCount ? t('libraryNotes', { n: item.noteCount }) : '',
                        item.model || '',
                        item.updatedAt ? t('libraryUpdated', { at: formatTime(item.updatedAt) }) : '',
                      ].filter(Boolean).join(' · ')),
                    ),
                    h('div', { className: 'lit-archive-actions' },
                      libraryConfirmDelete === item.hash
                        ? h('div', { className: 'lit-archive-confirm' },
                            h('span', { className: 'lit-warn' }, t('libraryDeleteHint')),
                            h('button', {
                              type: 'button', className: 'lit-btn lit-btn-sm lit-btn-danger',
                              disabled: libraryBusy === 'delete:' + item.hash,
                              onClick: () => void deleteArchiveItem(item),
                            }, t('confirmDeleteShort')),
                            h('button', {
                              type: 'button', className: 'lit-btn lit-btn-sm',
                              onClick: () => setLibraryConfirmDelete(null),
                            }, t('cancel')),
                          )
                        : h('div', { className: 'lit-archive-confirm' },
                            h('button', {
                              type: 'button', className: 'lit-btn lit-btn-sm',
                              disabled: rowBusy,
                              onClick: () => void openFromLibrary(item),
                            }, libraryBusy === 'open:' + item.hash ? t('libraryLoading') : t('openArchive')),
                            h('button', {
                              type: 'button', className: 'lit-btn lit-btn-sm',
                              disabled: rowBusy,
                              onClick: () => void exportArchiveItem(item),
                            }, t('exportArchive')),
                            h('button', {
                              type: 'button', className: 'lit-btn lit-btn-sm',
                              disabled: rowBusy,
                              onClick: () => { setLibraryConfirmDelete(item.hash); setLibraryError(null); },
                            }, t('delete')),
                          ),
                    ),
                  );
                });
              })(),
            ),
          ),
        ),
      );
    }

    return {
      // `remote.models` is deliberately NOT declared here: it only exists on builds
      // that compose the settings-controller client namespace (>= 0.2.3-alpha.3).
      // A declared-but-absent service leaves this entry pending forever, which shows
      // up as "pending (waiting for service: remote.models)" and hides the panel.
      // The namespace is resolved at call time instead, with the legacy
      // `remote.session.modelCatalog()` as fallback.
      inject: ['slots', 'locale', 'layout', 'remote', 'remote.session'],
      apply(ctx) {
        // Optional lookup: `ctx.get` never waits for the service, so a build without
        // models simply yields undefined and the catalog request falls back.
        const modelsApi = () => {
          try {
            const value = typeof ctx.get === 'function' ? ctx.get('remote.models') : undefined;
            if (value) return value;
          } catch { /* not provided by this composition */ }
          try { return ctx.remote && ctx.remote.models; } catch { return undefined; }
        };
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
          return h(LiteratureTranslationPage, { remote: props.remote || ctx.remote, modelsApi, t: tFn });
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
