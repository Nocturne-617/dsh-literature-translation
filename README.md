# 文献翻译（DSH 插件）

在 DeepSeek Harness Web 侧边栏增加「文献翻译」主面板：导入本地 PDF、选择已配置模型、翻译为简体中文，左右栏可独立滚动或同步滚动。

## 路径

- 源码目录：`/workspace/dsh-literature-translation`
- 包名：`@local/dsh-literature-translation`

## 安装到 web profile

```bash
export PATH="$HOME/.local/bin:$PATH"
dsh plugin --profile web add /workspace/dsh-literature-translation
```

若正在运行的 `dsh web` 未通过 HMR 加载新包，请重启一次（不要重复启动多个实例）：

```bash
# 结束旧进程后再启动
dsh web
```

也可在 Web UI：**插件 → 添加插件 → 选择本地目录**，指向本目录。

## 使用

1. 打开 `http://127.0.0.1:3080`
2. 点击左侧边栏「文献翻译」
3. 「选择文件」导入 PDF
4. 「选择模型」从当前已配置模型中选择（本插件不会配置或新增模型）
5. 点击「开始翻译」
6. 需要时打开「同步滚动」

未同时选中文件与模型时，「开始翻译」不可用。

## 卸载

```bash
dsh plugin --profile web remove @local/dsh-literature-translation
```

或在插件管理页移除该组合包。

## 实现说明

- Host：`index.js` 注册 `POST /api/literature-translation/translate`，用 `pdfjs-dist` 按页抽文本，经 `ctx.llm.prepareCall` 翻译。
- Client：`client.js` 注册 `sidebar.panellist` 与 `main` 面板（与官方 Plugins 面板同一扩展点）。
- 模型列表来自已有 Remote：`ctx.remote.session.modelCatalog()`。
