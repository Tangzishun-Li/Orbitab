# 星轨书签 · Star Reader

> 你的书签值得被记住，而不是被埋葬。

<p align="center">
  <img src="https://cdn.jsdelivr.net/gh/Tangzishun-Li/Orbitab@main/screenshots/block8-01-main.png" width="800" alt="星轨书签主界面" />
</p>

<p align="center">
  <em>主页 · 活力分仪表盘与书签网格</em>
</p>

## 它解决什么问题

浏览器书签用了十年，攒了三千条。想找的找不到，不想看的占地方。

**星轨书签**给每条书签打一个「活力分」——基于访问频次、最近打开、手动标注等信号，让真正重要的链接自己浮上来。冷启动也能跑：导入即计算初始分，无需等待数周。

## 三种形态，一份数据

| 形态 | 场景 |
|------|------|
| **纯 HTML 文件** | 双击即用，localStorage 存储，完全离线 |
| **浏览器插件** | Chrome/Edge 新标签页，每天打开浏览器就是它 |
| **NAS Docker 服务** | 远程同步 + 链接活性检测 + 缩略图截取 |

## 核心能力

- **活力评分** — 多维度加权，随使用数据积累自动校准
- **知识图谱** — 零依赖力导向引擎（Barnes-Hut 四叉树），聚焦钻取 / 图层筛选 / 布局缓存秒开
- **三层智能标签** — L0 本地聚类 / L1 即时提取 / L2 AI 顾问（可选，只建议不执行）
- **归档而非删除** — 不想要的链接进档案馆，想看时随时捞回来
- **链接健康检测** — 批量扫描死链，404 无所遁形
- **多引擎搜索** — 内置搜索栏，一键切换 Google / Bing / GitHub 等
- **浏览器双向同步** — 插件与 Chrome/Edge 书签实时互通，文件夹结构一并保留
- **时间线 & 仪表盘** — 阅读轨迹与统计一目了然，示例数据一键载入
- **统计报告** — 阅读习惯可视化，生成 HTML 报告
- **多主题皮肤** — 深色 / 浅色 / 自定义
- **移动端适配** — 手机也能用
- **导入导出** — 标准 Netscape HTML 格式，与浏览器互导无障碍

<p align="center">
  <img src="https://cdn.jsdelivr.net/gh/Tangzishun-Li/Orbitab@main/screenshots/b6-2-main.jpg" width="800" alt="发射台主界面" />
</p>

<p align="center">
  <em>发射台 · 书签搜索与快捷启动</em>
</p>

<p align="center">
  <img src="https://cdn.jsdelivr.net/gh/Tangzishun-Li/Orbitab@main/screenshots/block10-graph.png" width="800" alt="知识图谱视图" />
</p>

<p align="center">
  <em>知识图谱 · 力导向布局与聚焦钻取</em>
</p>

## 快速开始

### 纯 HTML 版
```bash
双击 star-reader.html
```

### 浏览器插件（完整版 v2.1.0）

新标签页直接运行**完整应用**：仪表盘 / 知识图谱 / 阅读统计 / 多引擎搜索 / 浏览器书签双向同步 / NAS 同步。MV3 CSP 禁内联脚本，构建时已自动把 star-reader.html 拆分为外部脚本。
```bash
1. 打开 chrome://extensions
2. 开启「开发者模式」
3. 加载已解压的扩展程序 → 选择 extension/ 目录
```

> manifest 已内置稳定密钥（`key`），扩展 ID 固定为 `ipdkfhddhejlfiepmapfdoaepaeleeih`，重装/多机一致；构建脚本同时校验输出 HTML 与脚本内零内联处理器（同一元素的多个处理器转成 `data-act-<event>` 事件专属委托），跑完 `node build-extension.js` 后如报 `[FAIL]` 即代表残留 CSP 违规点。

**首次使用与书签同步**

- 导入页只在**第一次**出现：首次打开可拖入导出文件、点「**从浏览器书签导入**」（插件版）或「从空白开始」；之后再打开（即使数据为空）直接进入应用空态，不再从头开始。清空全部数据后导入页会重新出现。
- 浏览器书签双向同步在「**设置 → 数据**」页签：点「**打开双向同步**」即以浏览器收藏夹为唯一数据源导入全部书签（按 URL 去重），此后新增、修改、删除实时互通（**浏览器收藏夹的顺序/位置始终受保护，不会被 Star Reader 改动**），也支持手动「从浏览器重新导入 / 导出到浏览器」。
  - **层级**：浏览器的「收藏夹栏」就是 Star Reader 的最高层「全部书签」；「其他书签 / 移动收藏夹 / 工作区」等其它根保留为独立顶层文件夹，子文件夹原样嵌套。
  - **顺序**：每个层级的顺序都以浏览器为准。浏览器里拖拽排序会实时反映到 Star Reader；旧数据（含历史版本按 id 打乱的顺序）在开启同步时会自动按浏览器树重排一次。
  - **保护**：Star Reader 只同步标题、链接、新增与删除，绝不改写浏览器收藏夹的顺序与位置（不移动/重排已存在的书签），避免双向同步把收藏夹栏搅乱。
  - **只开不关**：打开后不再提供「关闭」开关——数据全部依托浏览器收藏夹，重新开始的唯一入口是卡片上的「**清空本地副本，重新开始**」（仅删除本地副本，浏览器书签不受影响），清空后回到首次导入页。

### NAS Docker 部署
```bash
cd docker
cp .env.example .env   # 编辑配置
docker compose up -d
```

## 技术栈

HTML · CSS · JavaScript · Express.js · Docker

零依赖前端，后端可选，跑在树莓派上也不费劲。

## 版本动态

当前版本 **v2.1.0**。完整更新记录见 [GitHub Releases](https://github.com/Tangzishun-Li/Orbitab/releases)。

## 文档

- [项目计划](PROJECT_PLAN.md) — 完整设计与路线图
- 插件构建 — 
node build-extension.js（把 star-reader.html 生成为 MV3 安全插件）
- [发射台精简版归档](archive/launchpad-v2.0.1/) — v2.0.1 旧版插件存档
- [Docker 部署文档](docker/README.md) — 同步服务配置细节

---

<p align="center">
  <sub>Made with ✦ by <a href="https://github.com/Tangzishun-Li">Tangzishun-Li</a></sub>
</p>
