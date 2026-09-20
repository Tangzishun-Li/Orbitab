# 轨道文本 · R1 首页美化迭代（rail spec）

> 本文件是 oribtab 板 R1 波次所有子卡的**权威对接规范**。子卡 body 只写「必读本文件第 X 节 + 我的文件清单 + 我的验收」，细节一律以本文为准。
> 正文修订权归编排者与 INTEG；执行卡只许在文末「轨道更新日志」**追加**日志行。

## 1. 规模红线（禁用技术清单）

- **禁止**改动 `extension/background.js`、`ext-*.js` 的同步策略逻辑（收藏夹=唯一数据源、只增不删、墓碑机制是用户定稿，碰了就是事故）。
- **禁止**引入任何 npm 依赖 / 构建工具链变更（repo 保持零依赖，`node build-inline.js` + `node build-extension.js` 必须始终可用）。
- **禁止**删除或重命名既有全局函数（`addBookmark`/`deleteBookmark`/`renderFolder` 等），只许新增或在函数体内改实现。
- 每张执行卡改动 ≤ 3 个文件（见第 3 节所有权表，超界=违规）。
- 视觉基准：用户偏好「 airy 卡片网格、白底圆角分组容器、单层卡片、名称左+标签右、大字号价格区、▲▼」的通透风格；**厌恶列表/表格型排名布局与大空占位盒**。参考「小新同学」新标签页：缩略图在上、文字在下。

## 2. 环境事实

- 仓库根：`D:\hermes-codespaces\orbitab`（Windows，bash=MSYS git-bash，路径写 `C:/...` 或相对路径，别用 `/c/...` 传给原生工具）。
- 单文件应用：`star-reader.html`（~19.5k 行）是唯一源码；`node build-extension.js` 抽取为 `extension/js/*.js + newtab.html`（CSP 外链版）。
- 模块管线：`modules/*.js` 是模块源码，`node build-inline.js` 把它们注入回 `star-reader.html`（幂等 strip+reinject）；**build 后必须再跑 build-extension**。两个脚本都已验证可用（2026-08-24，basePath 已修复为 `__dirname`）。
- Node 可用（v22+）；无 sqlite3 CLI（用 python 内置 sqlite3 模块）；无测试框架——验收用 `node --check` + 构建 + 手工冒烟。
- 基线提交：`1f303a3`（首页分区布局已合入 main）。开工前 `git log --oneline -3` 核对。

## 3. 目录所有权表（R1 波次；规则=只写自己名下文件，别人文件一律只读）

| 属主卡 | 可写文件 | 说明 |
|---|---|---|
| R1-A 视觉 | `modules/extensions.css`（只在文件末尾追加） | 新样式全部走注入块（build-inline 会把它注进 star-reader.html 的 `<style>` 末尾，同优先级下天然覆盖基础样式）；**不要直接改 star-reader.html** |
| R1-B 缩略图 | `modules/thumbnail-service.js`（新建）、`docs/调研-缩略图服务.md`（新建） | 纯 spike + 服务骨架；接线由后续轮做 |
| R1-C 健壮性 | `star-reader.html`（仅限主逻辑 `<script>` 块，即含 `renderFolder/renderGrid/openFolder` 的那块） | 不碰 `<style>`、不碰其他 script 块、不碰 modules/ |
| R1-INTEG | `build-inline.js`（如需把新模块加进注入清单）、全部合并操作、`star-reader.html`+`extension/*`（仅构建产物再生） | 接线 bug 可修，修后在被修卡 comment 注明 |

共享文件冲突预判：`star-reader.html` 只有 C 一个写入者；`extensions.css` 只有 A 一个写入者；B 全是新文件 → **合并应零冲突**。若出现冲突说明有人越权，回滚越权方。

### R2 波次所有权表（2026-08-24 R2 编排者定稿）

| 属主卡 | 可写文件 | 说明 |
|---|---|---|
| R2-A 接线+形态 | `modules/thumbnail-service.js`、`star-reader.html`（仅主逻辑 script 块）、`modules/extensions.css`（仅末尾追加） | 接线与卡片形态一体交付，3 文件顶格 |
| R2-B 扩展侧 | `extension/manifest.json` | permissions 增 `"favicon"`；冒烟记录写卡 comment，不建新文件 |
| R2-INTEG | `build-inline.js`（如需）、全部合并操作、`star-reader.html`+`extension/*`（仅构建产物再生） | 同 R1 惯例 |

R2 共享文件预判：`star-reader.html` 仅 R2-A 写；`extensions.css` 仅 R2-A 追加；`manifest.json` 仅 R2-B 写 → 合并应零冲突。

### R3 波次所有权表（2026-08-24 R3 编排者定稿）

| 属主卡 | 可写文件 | 说明 |
|---|---|---|
| R3-A 密度+折叠 | `star-reader.html`（仅主逻辑 script 块）、`modules/extensions.css`（仅末尾追加） | 密度切换与分区折叠同占这两个文件，故一体交付防双写冲突 |
| R3-B 扩展冒烟 | `docs/冒烟-扩展真浏览器.md`（新建）、`extension/manifest.json`（如需小修） | 只冒烟+记录；star-reader.html 源码级 bug 只写进冒烟文档留下一轮，不得改源码 |
| R3-INTEG | `build-inline.js`（如需）、全部合并操作、`star-reader.html`+`extension/*`（仅构建产物再生） | 同惯例 |

R3 共享文件预判：两执行卡文件集零重叠 → 合并应零冲突。

### R4 波次所有权表（2026-08-25 R4 编排者定稿）

