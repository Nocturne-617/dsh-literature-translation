# 文献翻译（DSH 插件）

在 DeepSeek Harness Web 侧边栏增加「文献翻译」主面板：导入本地 PDF、选择已配置模型、翻译为简体中文；在**原文 PDF** 上划词标记与记笔记，并使用**仅属于当前文献**的临时对话。每篇文献按 PDF **内容哈希**自动归档，支持导出与删除。

包版本：`1.5.0`  
包名：`@local/dsh-literature-translation`

## 路径

- 源码目录：`/workspace/dsh-literature-translation`（或以你本机 clone 的路径为准）
- GitHub：`https://github.com/Nocturne-617/dsh-literature-translation`（私有）

## 安装到 web profile

依赖：插件目录下需要有 `node_modules/pdfjs-dist`（Host 用它抽取 PDF 文本并向前端提供 pdf.js）。若缺失，Host 侧会报 `Cannot find module 'pdfjs-dist/legacy/build/pdf.mjs'` 且插件不激活；在插件目录执行 `npm ci --omit=dev`（或 `npm install --omit=dev`）即可。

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

## 安装到桌面端（desktop profile）

官方桌面端使用独立的 `desktop` profile，和命令行的 `web` profile 分开。装进 `web` 的插件不会出现在桌面端。安装命令比 web 多一个 `desktop`。

先启动一次桌面端，让它初始化 desktop profile，然后完全退出。再用桌面端自带的 `dsh` 命令安装。普通 npm 安装的 `dsh` 不能修改 desktop profile。

使用 GitHub（需本机 git 有权访问私有仓库）：

```bash
dsh plugin --profile desktop add github:Nocturne-617/dsh-literature-translation
```

本地目录：

```bash
dsh plugin --profile desktop add /path/to/dsh-literature-translation
```

装好后重新打开桌面端。也可以在桌面端的「插件」页面安装。

卸载：

```bash
dsh plugin --profile desktop remove @local/dsh-literature-translation
```


## 更新插件

`dsh plugin` 会把后面的参数原样转发给该 profile 目录里的 pnpm。GitHub 安装会在 `pnpm-lock.yaml` 里钉到某个 commit；本地 link 安装则指向你本机的源码目录。

### 常规更新（当初用 GitHub 安装）

只再执行一次 `add github:...` **通常不会**拉到新提交（lockfile 仍钉在旧 commit，pnpm 会显示 Already up to date）。需要先移除再添加：

```bash
export PATH="$HOME/.local/bin:$PATH"
dsh plugin --profile web remove @local/dsh-literature-translation
dsh plugin --profile web add github:Nocturne-617/dsh-literature-translation
```

桌面端把 `--profile web` 换成 `--profile desktop`，并用桌面端自带的 `dsh`：

```bash
dsh plugin --profile desktop remove @local/dsh-literature-translation
dsh plugin --profile desktop add github:Nocturne-617/dsh-literature-translation
```

### 本地下载 / link 安装后的更新

若安装时用的是本地下载的目录（`dsh plugin --profile web add /path/to/dsh-literature-translation` 或桌面端的 `dsh plugin --profile desktop add /path/to/dsh-literature-translation`，profile 里是 `link:...`），**只要用新版文件替换该目录内容即可**，不必再执行 `add`。如果这份源码是 git clone 下来的，先在该目录执行 `git pull`，再确认依赖。依赖若有变更，在插件目录执行：

```bash
npm ci --omit=dev
```

（或 `npm install --omit=dev`。）

### 更新后是否要重启

与安装说明相同：若正在运行的 `dsh web` 未通过 HMR 加载到 Host 侧改动，请重启一次（不要重复启动多个实例）：

```bash
dsh web
```

桌面端：完全退出后重新打开。

## 使用

