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
- **三层智能标签** — L0 本地聚类 / L1 即时提取 / L2 AI 顾问（可选，只建议不执行）
- **归档而非删除** — 不想要的链接进档案馆，想看时随时捞回来
- **链接健康检测** — 批量扫描死链，404 无所遁形
- **多引擎搜索** — 内置搜索栏，一键切换 Google / Bing / GitHub 等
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

## 快速开始

### 纯 HTML 版
`ash
双击 star-reader.html
`

### 浏览器插件
`ash
1. 打开 chrome://extensions
2. 开启「开发者模式」
3. 加载已解压的扩展程序 → 选择 extension/ 目录
`

### NAS Docker 部署
`ash
cd docker
cp .env.example .env   # 编辑配置
docker compose up -d
`

## 技术栈

HTML · CSS · JavaScript · Express.js · Docker

零依赖前端，后端可选，跑在树莓派上也不费劲。

## 文档

- [项目计划](PROJECT_PLAN.md) — 完整设计与路线图
- [Docker 部署文档](docker/README.md) — 同步服务配置细节

---

<p align="center">
  <sub>Made with ✦ by <a href="https://github.com/Tangzishun-Li">Tangzishun-Li</a></sub>
</p>
