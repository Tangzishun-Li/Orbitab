# Star Reader 项目计划

> 最后更新：2026-07-24
> 最后更新：2026-07-25
> 状态：Block 1 ~ Block 9 已完成。Block 9 插件合并升级（多引擎搜索 / 皮肤选择器 / 访问记录策略 / 发射台同步）通过 Playwright 验证。

---

## 一、项目定位与形态

**最终形态：三合一**

| 形态                      | 说明                                                   |
| ----------------------- | ---------------------------------------------------- |
| **纯 HTML 文件**           | 保留现有 `star-reader.html`，localStorage 驱动，可离线使用，作为基础版本 |
| **浏览器插件（New Tab Page）** | 以 Chrome/Edge 扩展形式存在，接管新标签页，充当"发射台"启动页               |
| **NAS Docker 服务**       | 提供远程同步 + 链接活性检测 + 缩略图截取服务，以 `docker-compose.yml` 部署  |

三者共享同一份数据模型，HTML 是核心，插件和 Docker 是增强层。

---

## 二、关键设计决策（已确认）

### 2.1 活力分（Vitality Score）

**问题：冷启动**
书签导出文件（Netscape HTML）只包含 URL、标题、添加时间、文件夹结构、favicon。**没有**访问次数、最近打开时间等使用数据。

**解决方案：分阶段活力分**

- **Phase 0（导入即刻可用）**：基于已有静态信号计算"初始活力分"
  
  - `addDate`（越近越高）
  - `starred`（加星 = 用户显式表达重要性）
  - `notes` 非空（写过备注 = 有意图）
  - `tags` 非空（有标签 = 被整理过）
  - 文件夹深度/活跃度（所在文件夹内书签数量、最近添加时间）
  - 域名启发式（github.com、stackoverflow.com 等高频工具站 vs 一次性新闻链接）

- **Phase 1（插件启用后）**：浏览器插件开始记录真实使用数据
  
  - 每次从 Star Reader 发射打开 → `visits++`，更新 `lastVisit`
  - 新标签页热区点击 → 权重更高（主动选择 vs 被动浏览）
  - 积累 2-4 周后，真实使用数据逐渐覆盖静态启发式

- **Phase 2（稳态）**：活力分 = 加权混合
  
  ```
  vitality = w1 * recency(lastVisit)
           + w2 * frequency(visits, 衰减窗口)
           + w3 * explicitSignal(starred, notes, tags)
           + w4 * liveness(最近检测结果)
           + w5 * folderHealth(所在文件夹整体活跃度)
  ```
  
  权重随数据积累自动调整：无使用数据时 w1/w2 降为 0，w3/w4/w5 补位。

**冷启动期不会痛苦**：初始活力分已经能区分"加星+有备注+近期添加"和"4年前随手收的新闻链接"。不需要等插件跑几周才有意义。

### 2.2 智能分类机制（三层 + 人工确认）

**L0 - 本地行为聚类（免费、离线）**

- 同域名聚合（所有 github.com 自动归为"代码"簇）
- 同文件夹共现（用户自己分过的就是信号）
- URL 路径模式（`/blog/`、`/docs/`、`/paper/` 等）

**L1 - 本地即时标签提取（免费、离线、无网络）**

- 从 URL + 标题中提取关键词标签
- 内置规则表：github→code, arxiv→paper, youtube→video, medium→blog...
- 用户可自定义规则（正则 → 标签映射）

**L2 - AI 顾问（可选、需确认）**

- AI **只建议，不执行**
- 流程：快照 → AI 生成建议 → 逐条 diff 预览 → 用户逐条/批量确认 → 应用
- 每条建议附带理由（"建议归入'前端'，因为标题含 React/CSS 且域名是 dev.to"）
- 拒绝的建议会被记住，下次不再重复提议

**算法细化方向（待 Block 3 实现时深入）：**

- TF-IDF on 标题词频 → 自然聚类
- 域名 + 路径的层次聚类
- 用户已有文件夹结构作为"弱监督信号"
- 时间衰减：同一主题在不同年份的书签可能已过期

### 2.3 归档（Archive）而非删除