| 属主卡 | 可写文件 | 说明 |
|---|---|---|
| R4-A Most Star 对齐 | `star-reader.html`（仅主逻辑 script 块）、`modules/extensions.css`（仅末尾追加） | star 视图对齐 .fsec 分区容器+密度联动；契约钩子（.bm/[data-fav]/data-openf）不得移除 |
| R4-B 暗色主题核查 | `star-reader.html`（仅 `<style>` 内既有 [data-skin] 变量块）、`modules/extensions.css`（仅末尾追加） | 7 款皮肤逐一核查 R1-R3 新样式观感，修变量不改布局结构 |
| R4-C README 更新 | `README.md`（唯一写入者） | 补 R1-R3 新能力描述与截图占位；不碰代码文件 |
| R4-INTEG | `build-inline.js`（如需）、全部合并操作、`star-reader.html`+`extension/*`（仅构建产物再生） | 同惯例 |

R4 共享文件预判：`extensions.css` 是 A/B 双追加点——**约定 A 先 B 后按合并序自然排队，冲突仅限 EOF 追加行，双方保留即可**；`star-reader.html` A 写主逻辑、B 写 style 块，区块不相交 → 合并应近零冲突。

### R5 波次所有权表（2026-08-25 R5 编排者定稿）

| 属主卡 | 可写文件 | 说明 |
|---|---|---|
| R5-B README 截图 | `README.md`（唯一写入者）、`screenshots/block8-01-main.png`（仅替换该文件） | headless Edge 截新主界面图替换旧图；不碰代码文件 |
| R5-A smart 视图对齐 | `star-reader.html`（仅主逻辑 script 块）、`modules/extensions.css`（仅末尾追加） | recent/全部书签/搜索结果/归档区对齐 .fsec 分区容器+密度 gridCls+折叠；契约钩子（.bm/[data-fav]/data-openf/.fcard[data-fid]）不得移除 |
| R5-INTEG | `build-inline.js`（如需）、全部合并操作、`star-reader.html`+`extension/*`（仅构建产物再生） | 同惯例 |

R5 共享文件预判：两执行卡文件集零重叠（B 只动 README+截图 png）→ 合并应零冲突。

### R6 波次所有权表（2026-08-25 R6 编排者定稿）

| 属主卡 | 可写文件 | 说明 |
|---|---|---|
| R6-A 快捷键接线 | `star-reader.html`（仅主逻辑 script 块）、`modules/extensions.css`（仅末尾追加）、`modules/keyboard-nav.js`（如需小修） | KeyboardNav.init 接线+__sr_* 桥接实现+设置项开关一体交付；契约钩子（.bm/[data-fav]/data-openf/.fcard[data-fid]/[data-rall]）不得移除；既有 ⌘K/j,k/Enter/Esc 处理器不得移除须共存 |
| R6-INTEG | `build-inline.js`（如需）、全部合并操作、`star-reader.html`+`extension/*`（仅构建产物再生） | 同惯例 |

R6 共享文件预判：仅一张执行卡独占写入 → 合并应零冲突。

### R7 波次所有权表（2026-08-25 R7 编排者定稿）

| 属主卡 | 可写文件 | 说明 |
|---|---|---|
| R7-A 性能批转正 | `star-reader.html`（仅主逻辑 script 块）、`extension/js/ext-bridge.js`（**仅限 `__srMirror` 写路径性能**；同步策略语义=只增改不删/墓碑机制一字不动，此为 §1 红线的显式豁免边界）、`docs/perf-audit-2026-08-24.md`（状态列更新） | wip/perf-persist-starfield-20260824(c7feb47) 七项修复变基转正；变基时构建产物（extension/js/base.js、newtab.html）以 main 版本为准丢弃，由 INTEG 再生 |
| R7-B README 键盘补录 | `README.md`（唯一写入者） | 核心能力清单补键盘导航条目（R6-A 已交付能力零记载）；不碰代码与截图 |
| R7-INTEG | `build-inline.js`（如需）、全部合并操作、`star-reader.html`+`extension/*`（仅构建产物再生） | 同惯例 |

R7 共享文件预判：两执行卡文件集零重叠 → 合并应零冲突。

### R8 波次所有权表（2026-08-25 R8 编排者定稿）

| 属主卡 | 可写文件 | 说明 |
|---|---|---|
| R8-A 列表视图卡片化 | `star-reader.html`（仅主逻辑 script 块 `rowHTML` 及其直连小函数）、`modules/extensions.css`（仅末尾追加） | list 视觉形态对齐 airy 卡片语言；viewMode 行为不变红线（:4894 注释「列表视图除外」）；契约钩子与信息元素不得移除（详见 §7 第 10 项约束） |
| R8-INTEG | `build-inline.js`（如需）、全部合并操作、`star-reader.html`+`extension/*`（仅构建产物再生） | 同惯例 |

R8 共享文件预判：仅一张执行卡独占写入 → 合并应零冲突。

## 4. API 契约（冻结到字段级）

### 4.1 ThumbnailService（R1-B 交付，后续轮消费）

```js
window.ThumbnailService = {
  /** @returns Promise<{thumb: string|null, source: 'cache'|'favicon'|'screenshot'|null}> thumb 为 dataURL 或 objectURL */
  get(url),
  /** 批量预热，内部去重+限流 */
  prefetch(urls),
  /** 清空缓存（LRU 超 500 条自动淘汰，TTL 7 天） */
  clear()
};
```

- localStorage 键前缀 `sr_thumb_`；值 JSON `{t:时间戳, d:dataURL}`。
- 模块必须能在**纯 file:// 无后端环境**降级工作（拿不到截图就回落 favicon，再回落 null——调用方渲染首字母色块）。
- 若调研结论是「本地无法拿到真实截图、必须 NAS/Docker 服务端渲染」（docker/server.js 已有服务雏形可评估），则交付：调研文档 + 按 above 契约实现的 favicon 层骨架 + 文档写明服务端方案草案。**不许**在本轮引入网络请求阻塞渲染路径。

### 4.1b 截图插槽契约（2026-08-24 R2 编排者定稿；R2-A 消费）

调研结论（docs/调研-缩略图服务.md）：真实截图唯一可行路径 = NAS puppeteer 服务端渲染，**其部署属 §8 决策门待用户拍板**。客户端侧按「配置了才生效」实现休眠插槽：

