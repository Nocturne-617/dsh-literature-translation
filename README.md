# 文献翻译（DSH 插件）

> 这是一个自学习用，纯AI生成的DSH插件仓库。

在 DeepSeek Harness Web 侧边栏增加「文献翻译」主面板：导入本地 PDF、选择已配置模型、翻译为简体中文；在**原文 PDF** 上划词标记与记笔记，并使用**仅属于当前文献**的临时对话。每篇文献按 PDF **内容哈希**自动归档，支持导出与删除。

包版本：`1.0.0`  
包名：`@local/dsh-literature-translation`

## 路径

- 源码目录：本仓库根目录（clone 到哪就以哪里为准）
- GitHub：`https://github.com/Nocturne-617/dsh-literature-translation`

可以直接从 GitHub 安装，不必先把源码下载到本地。

## 安装到 web profile

推荐直接从 GitHub 安装：

```bash
export PATH="$HOME/.local/bin:$PATH"
dsh plugin --profile web add github:Nocturne-617/dsh-literature-translation
```

插件需要 `pdfjs-dist`（Host 用它抽取 PDF 文本并向前端提供 pdf.js）。若安装后 Host 侧报 `Cannot find module 'pdfjs-dist/legacy/build/pdf.mjs'` 且插件不激活，说明依赖没有装上，需要在已安装的插件目录执行 `npm ci --omit=dev`（或 `npm install --omit=dev`）。

如果改用本地下载的目录安装，插件目录下需要有 `node_modules/pdfjs-dist`。若缺失，Host 侧会报 `Cannot find module 'pdfjs-dist/legacy/build/pdf.mjs'` 且插件不激活；在插件目录执行 `npm ci --omit=dev`（或 `npm install --omit=dev`）即可。本地目录是 link 安装，改源码即生效：

```bash
dsh plugin --profile web add /path/to/dsh-literature-translation
```

若正在运行的 `dsh web` 未通过 HMR 加载新包，请重启一次（不要重复启动多个实例）：

```bash
dsh web
```

也可在 Web UI：**插件 → 添加插件 → 选择本地目录**，指向已下载的插件目录。从 GitHub 安装请用上面的命令。

## 安装到桌面端（desktop profile）

官方桌面端使用独立的 `desktop` profile，和命令行的 `web` profile 分开。装进 `web` 的插件不会出现在桌面端。

先启动一次桌面端，让它初始化 desktop profile，然后完全退出。再用桌面端自带的 `dsh` 命令安装。普通 npm 安装的 `dsh` 不能修改 desktop profile。

推荐直接从 GitHub 安装：

```bash
dsh plugin --profile desktop add github:Nocturne-617/dsh-literature-translation
```

本地目录：

```bash
dsh plugin --profile desktop add /path/to/dsh-literature-translation
```

装好后重新打开桌面端。也可以在桌面端的「插件」页面安装本地目录。

卸载：

```bash
dsh plugin --profile desktop remove @local/dsh-literature-translation
```

## 更新插件

`dsh plugin` 会把后面的参数原样转发给该 profile 目录里的 pnpm。从 GitHub 安装时，`pnpm-lock.yaml` 会钉在当时的某个 commit；本地 link 安装则指向你本机的源码目录。

### 从 GitHub 安装后的更新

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

若安装时用的是本地下载的目录（`dsh plugin --profile web add /path/to/dsh-literature-translation` 或桌面端的 `dsh plugin --profile desktop add /path/to/dsh-literature-translation`，profile 里是 `link:...`），**只要用新版文件替换该目录内容即可**，不必再执行 `add`。如果这份源码是 git clone 下来的，先在该目录执行 `git pull`。依赖若有变更，在插件目录执行：

```bash
npm ci --omit=dev
```

（或 `npm install --omit=dev`。）

如果当初是本地下载安装，之后想改成直接从 GitHub 安装和更新，先移除再按上面的 GitHub 命令添加：

```bash
dsh plugin --profile web remove @local/dsh-literature-translation
dsh plugin --profile web add github:Nocturne-617/dsh-literature-translation
```

### 更新后是否要重启

与安装说明相同：若正在运行的 `dsh web` 未通过 HMR 加载到 Host 侧改动，请重启一次（不要重复启动多个实例）：

```bash
dsh web
```

桌面端：完全退出后重新打开。

## 使用