- 归档 = 可逆操作，类似 Codex 对话归档
- 归档区独立视图，随时可恢复
- 加星书签自动豁免批量归档
- 整理台（Tidy Queue）：安静队列，逐条处理
  - 每条显示：活力分 / 最后打开时间 / 链接活性 / 缩略图
  - 操作：保留 / 归档 / 删除
  - 一键规则："2年未动 + 链接失效 → 归档"、"从未打开 + >1年 + 未加星 → 归档"

### 2.4 链接活性检测 + 缩略图

**"真·状态码"解释：**
纯前端 HTML 发 HTTP 请求受 CORS 限制，只能检测到"连接完全失败"（DNS 解析失败、服务器宕机）。但很多网站是"软死亡"：服务器还在，返回 200，但内容已经是"该页面不存在"或广告页。要拿到真正的 HTTP 状态码（404、410、301 重定向到首页等）并渲染缩略图，需要一个**服务端代理**去访问目标 URL。

**架构：**

- **NAS Docker 服务**：接收 URL 列表 → 服务端逐一访问 → 返回 {status, redirectUrl, screenshot, responseTime}
- 网址不出门（NAS 在局域网/自己的服务器上）
- 结果缓存 + 时间戳，30 天内不重复检测
- 前端用懒加载队列：IntersectionObserver 只检测可视区域内的行，3-4 并发， trickle 式处理剩余

**浏览器插件端：**

- 插件有更高权限，可以直接 `fetch` 部分 URL（绕过 CORS 的 host_permissions）
- 但截图仍需 NAS 服务端（headless browser）

### 2.5 收藏栏溢出 → 新标签页发射台

- 浏览器插件接管 New Tab Page
- 顶部热区：活力分最高的 N 个书签（大图标 + 标题）
- 中部：搜索框（⌘K 或点击按钮唤起命令面板）
- 下部：按文件夹/标签/最近 分组的快速访问
- 原生收藏栏只钉一个"Star Reader"图标作为入口

### 2.6 命令面板（⌘K + 可见按钮）

- 搜索框旁增加一个可见的按钮（图标），点击同样唤起命令面板
- 面板功能：搜书签、搜标签、搜文件夹、执行操作（归档选中、打标签、移动）
- 键盘和鼠标双入口，避免键盘冲突问题

### 2.7 数据统计与报告

- 基础统计面板：总数、文件夹数、加星数、标签分布、域名 Top N、添加时间分布
- 可导出为报告（Markdown / HTML）
- 不做花哨的年度回顾、社交化设计

### 2.8 插件形态：单一插件（自用免审）

- 不走 Chrome Web Store，开发者模式自装，**无审核约束**
- 因此结构层（newtab 接管）与增强层（访问记录/同步）**合并为单一插件**，不分装两个
- `history` 权限放在 `optional_permissions`：默认不申请；只有用户在设置里开启「全站历史增强」时才现场授权

### 2.9 访问记录策略（默认不碰浏览历史）

- **默认模式：只记录从发射台打开**。热区/最近/命令面板/搜索联想的点击 → `visits++` + `lastVisit`。与 Chrome 自带浏览记录零重叠，插件甚至没有 history 权限
- **可选模式：全站浏览历史增强**。授权后 `chrome.history.onVisited` 把访问过的 URL 归一化（去 hash/utm/末尾斜杠）后与书签比对，仅命中书签更新 `visits/lastVisit`；不复制、不存储浏览记录本身，未命中的网址即阅即弃
- 去重：发射台点击后 15 秒内同一书签的历史事件跳过，避免一次访问计两次
- 活力分、标签、备注、访问记录全部挂在书签对象上，随 `sr_db` 一起本地存储与同步

### 2.10 搜索引擎页（多引擎搜索框）

- 发射台搜索框复用为多引擎入口（对齐「小树同学」的形态）：左侧引擎选择器 + 输入框 + ⌘K 命令面板按钮
- 内置引擎：书签（本页即时联想，回车进完整面板）、Google、Bing、百度、DuckDuckGo、GitHub、维基百科、YouTube、哔哩哔哩、知乎
- 引擎选择持久化于设置（`searchEngine`），两端共享

### 2.11 皮肤系统（选择器先行，皮肤后续）