```js
// modules/thumbnail-service.js 内 fetchScreenshot(url)：
var base = ((settings.healthCheck||{}).nasUrl) || ((settings.sync||{}).nas||{}).url || '';
if (!base) return Promise.resolve(null);            // 未配置 → 插槽静默跳过
fetch(base.replace(/\/+$/,'') + '/api/screenshot?url=' + encodeURIComponent(url),
      { headers: apiKey ? {Authorization:'Bearer '+apiKey} : {} })   // apiKey=settings.sync.nas.apiKey
  .then(r => r.ok ? r.blob() : null).then(blob => blob ? blobToDataURL(blob) : null);
```

- 截图层**只在 prefetch 队列里启用**，绝不进 `get()` 同步路径——首屏渲染零阻塞。
- 未配置 NAS / 离线 / 失败 → 静默降级 favicon 层，行为与 R1 基线完全一致（零行为变化红线）。
- 服务端部署、批量端点、jpeg 降质优化均**不在本轮范围**（§8 决策门挂账）。

### 4.2 渲染契约（现有，勿破坏）

- 首页分区结构：`.fsec` > `.fsec-head.fcard[data-fid]`（拖放/右键/⋯菜单靠 `.fcard[data-fid]` 契约）+ `.fsec-grid#grid` 内 `.bm` 卡片。
- 收藏夹栏分区置顶（`.fsec-root`），空文件夹显示 `.fsec-empty`，只有子文件夹的目录折叠进尾部「子文件夹」区。
- 书签卡片类名 `.bm`、星标 `[data-fav]`、打开委托 `[data-openf]` —— A 的样式改造只能增类/改观感，**不得移除这些钩子**。

## 5. 验收总则（里程碑式测试）

- 执行卡自证：改动语法检查（HTML 里的 script 块抽出后 `node --check`）+ 自己文件的职责范围内自查 + 完成时 kanban_complete 附 1-3 句轨迹 comment（从哪发现→为什么→有什么用）。
- **执行卡不跑构建**（build 是 INTEG 单一写入者职责，避免产物冲突）。
- INTEG 收口 = 里程碑门禁：① `node build-inline.js && node build-extension.js` 双绿 ② `git grep -n '<<<<<<<\|>>>>>>>'` 清零 ③ GUARD OK ④ 冒烟：file:// 打开 star-reader.html 无 console error（可用 node 简单断言关键函数存在）⑤ 通过后在 main 打 tag `r1-integrated` 并 comment 里程碑清单。
- 视觉验收由编排者在收口后用浏览器截图评审（不阻塞工人）。

## 6. 迭代节奏与轮次记录

- 节奏：一波 = 执行卡并行 → INTEG 收口合并 → 下一轮编排者接棒。目标每小时级一轮，连夜跑，不设轮数上限。
- 每轮收口后：INTEG 在本文件文末追加「轨道更新日志」行（轮次/合并了什么/遗留），下一轮编排者必读。
- 少审批原则：决策门挂账到第 8 节，不阻塞工人；只有破坏性操作才需要等用户。

## 7. 已登记候选（后续轮选题池，按优先级）

1. ~~【接线】ThumbnailService 接入书签卡渲染~~ —— R2-A 已消费（6d4eb6b，favicon 层+卡片形态；截图插槽按 §4.1b 休眠）。
2. 【密度】紧凑/舒适两档密度切换（记住偏好），分区头可折叠。—— **R3 主线**（grep 取证：viewMode 仅 grid/thumb 卡片形态切换 star-reader.html:6430；首页 .fsec-head 无折叠逻辑，collapsed 表仅侧栏树在用 :5430/6152）。
3. 【扩展侧】extension/newtab.html 在真实浏览器加载冒烟（manifest/icons 一致性核对）。—— **R3 副线**（R2-B 仅 node 层 manifest 核对，真机 Chrome 加载未做）。
4. ~~【视觉】分区头色点用文件夹色、hover 微动效~~ —— R1-A 已消费：色点按 dotHue 渐变（star-reader.html:5529）、hover scale/背景/入场动画+reduced-motion 全套（extensions.css:2114-2144）。剩余「暗色主题核查」小额项并入后续轮。—— **R4-B 已消费**（7 款 data-skin 跨皮肤核查+修复，见 §3 R4 表）。
5. ~~【Most Star】最近常用区对齐新视觉语言。（grep：仅 :4774/:5416 文案与导航项，「榜单」本体未对齐 R1 视觉语言）~~ —— **R4-A 主线已消费**（renderSmart star 分支仍走通用 headHTML+cardsHTML 平铺，无 .fsec 分区容器、无密度联动）。
6. ~~【文档】README 截图与功能描述更新。~~ —— **R4-C 已消费**（核心能力清单零处提及缩略图/密度/折叠，补 R1-R3 新能力）。
7. 【视觉】smart 视图平铺区对齐 .fsec 新视觉语言。—— **R5 主线已消费**（R5-A 交付 smart:recent/all/search:<key>/archive 四区 .fsec 分区容器+密度 gridCls+折叠，INTEG 冒烟 25/25 并修复 rall 截胡 bug）。
8. 【交互】modules/keyboard-nav.js 快捷键系统接线启用。—— **R6 主线**（grep 取证：KeyboardNav 定义并 global 导出 keyboard-nav.js:211、随 build-inline 注入 star-reader.html:15427，但 init() 全库零调用（唯一 .init() 调用是 ThemeEngine :15093）；其 16 个 __sr_* 桥接钩子全库零定义（star-reader.html:6904 注释明言「window.__sr_* 全局均未接线」）；内联帮助承诺的「设置中可启用/关闭」开关不存在（settings.ui 仅 viewMode/collapsed/density :5371-5438）；⌘K 命令面板已有但无 > 前缀命令路由 getCmdActions :8922 仅纯文本过滤；zen-mode CSS 已备 :9350 无任何触发器）。
9.【性能】插件卡顿专项体检七项修复批转正。—— **R7 主线已消费**（grep 取证：用户 2026-08-24 反馈「浏览器插件里感觉性能不太好，有点卡」，体检报告 docs/perf-audit-2026-08-24.md 七项病灶全数修复但未过门禁，被 R6-INTEG 按 R3 先例收纳至 wip/perf-persist-starfield-20260824(c7feb47) 挂起；修复点=starfield 30fps 钳制+隐藏暂停、__srMirror 500ms 在途合并+pagehide 兜底冲刷、搜索 ~140ms 防抖、缩略图回填 rAF/idle 合并、persistSoon 800ms 合并窗口、落地页视差 querySelector 缓存、renderMain 重复声明清理——ext-bridge.js 仅动 __srMirror 写路径，只增改不删同步语义零触碰）。
10.【视觉】列表视图卡片化——viewMode=list 的九列表格形态是全应用最后一处「列表/表格型布局」，与用户审美红线正面冲突。—— **R8 主线**（grep 取证：`.row` 九列定宽 grid star-reader.html:346「26px 30px minmax(0,1.6fr)…66px」+ `rowHTML` :6387 直出 `<div class="row bm">`；四处调用 :6042/:6079/:6134/:6282 全部 `vm==='list'?rowHTML(...)` 三元直连，无其他渲染路径；R1-R7 所有轮次只改造了 grid/thumb 形态，`.row` 样式零改动——extensions.css 全文仅 4 处 `.list-view` 网格间距选择器，无一行 row 视觉规则）。约束=①viewMode 行为不变红线（:4894 注释「列表视图除外」）②契约钩子 .bm/[data-fav]/data-openf/data-ck/data-star/data-restore/.card-check/.favi 不得移除③信息元素保留（星标★/备注✎/健康点/host/路径/visits/活力/日期）④只许增类改观感，不得破坏密度档与折叠联动。