1. 打开 `http://127.0.0.1:3080`
2. 点击左侧边栏「文献翻译」
3. 「选择文件」导入 PDF，或把 PDF 拖进窗口（首次打开会按内容哈希建立档案，并复制一份 PDF 到档案目录）。拖入与「选择文件」走同一条打开流程；拖着文件悬停时会出现提示。不是 PDF 时会提示且不更换当前文献。一次拖入多个文件时只打开其中第一个 PDF。翻译进行中时不能拖入新的 PDF，需要先停止或等翻译结束
4. 「翻译模型」从当前已配置模型中选择（**本插件不会配置或新增模型**）。旁边的「对话单独使用」开关默认关闭；打开后「对话模型」下拉才可选择，候选同样只来自已配置模型
5. 点击「开始翻译」；未同时选中文件与模型时该按钮不可用
6. 翻译过程中「停止翻译」可用：点击后宿主立即中断当前页的模型调用，已译完的页照常保存，按钮变为「继续翻译」；点「继续翻译」从第一处未译完的页接着译。此时「开始翻译 / 继续翻译」主按钮暂时让位，避免出现两个相同按钮
7. 需要时打开「同步滚动」
8. 在左侧原文上划词，于右侧「笔记与对话」保存标记；也可添加不依附选区的自由笔记
9. 在临时对话中引用单条或全部笔记后提问（「对话单独使用」关闭时使用翻译模型，打开时使用对话模型；打开但尚未选择对话模型时，会提示先选择对话模型，发送不可用，不会退回翻译模型；**不进入 DSH 主会话**）。开关状态和对话模型的选择保存在当前浏览器中，刷新后保留
10. 「文献库」打开档案弹窗：列出全部档案（文件名、页数、笔记数、模型、更新时间与「当前 / 已翻译 / 未翻完（自第 n 页）/ 未翻译」标记），可按文件名或模型搜索；每行可直接「打开」「导出」「删除」，删除在行内二次确认后才执行，弹窗按 Esc、点遮罩或「关闭」退出；工具栏的「导出」「删除档案」仍作用于当前文献（**不删你磁盘上的原 PDF**）
11. 「导出」得到 zip：根目录是原文 PDF、`translation.md`、`notes.md`、`chat.md` 与各 json；`_debug/` 子目录另附版面、成段、体检报告与过程日志，用于排查译文问题（详见「导出与诊断」）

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
    events.jsonl      # 翻译过程事件（保留最近 5000 行）
    translation-log.jsonl  # 每次模型调用的耗时/字数/重试
```

浏览器本地存储不足以承担 PDF 副本与导出，因此档案写在 Host 文件系统。

## 导出与诊断

导出包分两层，互不干扰：

```text
<文献名>-<hash8>.zip
├── document.pdf / meta.json / pages.json
├── translation.md            纯译文
├── notes.md / notes.json     标记与笔记
├── chat.md / chat.json       临时对话
└── _debug/                   ← 只为排查问题，日常阅读不用打开
    ├── README.txt
    ├── diagnostics.md / diagnostics.json   自动体检结论
    ├── pages-summary.csv                   每页一行指标表
    ├── compare.md                          逐页原文 / 译文并列
    ├── layout/pages.jsonl                  行级坐标、字号、分区、角色
    ├── blocks/pages.jsonl                  成段结果与角色
    ├── manifest.json / pdf-info.json / pipeline.json
    ├── prompt/system.md（+ hash.txt）
    └── translation-log.jsonl / events.jsonl