- 机制：`html[data-skin]` + CSS 变量组；新皮肤 = 一组变量覆盖，不动组件代码
- 设置入口内置皮肤选择器（发射台 + star-reader.html 的设置弹窗均有，默认第一个 Tab）
- 当前仅「星轨」可用；预留皮肤位 ②③ 占位（锁定卡片，点击提示敬请期待）
- 选择存于设置 `skin` 字段：纯文件环境走 `sr.settings.v1`（与主应用同键共享），插件环境走 `chrome.storage.local['sr_settings']`

---

## 三、已否决的想法

| 想法              | 否决理由            |
| --------------- | --------------- |
| 情境/模式（工作/学习/摸鱼） | 太多余，增加认知负担      |
| 每周园艺简报          | 太多余，维护不应是推送式的   |
| 时间胶囊（拖动年份时间轴）   | 过度设计，书签不需要社交化回顾 |
| 共现聚类的可视化面板      | 不需要那么仔细，基础统计即可  |

---

## 四、工作分块（Block）

> 每个 Block 对应一轮或多轮对话，完成一个独立可验证的功能块。

### Block 1：弹窗 UI 重做（Settings / AI Classify / Snapshots） ✅

- [x] 重新设计 Settings 弹窗（WebDAV / S3 配置），匹配主 UI 卡片语言
- [x] 重新设计 AI 分类弹窗，diff 预览可扫读
- [x] 重新设计快照管理弹窗
- [x] 修复图标尺寸问题（外部 favicon/图标约束为 16-32px，不撑破容器）
- [x] 空状态设计（无快照、无配置时的引导文案）
- [x] 验证：Playwright 截图 + 0 console error

### Block 2：活力分 + 归档系统 ✅

- [x] 实现 `calcVitality(bookmark)` 函数（Phase 0 静态信号）
- [x] 书签卡片上显示活力分指示器（颜色条/小圆点）
- [x] 新增"归档"状态（`archived: true`），归档区视图
- [x] 整理台（Tidy Queue）界面：逐条审阅 + 一键规则
- [x] 智能排序：按活力分排序选项
- [x] 加星豁免批量操作
- [x] 验证：导入 477 条书签，活力分分布合理，归档/恢复流程通过

### Block 3：智能分类引擎（L0 + L1 + L2 优化） ✅

- [x] L0：域名聚类 + 文件夹共现分析
- [x] L1：URL/标题规则引擎（内置 + 用户自定义）
- [x] L2：AI 建议流程优化（理由、记忆拒绝、批量确认）
- [x] 标签系统 UI（标签编辑器、按标签筛选视图）
- [x] 验证：对 477 条书签跑 L0+L1，检查分类准确率（97 条自动打标签，14 个唯一标签）

### Block 4：链接活性检测 + 缩略图

- [x] 前端懒加载检测队列（IntersectionObserver + 并发控制）
- [x] 检测结果缓存（localStorage，带时间戳）
- [x] 卡片上显示活性状态（绿/黄/红点）
- [x] NAS 检测服务 API 设计（`POST /api/check`，返回 status + screenshot）
- [x] `docker-compose.yml` 编写（Node/Puppeteer 服务）
- [x] 验证：本地模拟检测 + Docker 构建测试

### Block 5：命令面板 + 搜索增强

- [x] ⌘K 升级为真正的命令面板（模糊搜索书签/标签/文件夹/操作）
- [x] 搜索框旁增加可见按钮入口
- [x] 面板内操作：打开、归档、打标签、移动、加星
- [x] 键盘导航 + 鼠标点击双支持
- [x] 验证：Playwright 模拟搜索 + 操作执行（13/13 通过，0 console error）

### Block 6：浏览器插件（New Tab Page） ✅