## 8. 决策门（挂账，需用户确认，勿自行推进）

- （暂无。若后续轮想动「删除=本地墓碑」同步策略或引入 npm 依赖，先挂到这里等用户。）
- 【挂账 2026-08-24 R2】**NAS 截图服务端部署**：调研结论=真实页面截图唯一可行路径是 NAS Docker puppeteer 服务（`docker/server.js` 管线已存在，`GET /api/screenshot?url=`）。客户端已按休眠插槽实现（配置了才生效），但**服务端不部署则永远只有 favicon 兜底图**。待用户拍板：是否在 NAS 上部署该容器、是否加批量端点/降质优化。拍板前所有卡不得改动 docker/server.js 的部署形态。

## 9. 已排除候选（防重复分发，带证据）

- 「首页大空盒子文件夹卡改分区布局」：已完成，main `1f303a3`（star-reader.html:329 起 `.fsec-*` 样式 + :5330 `renderFolder`）。勿重开。
- 「build-inline.js 硬编码旧路径 D:\Codespace\orbitab」：已修复（`__dirname`），同上提交。勿重开。
- 「缩略图/截图能力现状」：`grep -in 'thumbnail\|screenshot\|capture'` 仅命中 favicon 逻辑（star-reader.html bmCard 渲染处），无真实截图服务 → 这正是 R1-B 要调研填的空白。

---
## 轨道更新日志（只许追加）
- 2026-08-24 编排者建轨：R1 波次开卡 A(视觉)/B(缩略图spike)/C(健壮性) + INTEG + NEXT-R2，基线 1f303a3。
- 2026-08-24 R1-INTEG 收口：按 C(821cfb3 健壮性三连)→A(9496cf1 视觉深化112行)→B(e5a735c ThumbnailService骨架+调研文档) 三分支零冲突并入 main；thumbnail-service.js 已入 build-inline 注入清单（18 模块块）；门禁全过——双构建绿+GUARD OK、代码文件冲突标记清零、file:// 冒烟 8/8（ThumbnailService 定义/.fsec 契约钩子/renderFolder/addBookmark/deleteBookmarks 全在），tag `r1-integrated`。star-reader.html 886449→927851 B、extensions.css +112 行、extension/newtab.html 再生 240KB。遗留：缩略图接线未做（R2 头号候选）；B 的 NAS 服务端方案属 §8 决策门待用户拍板；视觉验收截图归编排者。
- 2026-08-24 R2 编排者接棒：核对 main=5a17ebb 含 r1-integrated tag；板上无并行编排者（t_f64f4ced 名义续链卡已 no-op 让位）。R2 主线判定=「ThumbnailService 接入书签卡渲染」，依据 R1-B 调研结论拆两半：favicon 兜底接线+卡片形态本轮做；NAS 服务端部署挂 §8 决策门，客户端截图插槽按「配置了才生效」休眠实现（§4.1b 契约）。所有权表换 R2 届：R2-A 接线+形态（thumbnail-service.js/star-reader.html 主逻辑/extensions.css EOF）、R2-B 扩展侧（manifest.json +favicon 权限）。开卡 R2-A(fl-style)/R2-B(fl-workbench)/R2-INTEG(fl-integ)/NEXT-R3(t_5408ddb8 门禁续链)。
- 2026-08-24 R2-INTEG 收口：按 A(6d4eb6b 缩略图接线+卡片形态)→B(4b46583 manifest+favicon 权限) 零冲突并入 main；门禁全过——双构建绿+GUARD OK（0 assignments）、代码文件冲突标记清零、file:// 冒烟 16/16（休眠语义：未配置 NAS 时 get()/prefetch 零 fetch；配置后 get() 同步路径仍零截图请求且不等待；prefetch 队列去重+Bearer 鉴权+缓存回填；data-fav/thumbCardHTML/wireThumbBackfill 契约钩子全在；extension/js 22 文件 node --check 绿）、manifest JSON 合法仅 +favicon。tag `r2-integrated`。遗留：NAS 截图服务端部署仍挂 §8 决策门（不部署则只有 favicon 兜底）；视觉验收截图归编排者；候选池【密度切换】【扩展侧真浏览器冒烟】【分区头色点+hover】待 R3 编排者定夺。
- 2026-08-24 R3 编排者接棒：核对 main=932ed03 含 r2-integrated tag、板上无并行编排者。候选池取证后定盘——主线=【密度】紧凑/舒适两档密度切换+分区头可折叠（真空白，见 §7 取证）；副线=【扩展侧】newtab 真浏览器冒烟；色点/hover 判已消费勾销（R1-A 交付）。所有权表换 R3 届：R3-A 密度+折叠一体交付（star-reader.html 主逻辑/extensions.css EOF）、R3-B 扩展冒烟（新冒烟文档/manifest 小修权）。开卡 R3-A(fl-style)/R3-B(fl-workbench)/R3-INTEG(fl-integ)/NEXT-R4 门禁续链。