```

`layout`、`blocks`、`diagnostics` 在导出时用存档里的 PDF 重新抽取，反映的是**当前代码**；`translation-log.jsonl` 与 `events.jsonl` 是翻译当时写下的，无法事后重建。代码指纹不同的两个导出包不具备可比性。

## 卸载

```bash
dsh plugin --profile web remove @local/dsh-literature-translation
```

或在插件管理页移除该组合包。卸载插件**不会**自动删除 `$DSH_HOME/literature-translation/` 下的档案，可按需手动清理。

## 实现说明

- **Host**：`index.js` + `archive-store.js`
  - `POST /api/literature-translation/translate`：pdfjs 抽文本 + `ctx.llm.prepareCall` 翻译，并写入档案；NDJSON 逐行回传 `progress` / `page` / `done` / `incomplete` / `stopped` / `error`
  - `POST /api/literature-translation/translate/cancel`：按哈希中止正在进行的翻译（中断当前页的模型调用，保留已译页），流中以 `stopped` 事件收尾；与「客户端断开仍译完」互不影响
  - `POST /api/literature-translation/chat`：文献范围问答（同样走 `prepareCall`）
  - 档案 list/get/pdf/upsert/delete/export；以及为 Client 提供的 pdf.js 资源路由
- **Client**：`client.js` 注册 `sidebar.panellist` 与 `main` 面板；左侧用 pdf.js 文字层渲染原文以便划词高亮；右侧译文按 Markdown 渲染；可折叠「笔记与对话」
- 模型列表来自已有 Remote：优先 `ctx.remote.models` 提供的 `catalog()`（dsh ≥ 0.2.3-alpha.3），旧版回退到 `ctx.remote.session.modelCatalog()`。该命名空间是可选依赖，用 `ctx.get('remote.models')` 在运行时取，不写进 `inject`（写进去会让没有它的 dsh 版本一直等待而不激活）。翻译与对话共用同一份列表

## 变更记录

- 1.9.0：
  - 安装和更新说明改为以直接从 GitHub 安装为主：web 端和桌面端都给出 `github:Nocturne-617/dsh-literature-translation` 的安装命令，不再写仓库为私有、或需要本机 git 有权访问私有仓库。本地下载目录的安装方式保留。从 GitHub 安装后的更新仍是先移除再添加，因为只再执行一次 add 通常不会拉到新提交。另说明如何从本地下载安装改成从 GitHub 安装。
- 1.8.0：
  - 支持把 PDF 拖进窗口打开，效果与「选择文件」相同：按文件内容建立或恢复该文献的档案。拖着文件悬停时，面板显示「松开鼠标，打开这份 PDF」。文献翻译面板打开期间，文件落在面板以外也会打开，浏览器不会直接打开文件并离开页面。拖入的不是 PDF 时提示且当前文献不变；一次拖入多个文件时只打开其中第一个 PDF；翻译进行中时不更换文献，并提示先停止或等翻译结束。文献库打开时拖入 PDF，打开后会关闭文献库。
- 1.7.0：
  - 版面与结构抽取重做为三段流水线（针对期刊 PDF 译文质量）：① 分区——文本项先按基线聚成「行」，行再按行内片段在页面上做递归 XY-cut：用「窄于区域一半」的片段绘制竖向覆盖剖面并容忍少量擦过栏缝的行，挑出最像栏缝的空白带，把跨栏元素（通栏标题、通栏摘要、跨栏图注）整行摘出、其余行按栏边线分派给左右两侧，再对两侧递归；② 顺序——跨栏元素在栏区上方的先行、下方的收尾，其余按栏从左到右，取代原先「x0 ≥ 页宽 49% 即右栏」的死规则；③ 分类——篇名/作者/摘要/关键词的识别改在「分区顺序 + 基线」上推进，边栏页码与刊头行不再插进篇名和作者之间把前导区块截断（此前会把整段摘要判丢，只剩 5 个字符）。同时修正了三处分类误判：章节标题补上 `2.1 标题` 这类两段编号（此前只认 `2.1.1`，`2.1`/`2.4` 全被当成正文并与后一段粘连）；图注只认「编号 + 大写开头」，正文里的 `Fig. 3c and S8…` 不再被当成图注整句拖走；上下标只按「短标记 + 偏离基线」判定，同一行里小一号的机构脚注不再被当成下标而吞掉空格、把正文粘在一起。前一轮的结构修复继续保留：论文首页不再假定为 PDF 第 1 页（前置封面页整页跳过）、删除全部 `---` 分隔线、跨页重复标题去重、期刊噪声行过滤。
  - 公式改为「标注而不还原」：抽取时把整行符号密集的独立公式替换成 `公式（1）` 这样的占位（原文没编号就写作 `公式`），不再把公式原文塞进译文让模型硬译，也不再要求模型输出 LaTeX——插件本身是左右对照，读者直接对原文看公式即可。公式下方解释变量的行（`where F is …`、`here V is …`）按正文处理照常翻译：判定会挡住 `where/here/in which/其中/式中` 等开头的行，避免「带等号的解释句」被当成公式吞掉；多行公式合并成一个占位，编号取同组最后一个带 `(n)` 的行，已带编号的行不会并入上一组。提示词相应改为「占位单独成段原样照抄、不翻译成 equation、不补全内容、不追加解释」。
  - 导出新增 `_debug/` 诊断层（为后续持续优化留证据，常规阅读不受影响）：zip 根目录仍是原来的 `document.pdf`、`translation.md`、`notes.md`、`chat.md` 与各 json，诊断材料全部收在 `_debug/` 子目录里——`diagnostics.md`（自动体检：译/源字符比偏离全文典型值、未译页、空回页、首页缺篇名/摘要、相邻页标题重复、小节编号重复、丢弃行过多、抽取漂移）、`pages-summary.csv`（每页一行的指标表，可直接用表格软件筛）、`layout/pages.jsonl`（每页行级坐标/字号/分区/角色）、`blocks/pages.jsonl`（成段结果与角色）、`compare.md`（逐页原文与译文并列）、`manifest.json`（版本、环境、页数、模型、代码与提示词指纹）、`pipeline.json`（抽取/翻译参数快照）、`pdf-info.json`、`prompt/system.md`。翻译过程另外落两份不可重建的日志：`translation-log.jsonl`（每次模型调用的耗时、字数、重试、分块）与 `events.jsonl`（progress/page/stopped/error 时间线，含停止与恢复）；日志写在档案目录里并保留最近 5000 行，导出时原样搬运。`layout`/`blocks`/`diagnostics` 在导出时用存档 PDF 重新抽取，因此反映当前代码；与旧档案不一致的页会被标成 `source_drift`，正好用来判断某次改动是否带来漂移。`POST /archive/export` 另支持 `debugOnly: true`，只打包 `_debug/`，便于把诊断材料单独发给他人排查。
  - 期刊封面页改为「已完成」并有专用提示：`emptyReason: "cover"` 的页在右侧显示「（期刊封面页，无论文正文，已跳过）」，完整性判断也把它算作已完成，不再被当成漏译页要求补译；中英文文案同时补齐。
- 1.6.0：
  - 「文献库」改为弹出窗口式档案库：点工具栏「文献库」打开居中弹窗（浮动遮罩 + 卡片），逐行列出档案的文件名、页数、笔记数、模型与更新时间，并标出「当前 / 已翻译 / 未翻完（自第 n 页）/ 未翻译」；档案多于一条时可按文件名或模型搜索；每行可直接「打开」「导出」「删除」，删除在行内二次确认（「删除后不可恢复」+「确认删除 / 取消」），不再用浏览器原生 confirm；弹窗支持 Esc、点遮罩、点「关闭」退出，加载与失败都在弹窗内提示，打开档案失败也不再关闭弹窗。原下拉菜单（`.lit-lib-menu` 等样式）已移除，工具栏「导出」「删除档案」仍作用于当前文献。
  - 工具栏新增「停止翻译」：翻译过程中可随时中断，宿主随即中止当前页的模型调用，已译完的页照常写入档案；按钮变为「继续翻译」，点击后从第一处未译完的页接着译，主按钮在此期间暂时让位。宿主新增 `POST /api/literature-translation/translate/cancel`，停止以显式中断实现，客户端断开仍保持「译完并保存」的旧行为；被中断的页不会被当成已完成写入。
  - 导出 zip 增加 `chat.md`：临时对话按「提问 / 回答 + 本地时间」逐条列出，提问若引用过笔记会标出「引用笔记：第 n 条（第 x 页）」，编号与 `notes.md` 对齐；没有对话时写「（无对话记录）」。`chat.json` 仍保留，作为原始数据。
  - 修复打开另一份 PDF 时沿用上一篇滚动位置的问题：原文与译文两栏都回到第 1 页（此前打开 180 页文档会停在文末）。
  - 修复刷新后自动恢复旧档案时不提示译文未完成的问题：改为按已保存的页判断译文是否完整，旧档案里漏翻、译文为空的页会提示「译文未完成，从第 n 页起可继续」，不再显示「已从文献库恢复」；用「选择文件」或「文献库」打开已有档案同样处理。
  - 修复临时对话页码引用的可点击性：改为按**文档总页数**判定，翻译尚未完成时，指向后面页面的引用也会渲染成可点击按钮；点击后原文跳到对应页，该页还没有译文时提示「该页暂无译文可跳转」。
  - 修复在旧于 0.2.3-alpha.3 的 dsh 上插件装好后不出现的问题：客户端入口原先在 `inject` 里硬声明了 `remote.models`，而该服务只在新版 dsh 中存在，声明了却没有人提供，入口会一直停在 `pending (waiting for service: remote.models)`，启动时提示「web boot: 1 entry did not activate」。现改为不声明该服务，模型目录按「`ctx.get('remote.models')` → `remote.models` → `remote.session.modelCatalog()`」逐级兜底，两条接口都不存在时给出明确提示「当前 dsh 版本没有可用的模型目录接口」。
  - 仓库清理：移除根目录下面向手工测试的 `sample.pdf`（文档与 `files` 均未引用，不随包发布）。
- 1.5.0：导出 zip 改为用 Node 内置 zlib 在内存中生成，不再调用系统 python3 / zipfile，目标机器无需安装 Python。临时对话的回答支持页面或段落引用跳转：模型按 `【第 n 页】`、`【第 n 页｜短摘录】` 格式引用（也兼容普通「第 n 页」），点击后左侧原文和右侧译文同时转到对应页，带摘录时短暂标出对应段落。空页与漏翻处理：区分「本页无文本」「文末无关内容已省略」「模型返回空译文」三种情况，模型返回空译文时自动重试一次，仍为空则视为未完成，右侧和导出的 translation.md 写明原因，可「继续翻译」补译，旧档案中已标完成但译文为空的页也会补译。跨页衔接与格式：第 2 页起翻译时附带上一页原文和译文末尾作为衔接参考，篇名只在第 1 页按标题处理，后页重复出现的篇名、摘要或关键词会去掉。原文 PDF 增加放大、缩小和恢复默认比例（默认 120%，范围约 70%–280%），按新比例重新绘制，划词与已有标记按页面比例适配。切换功能卡后回到插件时恢复当前文献、译文和翻译进度；客户端断开或刷新后服务端继续译完剩余页并保存，刷新后自动打开上次文献，若仍在翻译则显示进度。大型 PDF 改为按可视区域懒渲染，远处页面释放，只保留占位与高亮，并优化文字对齐测量和 canvas 像素比上限。
- 1.4.0：全文翻译改为 NDJSON 流式进度（解析 / 第 x/y 页 / 保存）；失败或连接中断时保留并写入已译页面，可从断点继续；顶部状态、开始按钮与右侧空白区显示更完整的进度，且失败原因不再被「可以开始翻译」覆盖。另含尚未单独发版的思考开关与思考档位控件（翻译 / 对话可分别开关思考并选择档位）。
- 1.3.0：右侧译文改为按 Markdown 渲染（标题、段落、列表、图注/表注等）；翻译提示词固定为稳定的 Markdown 输出约定，并对真实期刊 PDF 的抽取文本做轻度清理（断词连接、多余空白、明显竖排装饰噪声）。
- 1.2.0：顶部工具栏的模型选择拆分为「翻译模型」「对话单独使用」开关和「对话模型」。开关默认关闭，关闭时对话模型下拉不可选，临时对话使用翻译模型；打开后临时对话使用所选对话模型。开关与对话模型选择保存在浏览器 localStorage（键 `dsh-literature-translation:chat-model-prefs`），不写入文献档案。

更细的行为说明见 [`docs/DETAIL.md`](docs/DETAIL.md)。

## 兼容性

- `engines.dsh`：`>=0.2.0 <0.5.0`。上界从 `<0.4.0` 放宽，使正式版 dsh 0.4.0 仍在声明范围内；0.4.0-alpha.1 仍接受客户端的点号关联服务键名，因此暂不改成冒号写法，以免旧版 dsh 无法识别。1.1.1 在 dsh `0.3.0-alpha.1` 上验证；旧版接口保留为后备，但未在 `0.2.2-rc.5` 上重新测试（0.3.0-alpha.1 为 npm `alpha` 标签；`latest` 标签仍为 0.2.2-rc.5）。
- 1.1.1 适配：dsh 0.2.3-alpha.3 起模型目录从 `remote.session.modelCatalog()` 移到 `remote.models.catalog()`，插件优先使用新接口、旧接口作后备。
- 1.6.0 修复：`remote.models` 不再写进客户端 `inject`。cordis 的 `inject` 没有任何「可选服务」写法（数组或“服务名 → 拦截配置”的对象形式都算必需要求），声明了没有提供方的服务会让入口永久 pending；因此该命名空间改为运行时用 `ctx.get('remote.models')` 取值。装好后侧边栏不出现、启动日志里出现 `pending (waiting for service: remote.models)` 的情况即由此修复。
- 1.1.1 修复：PDF 渲染容器内原本有 React 管理的「渲染中」占位节点，pdf.js 清空容器后 React 卸载时报 `removeChild` 错误并使面板空白；现将占位节点移到容器之外。