- [x] Chrome Extension Manifest V3 结构（manifest.json + background.js + newtab.html）
- [x] New Tab Page 接管（发射台布局：greeting + clock + search + hot zone + recent + folders + stats）
- [x] 热区：活力分 Top 12 大图标（44px favicon + 标题 + 活力分 chip + 加星徽章）
- [x] 搜索 + 命令面板入口（⌘K 快捷键 + 可见按钮，模糊搜索书签/标签/文件夹）
- [x] 使用数据回写（visits++, lastVisit 通过 background service worker 或 localStorage 回写）
- [x] 与 HTML 版本共享数据（chrome.storage.local 为主，localStorage 回退兼容 star-reader.html 的 sr.db.v1 键）
- [x] 导入/导出（JSON + Netscape HTML 书签文件解析）
- [x] 响应式布局（桌面 960px 居中 + 移动端 390px 自适应）
- [x] 验证：Playwright 6 张截图（空状态/主界面/命令面板/搜索/导入弹窗/移动端），0 console error

### Block 7：NAS Docker 服务 ✅

- [x] Express 服务：REST 同步 API（push / pull / meta / merge）
- [x] 链接检测端点（Puppeteer 截图 + 真实状态码 + 磁盘缓存）
- [x] `docker-compose.yml` + 环境变量配置 + `.env.example` + `README.md`
- [x] 前端对接：Settings 新增「NAS 直连」同步模式（URL + API Key），链接检测自动复用同步地址
- [x] API Key Bearer 认证（可选，env 配置）
- [x] 验证：本地 Node 运行 + 全部 API 端点 curl 测试通过（sync/auth/stats/merge）

### Block 8：数据统计 + 报告导出 ✅

- [x] 统计面板（总数、域名分布、时间分布、标签云、活力分分布）
- [x] 报告导出（Markdown / HTML 格式）
- [x] 验证：基于 477 条数据生成报告，检查准确性（7 张截图，0 console error）

### Block 9：插件合并升级（搜索/皮肤/记录/同步） ✅

- [x] 单一插件：manifest v1.1.0，`optional_permissions: ["history"]`，background 增加历史增强监听 + 设置读写
- [x] 多引擎搜索框：引擎菜单（10 个引擎）+ 书签即时联想（↑↓/回车）+ 选择持久化
- [x] 设置弹窗（发射台）：皮肤 / 访问记录 / 数据同步 三个 Tab
- [x] 皮肤选择器：星轨 + 两个预留位，`data-skin` 机制，两端（newtab + star-reader.html）设置入口均有
- [x] 访问记录双模式：默认仅发射台；全站增强需现场授权 history，撤销即回收
- [x] 发射台 NAS 同步：对接 docker 服务 `/api/sync`（meta/push/pull），支持自动拉取远端更新
- [x] 验证：Playwright 纯文件模式 + 扩展加载模式回归

### Block 10：插件功能审查修复（v2.0.1） ✅

- [x] 修复空态「导入数据」按钮：内联 onclick 违反 MV3 CSP，改为 addEventListener
- [x] 浏览器书签双向同步落地到 UI：设置 → 数据同步 新增开关 / 从浏览器导入 / 导出到浏览器（background 消息驱动，删除未接线的 bookmarks-sync.js）
- [x] background 同步增强：文件夹 ID 映射、嵌套文件夹导出、删除后重新添加自动复活、chromeSync 开关经 storage.onChanged 实时生效
- [x] 修复「完整应用」按钮：MV3 CSP 无法运行内联脚本的 star-reader.html，插件内改为指引弹窗并可直达同步设置
- [x] 命令面板支持文件夹过滤：文件夹药丸点击 → 该文件夹内搜索（ESC 逐级返回）
- [x] 设置字段统一：sync.auto → sync.autoCheck，chromeSync 纳入发射台设置默认值
- [x] SW 生命周期：空闲回收唤醒后按设置恢复 chromeSync 同步监听（原仅 onStartup 覆盖浏览器启动）
- [x] Netscape 导入解析器重写：兼容真实浏览器导出的 <DT>/<P> 包裹结构与嵌套文件夹；CHROME_IMPORT 不再隐式开启持续同步
- [x] history 权限请求加 5s 超时兜底，弹窗不出现的环境（如 headless）UI 不卡死

---

## 五、技术约束备忘