1. 打开 `http://127.0.0.1:3080`
2. 点击左侧边栏「文献翻译」
3. 「选择文件」导入 PDF（首次打开会按内容哈希建立档案，并复制一份 PDF 到档案目录）
4. 「翻译模型」从当前已配置模型中选择（**本插件不会配置或新增模型**）。旁边的「对话单独使用」开关默认关闭；打开后「对话模型」下拉才可选择，候选同样只来自已配置模型
5. 点击「开始翻译」；未同时选中文件与模型时该按钮不可用
6. 需要时打开「同步滚动」
7. 在左侧原文上划词，于右侧「笔记与对话」保存标记；也可添加不依附选区的自由笔记
8. 在临时对话中引用单条或全部笔记后提问（「对话单独使用」关闭时使用翻译模型，打开时使用对话模型；打开但尚未选择对话模型时，会提示先选择对话模型，发送不可用，不会退回翻译模型；**不进入 DSH 主会话**）。开关状态和对话模型的选择保存在当前浏览器中，刷新后保留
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
- **Client**：`client.js` 注册 `sidebar.panellist` 与 `main` 面板；左侧用 pdf.js 文字层渲染原文以便划词高亮；右侧译文按 Markdown 渲染；可折叠「笔记与对话」
- 模型列表来自已有 Remote：优先 `ctx.remote.models.catalog()`（dsh ≥ 0.2.3-alpha.3），旧版回退到 `ctx.remote.session.modelCatalog()`。翻译与对话共用同一份列表

## 变更记录

- 1.5.0：导出 zip 改为用 Node 内置 zlib 在内存中生成，不再调用系统 python3 / zipfile，目标机器无需安装 Python。临时对话的回答支持页面或段落引用跳转：模型按 `【第 n 页】`、`【第 n 页｜短摘录】` 格式引用（也兼容普通「第 n 页」），点击后左侧原文和右侧译文同时转到对应页，带摘录时短暂标出对应段落。空页与漏翻处理：区分「本页无文本」「文末无关内容已省略」「模型返回空译文」三种情况，模型返回空译文时自动重试一次，仍为空则视为未完成，右侧和导出的 translation.md 写明原因，可「继续翻译」补译，旧档案中已标完成但译文为空的页也会补译。跨页衔接与格式：第 2 页起翻译时附带上一页原文和译文末尾作为衔接参考，篇名只在第 1 页按标题处理，后页重复出现的篇名、摘要或关键词会去掉。原文 PDF 增加放大、缩小和恢复默认比例（默认 120%，范围约 70%–280%），按新比例重新绘制，划词与已有标记按页面比例适配。切换功能卡后回到插件时恢复当前文献、译文和翻译进度；客户端断开或刷新后服务端继续译完剩余页并保存，刷新后自动打开上次文献，若仍在翻译则显示进度。大型 PDF 改为按可视区域懒渲染，远处页面释放，只保留占位与高亮，并优化文字对齐测量和 canvas 像素比上限。
- 1.4.0：全文翻译改为 NDJSON 流式进度（解析 / 第 x/y 页 / 保存）；失败或连接中断时保留并写入已译页面，可从断点继续；顶部状态、开始按钮与右侧空白区显示更完整的进度，且失败原因不再被「可以开始翻译」覆盖。另含尚未单独发版的思考开关与思考档位控件（翻译 / 对话可分别开关思考并选择档位）。
- 1.3.0：右侧译文改为按 Markdown 渲染（标题、段落、列表、图注/表注等）；翻译提示词固定为稳定的 Markdown 输出约定，并对真实期刊 PDF 的抽取文本做轻度清理（断词连接、多余空白、明显竖排装饰噪声）。
- 1.2.0：顶部工具栏的模型选择拆分为「翻译模型」「对话单独使用」开关和「对话模型」。开关默认关闭，关闭时对话模型下拉不可选，临时对话使用翻译模型；打开后临时对话使用所选对话模型。开关与对话模型选择保存在浏览器 localStorage（键 `dsh-literature-translation:chat-model-prefs`），不写入文献档案。

更细的行为说明见 [`docs/DETAIL.md`](docs/DETAIL.md)。

## 兼容性

- `engines.dsh`：`>=0.2.0 <0.4.0`。1.1.1 在 dsh `0.3.0-alpha.1` 上验证；旧版接口保留为后备，但未在 `0.2.2-rc.5` 上重新测试（0.3.0-alpha.1 为 npm `alpha` 标签；`latest` 标签仍为 0.2.2-rc.5）。
- 1.1.1 适配：dsh 0.2.3-alpha.3 起模型目录从 `remote.session.modelCatalog()` 移到 `remote.models.catalog()`，插件优先使用新接口、旧接口作后备。
- 1.1.1 修复：PDF 渲染容器内原本有 React 管理的「渲染中」占位节点，pdf.js 清空容器后 React 卸载时报 `removeChild` 错误并使面板空白；现将占位节点移到容器之外。