- 2026-08-24 R2 hotfix（缩略图回归）：用户报多设备缩略图全部不显示。取证=R2-A(6d4eb6b) 删掉了 thumbCardHTML 的 b.icon 大图背景层（thumb-bg），仅剩 42px favicon 小角标，观感=「缩略图没了」；另发现 wireThumbBackfill 以书签 id 永久去重，卡片重渲染换新 DOM 后永不回填。修复三处——①star-reader.html 恢复 thumb-bg 层（data-bgfallback 兜底链原样）；②wireThumbBackfill 去重键改 DOM 元素+isConnected 清理，favicon 回填加 .is-fav 类；③extensions.css E 节 .is-fav 居中 contain 形态（64px favicon 全幅拉伸必糊）。门禁：双构建绿+GUARD OK、extension/js 22 文件 node --check 绿、冲突标记 0、headless 冒烟 seed 数据 cards14/thumbBg7/favi14/wired14、重渲染后 oldElReleased=true 新元素重接正常。遗留：file:// 下 s2 favicon 被网络挡→letterTile 兜底属预期；真机扩展 _favicon 层未验（R3 副线）。
- 2026-08-24 R2 hotfix-2（缩略图数据丢失+无手动添加入口）：用户报测试过程缩略图数据被删光且无法自行添加。取证三根因：①takeSnapshot 永久剥离 icon 字段而 restoreSnapshot 的补偿只从「当前库」找——当前库 icon 已空时回滚即永久丢失（headless 复现成立）；②编辑抽屉根本没有图标字段，用户无任何手动设置入口；③icon 无类型防线。修复四处——takeSnapshot 不再剥 icon；restoreSnapshot 补偿升三级来源（当前库→快照自身→空）；repairData 归一化 typeof icon==='string'；抽屉新增 dwIcon 图标字段+保存时 ThumbnailService.clear(url) 定点失效该站点正负缓存（clear 支持 url/host 定点，无参全量清语义不变）。门禁：双构建绿+GUARD OK、headless 冒烟事故链回滚恢复/定点清理/抽屉存图标/扩展版启动全过、hotfix-1 的 thumb-bg/is-fav/_thumbWired 改动幸存核验。遗留：用户已被抹掉的 icon 数据无法凭空再生（旧快照本就无 icon）——扩展环境下次渲染起由本地 _favicon 层自动回填兜底，特殊站点用新 dwIcon 入口手动贴图。
- 2026-08-24 R3-A 交付（本会话直做，趁 token 免费窗口）：密度两档 ui.density(cozy/compact) 持久化+工具栏 densitySeg 分段控件；首页分区头 caret 折叠复用 collapsed 表（sec: 前缀防侧栏树串键），折叠不渲染网格本体省 DOM；顺手加固 loadAll——idbGet 失败 catch 降级空库继续启动（headless file:// 实测 IDB Internal error 会断整个 init 链白屏）。同提交并入并行会话 hotfix-2（快照剥 icon/回滚补偿/dwIcon 字段/clear(url) 定点失效，见上一行 hotfix 记录与提交 8f27d6a 说明）。冒烟：密度切换+折叠状态刷新后保留、IDB 降级启动正常。R3-B 静态半场完成（docs/冒烟-扩展真浏览器.md），真机加载留持卡人。候选池【密度】消费勾销。
- 2026-08-24 R3-INTEG 收口：按 A(718cddf 密度两档+全分区折叠+aria 状态机)→B(dc2ab73 扩展真浏览器冒烟全量档) 并入 main。调和：并行会话曾直推 main 简化版 R3-A+hotfix 链——合并摘其密度/折叠实现（caret 重渲染式+data-den 段控+静态标记），hotfix 成果全保留（thumb-bg/is-fav/_thumbWired 元素级去重/dwIcon/快照 icon 三级补偿/clear(url)/IDB 降级）；B add/add 冲突以持卡人 376 行全量档替换占位档。门禁：双构建绿+GUARD OK（幂等复跑零增量）、冲突标记清零、extension/js 22+1 node --check 绿、file:// 真浏览器冒烟 PASS（headless Edge 151+idbPut 种库：密度 compact 切换/持久化、折叠 aria+显隐+刷新保留、0 console error）。收口修两处：①R3-A 启动尾巴被历史遗留双 init 块死区吞掉（报表模板裸 </script> 截断 script0），移入存活 init（c5df48a）；②折叠显隐被 #grid ID 选择器压制，补 !important（630098c）；产物再生 4a70b17。main fast-forward+tag r3-integrated。遗留：候选池【Most Star 对齐】【暗色主题核查】【README 更新】待 R4。
- 2026-08-25 R4 编排者接棒：核对 main=3e3370d 含 r3-integrated tag；板上仅本卡 running 无并行编排者（run24 崩溃后 run25 重启接手）。候选池三项 grep 取证全为真空白——主线=【Most Star 对齐】renderSmart star 分支仍走通用 headHTML(:5700)+cardsHTML 平铺(:5818)无 .fsec 容器与密度联动；副线=【暗色主题核查】7 款 data-skin 皮肤(:846-1339)从未核查 R1-R3 新样式观感；【README 更新】核心能力清单零处提及缩略图/密度/折叠。所有权表换 R4 届：R4-A Most Star 对齐（star-reader.html 主逻辑/extensions.css EOF）、R4-B 皮肤核查（star-reader.html style 变量块/extensions.css EOF）、R4-C README 更新（README.md 独占）。开卡 R4-A(fl-style)/R4-B(fl-arch)/R4-C(fl-workbench)/R4-INTEG(fl-integ)/NEXT-R5 门禁续链。
- 2026-08-25 R4-B 交付（暗色主题跨皮肤核查修复）：取证=THEMES 注册表(theme-engine.js 内联注入)每款皮肤 token 全齐（脚本 diff 114 消费 token×12 皮肤），R1-R3 追加块全走 var()——真缺口是①静态 [data-skin] 兜底块仅旧核心变量，引擎未跑时卡片/抽屉/浮层回落 :root 星轨深蓝（浅皮看不清），②基础层三处硬编码深蓝（.thumb-media::after 蒙版/.card-check 底/#grid.thumb-view .card-rank 玻璃）引擎换肤不覆盖、浅皮呈深蓝污渍，③letterTile 内联 fallback 72% 在浅皮白字不可读，④hc 的 chevron/⋯(#808080≈3:1) 低于无障碍线。修复=star-reader.html style 块按注册表同值补 7 款皮肤 R1 层兜底块（+258 行，生成器产出零转录）；extensions.css EOF 追加块把三处硬编码 token 化（color-mix 派生自 --bg0/--panel，暗皮近似原值浅皮自动变净）+浅皮 .lt 兜底亮度翻 36%+hc 可读性四强化。验收=19 script 块抽出 node --check 全绿、style 块括号平衡、headless Edge(151) file:// 真浏览器：墨夜/高对比度两暗皮「引擎态 vs 兜底态(内联清空)」24 token 逐项相等、bm=14/fsec=3/densitySeg 在、0 console error、极光浅皮 veil/check 计算值随主题变色、hc chev/⋯ 提至 #e0e0e0、三皮截图目检无深蓝残留（证据 %TEMP%/r4b_evid/）。注：执行卡按 §5 不跑构建，star-reader.html 内注入块由 INTEG 收口时再生。遗留：jike/neon/ocean 三款未上线皮肤同享注册表值无需处理；custom 皮肤动态生成不受影响。
- 2026-08-25 R4-INTEG 收口：按 A(7463974 Most Star .fsec 对齐)→B(b9bac49 7 款皮肤兜底变量块+token 化)→C(226b1a4 README 对齐) 序并入 main；extensions.css EOF 双追加冲突按约定双方保留（A 金色补规则+B 跨皮肤收尾块）。门禁全过——①双构建绿+GUARD OK（0 assignments），并修复 build-inline.js strip 不回收注入包装换行的历史遗留幂等缺陷（每轮构建净增 ~21 空行、main 基线同样中招非 R4 引入；修复后完整构建复跑两轮产物字节级一致）；②代码文件冲突标记清零；③extension/js 22 文件 node --check 绿+manifest JSON 合法；④headless Edge(151) file:// 真浏览器冒烟 31/31——star 新形态（.fsec-head[smart:star]+密度 gridCls+金色 token 联动）、密度两档+持久化、折叠显隐+aria+刷新保留、跨皮肤引擎切换（aurora/ink-night/hc）+浅皮 --tile-l:36% 翻转+hc chevron #e0e0e0+thumb-media 蒙版 token 化、皮肤/密度/折叠刷新持久化全链路、0 console error，墨夜紧凑+极光舒适截图目检无破损；产物再生 star-reader.html 962KB/newtab 258KB。main fast-forward 至收口线+tag r4-integrated。遗留：NAS 截图服务端部署仍挂 §8 决策门；README 主截图 block8-01 为 R1 前旧界面（R4-C 占位说明，新截图归后续编排者）；候选池待 R5 编排者盘点。
- 2026-08-25 R5 编排者接棒：核对 main=467d98d 含 r4-integrated tag（origin 已同步推送）；板上仅本卡 running 无并行编排者。候选池 §7 六项全被 R1-R4 消费清空，按卡规代码 grep 取证挖新空白并登记第 7 项——主线=【smart 视图平铺区对齐】R4-A 注释自留欠账「recent/all 保持通用平铺形态不变」(:6002)：recent/全部书签 headHTML+cardsHTML 平铺无 .fsec 容器/密度联动/折叠，搜索结果与归档区同样平铺；副线=【README 主截图替换】R4-INTEG 遗留移交：block8-01-main.png 为 R1 前旧界面，headless Edge 重截。已排除候选：书签内搜索/命令面板（cmdInput :5185+⌘K 已有）、导入导出（Netscape+JSON 双格式 parseNetscape :5659/exportNetscape :5719 已有）、仪表盘列表化风险（dashboard-grid 卡片网格已有）、次级视图跨皮肤核查（文学层 lit-empty 等全 token 化 :4588-4606 无硬编码）。所有权表换 R5 届：R5-A smart 视图对齐（star-reader.html 主逻辑/extensions.css EOF）、R5-B README 截图（README.md/screenshots/block8-01-main.png 独占）。开卡 R5-A(fl-style)/R5-B(fl-workbench)/R5-INTEG(fl-integ)/NEXT-R6 门禁续链。
- 2026-08-25 R5-INTEG 收口：按 A(3f52da0 smart 四区 .fsec 分区容器)→B(9bc714f README 主截图替换) 零文件重叠并入 main；构建再生落位 R5-A 追加 CSS 块（双绿+GUARD OK 0 assignments、幂等复跑零增量、extension/js 22 文件 node --check 绿、manifest JSON 合法）；门禁④ headless Edge(151) file:// 真浏览器冒烟 25/25——smart:recent/all/search:<key>/archive 四区容器与 seckey 命名、搜索关键字 esc 注入防护（img 节点不落地）、归档区 rall「全部恢复」全链路+空态、密度两档持久化+thumb 模式 [data-fav] 契约、折叠显隐/aria/刷新保留、0 console error；**冒烟抓出真 bug 并当场修复**：点击委托折叠分支(star-reader.html:6690)先于 data-rall 分支消费且仅排除 [data-fmore]，rall 芯片在分区头内被截胡成折叠切换，修复=折叠排除条件补 !t.closest('[data-rall]')（92e1439），探针验证 restore 执行且 collapsed 存储零污染；坑：冒烟复跑必须换全新 user-data-dir，残留 profile 的 sec:smart:archive 折叠键会伪装成回归假失败。tag r5-integrated @ e9810dc，证据 %TEMP%/r5integ_evid/。遗留：视觉验收截图归编排者；候选池清空待 R6 编排者 grep 取证。
- 2026-08-25 R6 编排者接棒：核对 main=87d3cd3 含 r5-integrated tag（origin 已同步）；板上仅本卡 running 无并行编排者。候选池 §7 七项全被 R1-R5 消费清空，按卡规代码 grep 取证登记第 8 项——主线=【快捷键接线】modules/keyboard-nav.js 完整实现（分发器+帮助面板+16 个 __sr_* 桥接钩子）随构建注入却整体休眠：init() 全库零调用、__sr_* 零定义（:6904 注释自留欠账）、帮助承诺的设置开关不存在；接线目标全部现成（搜索框 #search/命令面板 openCmdPalette/zen-mode CSS :9350/exportNetscape :5755 等）。副线=【⌘K 命令面板 > 前缀路由】帮助映射承诺的 >archive/>tag/>export 等九组前缀命令 getCmdActions(:8922) 未实现，与主线同域并入 R6-A 一体交付。已排除候选：SearchEnhanced 接线（重复检测已有 nav-dupes 视图 :8933 覆盖，全文检索字段超集风险大）、OcrEngine/ContentFetcher 直连（reader 内已有入口 summarizeBookmark/fetchBookmarkContent :20490）、视觉类（R1/R4 两轮已覆盖）。所有权表换 R6 届：R6-A 快捷键接线+前缀路由（star-reader.html 主逻辑/extensions.css EOF/keyboard-nav.js 如需小修）。开卡 R6-A(fl-style)/R6-INTEG(fl-integ)/NEXT-R7 门禁续链。
- 2026-08-25 R6-INTEG 收口：按序并入 R6-A（f646eb1 快捷键接线+⌘K > 前缀路由 → 1a7e492 复审整改）零冲突 ff。§5 门禁五项全过：① 双构建绿+GUARD OK（幂等复跑字节级零增量；18 文件 CRLF 幻影经 --ignore-cr-at-eol 核实零 diff，真实再生=base.js +227/−4、keyboard-nav.js +10/−5、双 HTML 各 +23 extensions.css 块）② 冲突标记清零 ③ extension/js 22 文件 node --check 全绿+manifest v2.2.0 JSON 合法 ④ headless Edge 冒烟双面（证据 %TEMP%
6integ_evid\）：extension 面（--load-extension 冷端口 19380/19381 全新 profile）15/15+0 console error+0 网络失败——SW 注册、? 帮助开合、gg/G 滚动、/ 聚焦搜索、zen 进出、设置开关持久化（destroy/kb-off/sr.ui.v1 三证）、⌘K 与 j,k 共存、>archive 路由全过；file:// 面 13/13 功能 PASS，控制台仅第三方 favicon 探测降级噪声（example.com/org 无站标+t1.gstatic 兜底 404，thumbnail-service.js §5.2 设计内降级链），应用自身资源零错误 ⑤ main fast-forward 至本收口提交并打 tag r6-integrated。附注：主树发现无属主 perf WIP 批（persist 800ms 合并落盘+镜像 500ms 在途合并+starfield 30fps 钳制，标注 perf(2026-08-24 体检)，mtime 12:31-12:52，板面无并行会话），按 R3 先例原样收纳至分支 wip/perf-persist-starfield-20260824(c7feb47) 未并入里程碑，归属方请变基补门禁后走正规执行卡。
- 2026-08-25 R7 编排者接棒：核对 main=f95cc09 含 r6-integrated tag（origin 已同步）；板上仅本卡 running 无并行编排者（run44 崩溃后 run45 接手）。候选池 §7 八项全被 R1-R6 消费清空，grep 取证后定盘——主线=【性能批转正】wip/perf-persist-starfield-20260824(c7feb47) 七项修复变基转正（R6-INTEG 移交件：用户卡顿反馈驱动的体检报告+全套修复，ext-bridge.js 仅动 __srMirror 写路径性能、只增改不删语义零触碰，§1 红线豁免边界已在所有权表写明）；副线=【README 键盘补录】核心能力清单零处提及键盘导航/快捷键/⌘K（README.md:29-43 grep 取证，R6-A 已交付能力无记载）。已排除候选：zen-mode 工具栏入口（R6-A 已接线 __sr_toggleZen :7087）、排序偏好持久化（#sortSel 存在但属微额体验项且易碰渲染契约，留后续轮）。所有权表换 R7 届：R7-A 性能批转正（star-reader.html 主逻辑/ext-bridge.js 仅限镜像写路径/perf-audit 文档）、R7-B README 键盘补录（README.md 独占）。开卡 R7-A(fl-style)/R7-B(fl-workbench)/R7-INTEG(fl-integ)/NEXT-R8 门禁续链。
- 2026-08-25 R7-A 交付（性能批转正）：wip/perf-persist-starfield-20260824(c7feb47) 七项修复以 main(7c9a035) 为基底语义移植转正至分支 orbitab/t_1025a637-r7-a——①starfield rAF 钳制~30fps+visibilitychange 暂停+星座层离屏预渲染+hero 光晕贴图缓存+resize 合并 ②__srMirror 500ms 在途合并+pagehide 兜底冲刷+pushDiffs 复用已解析对象（省 stringify×1/parse×2） ③搜索 ~140ms 尾沿防抖（清空即时渲染） ④缩略图回填 rAF+idle(timeout 300ms) 合并 ⑤persistSoon 首触 800ms 合并窗口（空闲单次仍 ~120ms 即时） ⑥落地页视差 __srBootDone 短路 ⑦renderSidebar/renderMain 重复声明清理。构建产物未动（base.js/newtab.html 归 INTEG 再生）。验收：19 script 块抽取 node --check 全绿（block2/20 为既有裸 </script> 死文本伪影，与 main 基线一致）、ext-bridge node --check 绿、移植区与 c7feb47 逐段代码形状比对 IDENTICAL、addBookmark/deleteBookmark/墓碑/pushDiffs 删除语义零触碰自查通过；perf-audit 文档头部补转正记录。
- 2026-08-25 R8 直做批（合成层病灶·用户急速模式）：R7 七项修完后用户复报卡顿→无头 A/B 实验定位第二层病灶【动画背景×毛玻璃】：LoAF 脚本归因为空、longtask 全为渲染段——.nebula .aur 四个 40-54vw blur(80px) 光斑永动位移，身后 300 卡实测 602 个生效 backdrop-filter 元素每帧被迫重采样重投影。修复：①html.sky-still 应用态冻结光斑动画（enterApp 挂类；落地页展示面保留完整动效；补 prefers-reduced-motion 全局降级）②卡片级玻璃全撤改近不透明底色：thumb-card 14px/thumb-favi 8px→88%/card-rank 4px→78%/fsec chip 5px→78%（顶栏/侧栏/弹层大面积低频玻璃保留）。改动层=star-reader.html 主样式/主逻辑 enterApp + modules/extensions.css 三处；搜索防抖经 grep 取证已存在（140ms 尾沿版），无旧监听器双绑。验收：双构建绿+GUARD OK+幂等复跑字节稳定+冲突标记清零+node --check 22 文件清零；300 书签运行时复测 #content 毛玻璃 602→0、进应用光斑 animation none、落地页真首启 4 光斑 running 保留、空闲 longtask [198,124,153]ms→[]、滚动 longtask []。教训入册：毛玻璃成本模型=「背后像素动不动」而非层数×面积。遗留：thumb-bg blur(22px) 大模糊底图、renderMain 全量重建（方向不变）。