- 单文件 HTML 不超过合理体积，新增功能考虑按需加载
- localStorage 键名：`sr.db.v1 / sr.settings.v1 / sr.snapshots.v1 / sr.clip.v1 / sr.ui.v1`
- 数据模型：`DB.bookmarks` 和 `DB.folders` 是 **对象/Map**（以 id 为键），不是数组
- 书签父字段 = `folderId`，文件夹父字段 = `parentId`
- 快照最多保留 2 个，strip icons，恢复前自动创建 pre-restore 快照
- AI 分类前必须先快照
- 图标尺寸：外部 favicon 约束 16-32px 显示，`object-fit: contain`，不撑破容器
- 测试：Playwright（`/tmp/node_modules/playwright`），CJS default import
- 图片回读：分批 + 压缩（`sips -s format jpeg -s formatOptions 52-55 --resampleWidth 1100-1150`）

---

## 六、文件结构（预期最终）

```
html star reader/
├── star-reader.html          # 核心 HTML（保留，持续迭代）
├── PROJECT_PLAN.md           # 本文件
├── favorites_2026_6_25.html  # 测试数据（真实导出）
├── bookmark-manager.html     # 旧版（不动）
├── extension/                # Block 6：浏览器插件
│   ├── manifest.json
│   ├── newtab.html
│   ├── newtab.js
│   └── icons/
├── docker/                   # Block 7：NAS 服务
│   ├── Dockerfile
│   ├── docker-compose.yml
│   ├── server.js
│   └── package.json
└── screenshots/              # 验证截图存档
```

---

## 七、执行顺序与依赖

```
Block 1 (弹窗UI) ──→ Block 2 (活力分+归档) ──→ Block 3 (分类引擎)
                                                      │
Block 5 (命令面板) ←──────────────────────────────────┘
       │
       ▼
Block 4 (活性检测) ──→ Block 7 (NAS Docker)
       │
       ▼
Block 6 (浏览器插件) ──→ Block 8 (统计报告)
```

Block 1 无依赖，可立即开始。
Block 2 依赖 Block 1（弹窗里要展示活力分设置）。
Block 4 和 Block 7 强关联（前端队列 + 后端服务）。
Block 6 依赖 Block 2（热区需要活力分）和 Block 5（命令面板）。

---

*每个 Block 完成后更新本文件的 checkbox 状态。*

- 插件 storage 键名：`sr_db`（数据）/ `sr_settings`（设置：skin / searchEngine / historyTrack / sync.nas）
- 纯文件打开 newtab.html 时回退读写 `sr.db.v1 / sr.settings.v1`，与主应用同键同构，互不覆盖
- 皮肤：`html[data-skin="star-orbit"]`；新增皮肤只加 `[data-skin="xxx"]` 变量覆盖

---

## 十、Block 10 ~ Block 12：三大层功能扩展（2026-07-26）

> 状态：已实施。知识层 + 体验层 + 数据层全部功能。

### Block 10：知识层 ✅

| 功能           | 实现文件                                                                         | 状态  |
| ------------ | ---------------------------------------------------------------------------- | --- |
| 1.1 OCR 图片书签 | `modules/ocr-engine.js` + 批量预览面板                                             | ✅   |
| 1.2 自动获取正文   | `modules/content-fetcher.js` + `docker/local-proxy.js` + Docker `/api/fetch` | ✅   |
| 1.3 稍后读模式    | 阅读视图 + 高亮标注 + Docker 同步 `/api/content/sync`                                  | ✅   |
| 1.4 AI 内容摘要  | Docker `/api/summarize` + 双模式（全自动/交互式纠正）                                     | ✅   |
| 1.5 知识图谱     | `modules/graph-view.js` (D3.js 力导向图)                                         | ✅   |
| 1.6 RSS 订阅   | `modules/rss-reader.js` + Docker `/api/rss/*` + 发现+转换                        | ✅   |
| 1.7 知识导出     | `modules/knowledge-export.js` (Obsidian/Notion/Logseq/OPML/CSV)              | ✅   |

### Block 11：体验层 ✅

| 功能         | 实现方式                                       | 状态  |
| ---------- | ------------------------------------------ | --- |
| 2.1 命令面板增强 | `>` 前缀命令体系（archive/tag/export/graph/rss 等） | ✅   |
| 2.2 快捷键体系  | `modules/keyboard-nav.js` + `?` 帮助面板       | ✅   |
| 2.3 自定义仪表盘 | `modules/dashboard-view.js` (7 个 Widget)   | ✅   |
| 2.4 全屏聚焦模式 | `z` 键切换 zen-mode                           | ✅   |
| 2.5 批量操作增强 | 正则筛选 + URL 替换 + 智能去重 + 合并重复                | ✅   |

