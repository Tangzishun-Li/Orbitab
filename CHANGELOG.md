# Changelog

## [2.2.1] - 2026-09-16

### Added
- **R9-A: 点击卡片直接开链接** — 点击书签卡片任意位置直接在新标签页打开链接，不再弹出右侧抽屉；右上角 `⋯` 按钮才开抽屉
- **R9-B: 小舒同学风格卡片** — 网格视图去掉暗色渐变背景区，改为白底卡片 + 居中 favicon 小图标 + 标题，更简洁
- **card-info 按钮** — 卡片右上角新增 `⋯` 详情按钮（hover 时显示），点击打开编辑抽屉
- **favicon 可点击提示** — `.thumb-icon` / `.favi` 加了 `cursor:pointer` + hover 放大效果

### Fixed
- **SyncState 持久化** — 映射表（chromeNodeIdMap/starReaderIdMap/chromeFolderMap）从纯内存改为 `chrome.storage.local` 持久化，SW 被杀后醒来不再丢失映射
- **事件 debounce 批处理** — 浏览器书签事件（onCreated/onRemoved/onMoved）改为 300ms 窗口合并处理，避免导入文件夹时连续触发数十次全量重排
- **push→onCreated 回环修复** — 用 `recentPushIds`（Set + 5s 过期）替代不靠谱的 `syncing` boolean，防止自己推送到浏览器的书签又被 onCreated 事件同步回来创建重复条目

### Known Issues
- 浏览器原地编辑书签标题/URL 不会实时同步到插件（缺少 `chrome.bookmarks.onChanged` 监听器），需下次打开新标签页时自动刷新
- 来源为 `chrome-*` 的书签在插件内编辑后不推回浏览器（防回声策略的副作用）

## [2.2.0] - Previous release
- 列表视图卡片化（R8-A）
- 浏览器书签双向同步基础架构