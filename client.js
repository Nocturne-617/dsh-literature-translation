window.__ModuleLoader__.load({
  id: '@local/dsh-literature-translation',
  factory(require) {
    const React = require('react');
    const { useCallback, useEffect, useMemo, useRef, useState } = React;
    const h = React.createElement;

    const PANEL_ID = 'literature-translation';
    const NS = 'literatureTranslation';
    const TRANSLATE_ROUTE = 'api/literature-translation/translate';

    const zh = {
      panel: '文献翻译',
      chooseFile: '选择文件',
      chooseModel: '选择模型',
      startTranslate: '开始翻译',
      syncScroll: '同步滚动',
      refreshModels: '刷新模型',
      noFile: '未选择文件',
      noModel: '未选择模型',
      loadingModels: '正在加载模型列表…',
      noModels: '当前没有可用模型。请先在设置中配置模型服务商。',
      modelLoadError: '加载模型列表失败',
      translating: '正在翻译…',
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
    };

    const en = {
      panel: 'Literature translation',
      chooseFile: 'Choose file',
      chooseModel: 'Choose model',
      startTranslate: 'Translate',
      syncScroll: 'Sync scroll',
      refreshModels: 'Refresh models',
      noFile: 'No file selected',
      noModel: 'No model selected',
      loadingModels: 'Loading models…',
      noModels: 'No models available. Configure a provider in Settings first.',
      modelLoadError: 'Failed to load models',
      translating: 'Translating…',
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
    };

    function tr(dict, key, vars) {
      let s = dict[key] ?? zh[key] ?? key;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
      return s;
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
.lit-btn,.lit-select,.lit-toggle{font:inherit;font-size:13px;border-radius:var(--dsw-radius-md,8px);border:1px solid var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);padding:6px 12px;cursor:pointer}
.lit-btn:hover:not(:disabled),.lit-toggle:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.lit-btn:disabled,.lit-select:disabled,.lit-toggle:disabled{opacity:.45;cursor:not-allowed}
.lit-btn-primary{background:var(--dsw-alias-brand-primary,var(--dsw-alias-state-business-primary));color:var(--dsw-alias-label-primary-foreground,#fff);border-color:transparent}
.lit-btn-primary:hover:not(:disabled){filter:brightness(1.05)}
.lit-select{min-width:220px;max-width:360px}
.lit-file-name,.lit-status{font-size:12px;color:var(--dsw-alias-label-secondary)}
.lit-status[data-tone=error]{color:var(--dsw-alias-state-error-primary)}
.lit-status[data-tone=success]{color:var(--dsw-alias-state-success-primary)}
.lit-status[data-tone=warn]{color:var(--dsw-alias-state-warn-primary)}
.lit-toggle[aria-pressed=true]{background:var(--dsw-alias-interactive-bg-active);border-color:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-state-business-primary)}
.lit-panes{display:grid;grid-template-columns:1fr 1fr;gap:0;flex:1;min-height:0}
.lit-pane{display:flex;flex-direction:column;min-width:0;min-height:0;border-right:1px solid var(--dsw-alias-border-l2)}
.lit-pane:last-child{border-right:none}
.lit-pane-head{padding:8px 12px;font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary);border-bottom:1px solid var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-layer-1)}
.lit-pane-body{flex:1;min-height:0;overflow:auto;background:var(--dsw-alias-bg-base)}
.lit-empty{display:flex;align-items:center;justify-content:center;height:100%;padding:24px;text-align:center;color:var(--dsw-alias-label-tertiary);font-size:13px}
.lit-pdf{width:100%;height:100%;border:0;background:var(--dsw-alias-bg-layer-2)}
.lit-pages{padding:12px 16px 32px;display:flex;flex-direction:column;gap:16px}
.lit-page{border:1px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md,8px);background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.lit-page-h{padding:6px 10px;font-size:11px;color:var(--dsw-alias-label-caption);background:var(--dsw-alias-bg-layer-2);border-bottom:1px solid var(--dsw-alias-border-l4)}
.lit-page-b{padding:12px 14px;white-space:pre-wrap;word-break:break-word;font-size:14px;line-height:1.7;color:var(--dsw-alias-label-primary)}
.lit-hidden-input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
@media (max-width:900px){.lit-panes{grid-template-columns:1fr;grid-template-rows:1fr 1fr}.lit-pane{border-right:none;border-bottom:1px solid var(--dsw-alias-border-l2)}}
`;
        document.head.appendChild(style);
        return () => { style.remove(); };
      }, []);
    }

    function LiteratureTranslationPage({ remote, t }) {
      useStyles();
      const fileInputRef = useRef(null);
      const leftRef = useRef(null);
      const rightRef = useRef(null);
      const iframeRef = useRef(null);
      const syncingRef = useRef(false);
      const pageElsRight = useRef(new Map());
      const abortRef = useRef(null);

      const [fileName, setFileName] = useState('');
      const [pdfUrl, setPdfUrl] = useState(null);
      const [pdfBase64, setPdfBase64] = useState(null);
      const [models, setModels] = useState([]);
      const [modelsStatus, setModelsStatus] = useState('idle');
      const [modelsError, setModelsError] = useState(null);
      const [selection, setSelection] = useState('');
      const [syncScroll, setSyncScroll] = useState(false);
      const [busy, setBusy] = useState(false);
      const [status, setStatus] = useState({ tone: 'warn', text: t('statusNeedBoth') });
      const [pages, setPages] = useState(null);

      useEffect(() => () => {
        if (pdfUrl) URL.revokeObjectURL(pdfUrl);
        abortRef.current?.abort();
      }, [pdfUrl]);

      const loadModels = useCallback(async () => {
        setModelsStatus('loading');
        setModelsError(null);
        try {
          const result = await remote.session.modelCatalog();
          if (!result.ok) throw new Error(`${result.error?.code || 'error'}: ${result.error?.message || t('modelLoadError')}`);
          const catalog = result.value;
          const options = [];
          for (const group of catalog.groups || []) {
            for (const model of group.models || []) {
              options.push({
                key: `${group.id}::${model.id}`,
                provider: group.id,
                model: model.id,
                label: `${group.name || group.id} / ${model.name || model.id}`,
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

      const selected = useMemo(() => models.find(m => m.key === selection) || null, [models, selection]);
      const canTranslate = Boolean(pdfBase64 && selected && !busy);

      useEffect(() => {
        if (busy) return;
        if (pages) setStatus({ tone: 'success', text: t('statusDone') });
        else if (pdfBase64 && selected) setStatus({ tone: 'muted', text: t('statusReady') });
        else setStatus({ tone: 'warn', text: t('statusNeedBoth') });
      }, [pdfBase64, selected, pages, busy, t]);

      const onFileChange = useCallback(async (event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        if (file.type && file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
          setStatus({ tone: 'error', text: t('pickPdf') });
          return;
        }
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        let binary = '';
        const chunk = 0x8000;
        for (let i = 0; i < bytes.length; i += chunk) {
          binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
        }
        setPdfUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(new Blob([buffer], { type: 'application/pdf' }));
        });
        setPdfBase64(btoa(binary));
        setFileName(file.name);
        setPages(null);
      }, [t]);

      const onTranslate = useCallback(async () => {
        if (!canTranslate || !selected || !pdfBase64) return;
        abortRef.current?.abort();
        const ac = new AbortController();
        abortRef.current = ac;
        setBusy(true);
        setStatus({ tone: 'muted', text: t('translating') });
        setPages(null);
        try {
          const response = await fetch(TRANSLATE_ROUTE, {
            method: 'POST',
            credentials: 'include',
            headers: { 'content-type': 'application/json' },
            signal: ac.signal,
            body: JSON.stringify({
              provider: selected.provider,
              model: selected.model,
              pdfBase64,
              fileName,
            }),
          });
          const data = await response.json().catch(() => ({}));
          if (!response.ok || data.ok !== true) {
            throw new Error(data.message || `${t('statusError')} (${response.status})`);
          }
          setPages(data.pages || []);
          setStatus({ tone: 'success', text: t('statusDone') });
        } catch (error) {
          if (error?.name === 'AbortError') setStatus({ tone: 'warn', text: t('cancelled') });
          else setStatus({ tone: 'error', text: error instanceof Error ? error.message : String(error) });
        } finally {
          setBusy(false);
        }
      }, [canTranslate, selected, pdfBase64, fileName, t]);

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

      const getLeftScroller = useCallback(() => {
        const iframe = iframeRef.current;
        try {
          const doc = iframe?.contentDocument;
          const el = doc?.scrollingElement || doc?.documentElement || doc?.body;
          if (el) return el;
        } catch { /* ignore */ }
        return leftRef.current;
      }, []);

      const syncFromLeft = useCallback(() => {
        if (!syncScroll || syncingRef.current) return;
        const left = getLeftScroller();
        const right = rightRef.current;
        if (!left || !right) return;
        syncingRef.current = true;
        if (pages && pages.length) {
          const maxL = Math.max(1, left.scrollHeight - left.clientHeight);
          const ratio = left.scrollTop / maxL;
          const approxIndex = Math.min(pages.length, Math.max(1, Math.round(ratio * (pages.length - 1)) + 1));
          const el = pageElsRight.current.get(approxIndex);
          if (el) right.scrollTop = Math.max(0, el.offsetTop - 8);
        } else {
          const maxL = left.scrollHeight - left.clientHeight;
          const maxR = right.scrollHeight - right.clientHeight;
          if (maxL > 0 && maxR > 0) right.scrollTop = (left.scrollTop / maxL) * maxR;
        }
        requestAnimationFrame(() => { syncingRef.current = false; });
      }, [syncScroll, pages, getLeftScroller]);

      const syncFromRight = useCallback(() => {
        if (!syncScroll || syncingRef.current) return;
        const left = getLeftScroller();
        const right = rightRef.current;
        if (!left || !right) return;
        syncingRef.current = true;
        if (pages && pages.length) {
          const page = findDominantPage(right, pageElsRight.current);
          if (page != null) {
            const maxL = Math.max(1, left.scrollHeight - left.clientHeight);
            left.scrollTop = ((page - 1) / Math.max(1, pages.length - 1)) * maxL;
          }
        } else {
          const maxL = left.scrollHeight - left.clientHeight;
          const maxR = right.scrollHeight - right.clientHeight;
          if (maxL > 0 && maxR > 0) left.scrollTop = (right.scrollTop / maxR) * maxL;
        }
        requestAnimationFrame(() => { syncingRef.current = false; });
      }, [syncScroll, pages, findDominantPage, getLeftScroller]);

      useEffect(() => {
        if (!syncScroll || !pdfUrl) return undefined;
        const iframe = iframeRef.current;
        if (!iframe) return undefined;
        const onLoad = () => {
          try {
            const doc = iframe.contentDocument;
            const el = doc?.scrollingElement || doc?.documentElement || doc?.body;
            if (!el) return;
            el.addEventListener('scroll', syncFromLeft, { passive: true });
          } catch { /* ignore */ }
        };
        iframe.addEventListener('load', onLoad);
        onLoad();
        return () => {
          iframe.removeEventListener('load', onLoad);
          try {
            const doc = iframe.contentDocument;
            const el = doc?.scrollingElement || doc?.documentElement || doc?.body;
            el?.removeEventListener('scroll', syncFromLeft);
          } catch { /* ignore */ }
        };
      }, [syncScroll, pdfUrl, syncFromLeft]);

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
              h('div', { className: 'lit-page-b' }, page.skipped ? t('skipped') : (page.translation || '')),
            )),
          )
        : h('div', { className: 'lit-empty' }, busy ? t('translating') : t('emptyRight'));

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
          h('div', { className: 'lit-group' },
            h('label', { className: 'lit-file-name', htmlFor: 'lit-model-select' }, t('chooseModel')),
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
            }, busy ? t('translating') : t('startTranslate')),
            h('button', {
              type: 'button',
              className: 'lit-toggle',
              role: 'switch',
              'aria-checked': syncScroll ? 'true' : 'false',
              'aria-pressed': syncScroll ? 'true' : 'false',
              onClick: () => setSyncScroll(v => !v),
            }, t('syncScroll')),
          ),
          h('div', {
            className: 'lit-status',
            'data-tone': status.tone === 'muted' ? undefined : status.tone,
          }, modelsError ? `${t('modelLoadError')}: ${modelsError}` : status.text),
        ),
        h('div', { className: 'lit-panes' },
          h('section', { className: 'lit-pane', 'aria-label': t('leftTitle') },
            h('div', { className: 'lit-pane-head' }, t('leftTitle')),
            h('div', { className: 'lit-pane-body', ref: leftRef, onScroll: syncFromLeft },
              pdfUrl
                ? h('iframe', { ref: iframeRef, className: 'lit-pdf', title: fileName || 'PDF', src: pdfUrl })
                : h('div', { className: 'lit-empty' }, t('emptyLeft')),
            ),
          ),
          h('section', { className: 'lit-pane', 'aria-label': t('rightTitle') },
            h('div', { className: 'lit-pane-head' }, t('rightTitle')),
            h('div', { className: 'lit-pane-body', ref: rightRef, onScroll: syncFromRight }, rightContent),
          ),
        ),
      );
    }

    return {
      inject: ['slots', 'locale', 'layout', 'remote', 'remote.session'],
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
          // locale.bind usually returns a function (key) => string; support both.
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