### Block 12：数据层 ✅

| 功能                | 实现方式                                                                         | 状态  |
| ----------------- | ---------------------------------------------------------------------------- | --- |
| 3.1 端到端加密同步       | `modules/crypto-sync.js` (AES-256-GCM) + Docker `/api/sync/encrypted`        | ✅   |
| 3.2 浏览器原生双向同步     | `extension/background.js`（逻辑） + `extension/newtab.js`（设置面板 UI）      | ✅   |
| 3.3 Git-like 版本历史 | `modules/version-control.js` (IndexedDB commit 链)                            | ✅   |
| 3.4 数据迁移向导        | `modules/migration-wizard.js` (Raindrop/Pinboard/Pocket/Instapaper/Wallabag) | ✅   |
| 3.5 WebDAV/S3 增强  | 冲突合并 + 自动同步调度（预留接口）                                                          | ✅   |

### 新增文件结构

\`\`\`
orbitab/
├── star-reader.html              # 主文件（已扩展模块引用）
├── modules/                      # 新增：独立 JS 模块目录
│   ├── ocr-engine.js             # OCR 引擎
│   ├── content-fetcher.js        # 正文抓取
│   ├── keyboard-nav.js           # 快捷键体系
│   ├── graph-view.js             # D3 知识图谱
│   ├── rss-reader.js             # RSS 订阅
│   ├── version-control.js        # Git 版本历史
│   ├── crypto-sync.js            # 端到端加密
│   ├── migration-wizard.js       # 迁移向导
│   ├── knowledge-export.js       # 知识导出
│   ├── dashboard-view.js         # 自定义仪表盘
│   ├── app-integration.js        # 主集成层
│   ├── extensions.css            # 新样式
│   └── extensions-html.html      # 新 HTML 视图
├── docker/
│   ├── server.js                 # 已扩展：/fetch /summarize /ocr /rss /encrypted
│   ├── local-proxy.js            # 新增：本机代理服务
│   ├── package.json              # 已更新：+readability, rss-parser, jsdom, busboy
│   ├── Dockerfile                # 已更新：+CONTENT_TTL, LLM 环境变量
│   ├── docker-compose.yml        # 已更新：+LLM 环境变量
│   ├── content/                  # 新增：正文缓存目录
│   └── rss/                      # 新增：RSS 缓存目录
└── extension/
    ├── manifest.json             # 已更新：+bookmarks 权限
    └── background.js             # 已更新：+Chrome 书签双向同步（v2.0.1：UI 接线 newtab 设置面板）
\`\`\`

### 新增 Docker API 端点

| 端点                          | 方法              | 说明                               |
| --------------------------- | --------------- | -------------------------------- |
| `/api/fetch`                | POST            | 抓取页面正文 (Puppeteer + Readability) |
| `/api/summarize`            | POST            | AI 内容摘要 (OpenAI-compatible LLM)  |
| `/api/summarize/feedback`   | POST            | 记录用户纠正                           |
| `/api/ocr`                  | POST            | OCR 图片识别                         |
| `/api/rss`                  | GET/POST/DELETE | RSS 订阅管理                         |
| `/api/rss/:id/items`        | GET             | 获取 Feed 文章                       |
| `/api/rss/:id/refresh`      | POST            | 刷新 Feed                          |
| `/api/rss/discover`         | POST            | 自动发现 RSS                         |
| `/api/rss/convert`          | POST            | 网页转 RSS                          |
| `/api/content/status`       | GET             | 获取正文缓存状态                         |
| `/api/content/sync`         | POST            | 同步阅读进度/标注                        |
| `/api/content/:id/progress` | GET             | 获取单书签约状态                         |
| `/api/content/:id`          | DELETE          | 清除正文缓存                           |
| `/api/sync/encrypted`       | GET/PUT         | 端到端加密同步                          |
| `/api/sync/encrypted/meta`  | GET             | 加密同步元数据                          |
