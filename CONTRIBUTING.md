# 贡献指南 · Contributing to 星轨书签

感谢你对 **星轨书签 (Star Reader)** 的兴趣！这是一个三人协作的小项目，以下是协作约定，让我们配合顺畅。

---

## 🏗️ 项目架构速览

`mermaid
graph LR
    A[modules/ 功能模块] -->|build-inline.js| B[star-reader.html 单文件产品]
    C[extension/ 浏览器插件] -->|独立加载| D[Chrome/Edge 新标签页]
    E[docker/ NAS 服务] -->|API 同步| B
    B <-->|REST API| E
`

### 三种形态，一份数据

| 形态 | 入口文件 | 存储方式 |
|------|----------|----------|
| **纯 HTML** | star-reader.html | localStorage |
| **浏览器插件** | xtension/newtab.html | chrome.storage |
| **NAS 服务** | docker/server.js | 文件系统 /data |

---

## 👥 角色与分工

| 角色 | 负责区域 | 典型任务 |
|------|----------|----------|
| **前端** | modules/, xtension/, star-reader.html | 新功能开发、UI 优化、皮肤系统、交互体验 |
| **后端** | docker/, uild-inline.js | API 接口、同步协议、构建系统、截图/OCR 服务 |

> 💡 两个角色共享 uild-inline.js 和 .eslintrc.json，改动前请先沟通。

---

## 🔄 工作流程

### 分支策略

`mermaid
gitGraph
    commit id: "initial"
    branch feat/vitality-tuner
    checkout feat/vitality-tuner
    commit id: "add slider UI"
    commit id: "wire up API"
    checkout main
    merge feat/vitality-tuner id: "merge vitality tuner"
    branch fix/sync-race
    checkout fix/sync-race
    commit id: "add mutex lock"
    checkout main
    merge fix/sync-race id: "fix race condition"
`

- **main** — 稳定分支，随时可发布
- **eat/xxx** — 功能分支，开发新功能
- **ix/xxx** — 修复分支，修 bug
- **chore/xxx** — 杂务分支，文档/配置/构建

### 提交规范

`
feat: 添加 RSS 阅读器模块
fix: 修复活力分计算时 lastVisit 为空的问题
docs: 更新 Docker 部署文档
chore: 升级 puppeteer 到 24.x
refactor: 拆分 tag-manager 为子模块
`

类型前缀：eat / ix / docs / chore / efactor / style / 	est

---

## 🛠️ 开发环境搭建

### 前端开发

`ash
# 1. 克隆
git clone https://github.com/Tangzishun-Li/Orbitab.git
cd Orbitab

# 2. 构建（把 modules/ 打包进 star-reader.html）
node build-inline.js

# 3. 直接用浏览器打开 star-reader.html 即可使用
# 或加载 extension/ 目录作为 Chrome 开发者插件
`

### 后端开发

`ash
cd docker
cp .env.example .env
# 编辑 .env 配置 API_KEY 等
docker compose up -d --build
`

服务默认运行在 http://localhost:3721。

---

## 📦 构建系统说明

uild-inline.js 是核心构建脚本，职责：

1. **清理** — 移除旧的注入标记块（幂等构建）
2. **注入 CSS** — 读取 modules/extensions.css 插入 <head>
3. **注入 HTML** — 读取 modules/extensions-html.html 插入 <body>
4. **注入 JS** — 按顺序读取 15 个模块文件，包装为 <script> 标签插入
5. **校验** — 检查所有 window.xxx = yyy 赋值是否有对应函数声明

> ⚠️ 修改构建脚本前务必两人确认，否则可能导致产品无法生成。

---

## 🎨 代码规范

### JavaScript

- ES2021，不用 ar，优先 const
- 不用 unction 覆盖声明（eslint: no-func-assign）
- 不用同名变量遮蔽（eslint: no-shadow）
- 未使用变量警告（eslint: no-unused-vars）

### CSS

- 使用 CSS 自定义属性（--primary, --bg, --text 等）
- 皮肤通过 [data-theme="xxx"] 选择器实现
- 移动端优先，响应式断点 @media (max-width: 768px)

### 提交前自检

`ash
# 1. 构建是否成功
node build-inline.js
# 期望输出: [GUARD OK] ... assignments verified

# 2. 打开 star-reader.html 手动验证核心功能
# - 书签增删改查
# - 活力分排序
# - 搜索
# - 主题切换
`

---

## 🐛 报告 Bug

Issue 请包含：

1. **环境** — HTML 单文件 / Chrome 插件 / Docker？版本号？
2. **复现步骤** — 具体操作路径
3. **期望行为** vs **实际行为**
4. **截图** — 如有 UI 问题

---

## 💡 新功能提案

欢迎开 Issue 讨论，标注 nhancement。大改动建议先聊方案再写代码，避免返工。

---

## 📋 PR 检查清单

提交 PR 前确认：

- [ ] 
ode build-inline.js 输出 [GUARD OK]
- [ ] 没有遗留 console.log 调试语句
- [ ] 没有新增 _ 开头的临时文件
- [ ] 代码风格与现有文件一致
- [ ] 如果是 UI 改动，附截图

---

<p align="center">
  <sub>Made with ✦ by Tangzishun-Li and contributors</sub>
</p>