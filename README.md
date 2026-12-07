# 文献翻译（DSH 插件）

在 DeepSeek Harness Web 侧边栏增加「文献翻译」主面板：导入本地 PDF、选择已配置模型、翻译为简体中文；在**原文 PDF** 上划词标记与记笔记，并使用**仅属于当前文献**的临时对话。每篇文献按 PDF **内容哈希**自动归档，支持导出与删除。

包版本：`1.1.0`  
包名：`@local/dsh-literature-translation`

## 路径

- 源码目录：`/workspace/dsh-literature-translation`（或以你本机 clone 的路径为准）
- GitHub：`https://github.com/Nocturne-617/dsh-literature-translation`（私有）

## 安装到 web profile

本地目录（link 安装，改源码即生效）：

```bash
export PATH="$HOME/.local/bin:$PATH"
dsh plugin --profile web add /path/to/dsh-literature-translation
```

或使用 GitHub（需本机 git 有权访问私有仓库）：

```bash
dsh plugin --profile web add github:Nocturne-617/dsh-literature-translation
```

若正在运行的 `dsh web` 未通过 HMR 加载新包，请重启一次（不要重复启动多个实例）：

```bash
dsh web
```

也可在 Web UI：**插件 → 添加插件 → 选择本地目录**，指向本目录。

## 使用

1. 打开 `http://127.0.0.1:3080`
2. 点击左侧边栏「文献翻译」
3. 「选择文件」导入 PDF（首次打开会按内容哈希建立档案，并复制一份 PDF 到档案目录）
4. 「选择模型」从当前已配置模型中选择（**本插件不会配置或新增模型**）
5. 点击「开始翻译」；未同时选中文件与模型时该按钮不可用
6. 需要时打开「同步滚动」
7. 在左侧原文上划词，于右侧「笔记与对话」保存标记；也可添加不依附选区的自由笔记
8. 在临时对话中引用单条或全部笔记后提问（使用工具栏所选模型；**不进入 DSH 主会话**）
9. 「文献库」可切换最近档案；「导出」下载 zip；「删除档案」在确认后清除插件内档案（**不删你磁盘上的原 PDF**）

打开内容相同的 PDF（同一哈希）会恢复已有译文、标记、笔记与对话。打开另一篇时，当前档案已自动保存，工作区切到新文献。

## 归档存储位置

Host 侧持久化（遵循 `$DSH_HOME`，未设置时为 `~/.dsh`）：

```text
$DSH_HOME/literature-translation/
  index.json
  archives/<sha256>/
    meta.json
    document.pdf      # 副本
    pages.json        # 原文摘录 + 译文
    notes.json        # 划词标记与自由笔记
    chat.json         # 文献专属临时对话
```

浏览器本地存储不足以承担 PDF 副本与导出，因此档案写在 Host 文件系统。

## 卸载

```bash
dsh plugin --profile web remove @local/dsh-literature-translation
```

或在插件管理页移除该组合包。卸载插件**不会**自动删除 `$DSH_HOME/literature-translation/` 下的档案，可按需手动清理。

## 实现说明

- **Host**：`index.js` + `archive-store.js`
  - `POST /api/literature-translation/translate`：pdfjs 抽文本 + `ctx.llm.prepareCall` 翻译，并写入档案
  - `POST /api/literature-translation/chat`：文献范围问答（同样走 `prepareCall`）
  - 档案 list/get/pdf/upsert/delete/export；以及为 Client 提供的 pdf.js 资源路由
- **Client**：`client.js` 注册 `sidebar.panellist` 与 `main` 面板；左侧用 pdf.js 文字层渲染原文以便划词高亮；右侧译文；可折叠「笔记与对话」
- 模型列表来自已有 Remote：`ctx.remote.session.modelCatalog()`

更细的行为说明见 [`docs/DETAIL.md`](docs/DETAIL.md)。