- 2026-08-25 R7-INTEG 收口（run48 崩溃后 run49 接手）：run48 已按序零冲突并入 R7-A(73dc951 性能批转正)→R7-B(458c764 README 键盘补录) 并再生 base.js，崩溃点在门禁①前，工作区遗留未提交再生件；run49 核对现场后补完全套门禁——①双构建绿+GUARD OK（0 assignments），幂等复跑字节级零增量（keyboard-nav.js 为纯 CRLF 幻影，--ignore-cr-at-eol 零 diff）；②冲突标记清零；③extension/js 22 文件 node --check 全绿+manifest v2.2.0 JSON 合法；④headless Edge 双面冒烟 19/19 PASS+0 应用自身 console error（冷端口 19555/19556、全新 user-data-dir，R5-INTEG 教训已守；证据 %TEMP%\r7integ_evid\ 与代码库外 r7_smoke_results.json）：file:// 面 13/13——boot-gate 过后种子 12 卡全渲染、starfield 实测钳制 ~26draws/s@113rAF（medGap 37ms，30fps 生效）、ext-bridge 确认不注入 file:// 面（IS_EXT 门语义正确）且 persistSoon→IDB 落盘无丢、搜索 ~140ms 尾沿防抖（输入即时不重渲/清空即时恢复）、Shift+G/gg 于 #content 滚动、j/k 光标步进、? 帮助 Esc 合、Ctrl+K 面板、z zen、/ 聚焦搜索；扩展面 6/6——MV3 SW 注册、newtab 经 chrome.storage 启动门灌库 12|12 无数据丢失、3 连发 addBookmark 合并为单次 __srMirror 写（0 即时写→500ms 后恰好 1 发、chrome.storage 落库 15 条全量、pagehide 兜底在册）、'?' 帮助可用。R6 快捷键功能零回归。⑤main 收口线=485a278（期间并行会话直推 R8 直做批合成层病灶修复，其提交包含本卡再生件，工作树归零；本卡于其上复跑门禁①-④全部复验通过）；打 tag r7-integrated。遗留：NAS 截图服务端部署仍挂 §8 决策门；候选池待 R8 编排者盘点（注意第 9 项已由 R7-A 消费勾销）。
- 2026-08-25 R8 编排者接棒：核对 main=bde098d 含 r7-integrated tag（origin 已同步）；板上仅本卡 running 无并行编排者。候选池 §7 九项全被 R1-R7 消费清空，grep 取证后登记第 10 项并定盘——主线=【列表视图卡片化】viewMode=list 的九列表格形态（.row :346 + rowHTML :6387，四处三元调用直连）是全应用最后一处「列表/表格型布局」，与 §1 用户审美红线正面冲突，R1-R7 从未触碰 .row 视觉（extensions.css 仅 4 处网格间距选择器）；已排除候选：tag-manager/graph/stats 视图接线（均已接线 openTagManagerView :20224/openGraphView :19950/renderStats :9395）、搜索 <mark> 高亮（highlightMatch :9044 已有）、thumb-bg blur(22px) 大模糊底图降本（R8 直做批明示「方向不变」遗留，且动它有 hotfix-1 缩略图观感回归风险）、renderMain 全量重建（同上方向不变）。所有权表换 R8 届：R8-A 列表视图卡片化（star-reader.html 主逻辑 rowHTML 及直连小函数/extensions.css EOF 独占写入）。开卡 R8-A(fl-style)/R8-INTEG(fl-integ)/NEXT-R9 门禁续链。
