# Star Reader NAS — Docker 部署与 Docker Hub 发布指南

> **版本**: v3.0.0  
> **适用**: NAS 用户（群晖 / TrueNAS / 自建 Linux）  
> **目标**: 让你从「不知道 Docker Hub 是什么」到「NAS 上跑通服务」

---

## 目录

1. [整体架构思维导图](#1-整体架构思维导图)
2. [Docker 核心概念速览](#2-docker-核心概念速览)
3. [项目准备好了吗？](#3-项目准备好了吗)
4. [如何上传镜像到 Docker Hub](#4-如何上传镜像到-docker-hub)
5. [NAS 端：一行 YML 拉取部署](#5-nas-端一行-yml-拉取部署)
6. [端口处理](#6-端口处理)
7. [防火墙配置](#7-防火墙配置)
8. [完整操作流程图](#8-完整操作流程图)
9. [常见问题 FAQ](#9-常见问题-faq)

---

## 1. 整体架构思维导图

```mermaid
mindmap
  root((Star Reader NAS))
    Docker 镜像
      构建
        Dockerfile
        Node.js + Chromium
      发布
        Docker Hub
        docker push
      拉取
        NAS Docker 套件
        docker pull
    服务功能
      书签同步
        Push / Pull / Merge
      链接健康检测
        HTTP 状态码
        Puppeteer 截图
      内容抓取
        Readability 提取
        AI 摘要
      RSS 聚合
        发现 / 转换
    部署方式
      Docker Compose
        YML 声明式
        一键启动
      数据持久化
        Volume 挂载
        /data 目录
    安全
      API Key 认证
      防火墙规则
      非 root 运行
```

---

## 2. Docker 核心概念速览

在开始之前，先快速对齐几个核心概念：

| 概念 | 类比 | 说明 |
|------|------|------|
| **Dockerfile** | 菜谱 | 描述如何构建镜像的指令文件 |
| **Image（镜像）** | 蛋糕 | 打包好的应用运行环境，不可变 |
| **Container（容器）** | 蛋糕切块 | 镜像的运行实例，可启动/停止 |
| **Docker Hub** | App Store | 公共镜像仓库，可上传/下载 |
| **docker-compose.yml** | 一键启动脚本 | 声明式配置，定义服务如何运行 |
| **Volume（卷）** | 外挂硬盘 | 容器内外数据持久化的桥梁 |

### 它们之间的关系

```mermaid
flowchart LR
    A[Dockerfile] -->|docker build| B[Image 镜像]
    B -->|docker push| C[Docker Hub 仓库]
    C -->|docker pull| D[NAS 本地镜像]
    B -->|docker run| E[Container 容器]
    F[docker-compose.yml] -->|docker compose up| E
    G[Volume /data] -->|挂载| E
    H[.env 环境变量] -->|配置| E
```

---

## 3. 项目准备好了吗？

### ✅ 已就绪清单

| 检查项 | 状态 | 说明 |
|--------|------|------|
| Dockerfile | ✅ | 基于 `node:20-slim`，含 Chromium + CJK 字体 |
| docker-compose.yml | ✅ | 声明了服务、端口、卷、环境变量 |
| .env.example | ✅ | 所有可配置项已列出默认值 |
| 健康检查 | ✅ | 内置 `/api/health` 端点 |
| 数据持久化 | ✅ | Volume 挂载 `/data` |
| 安全加固 | ✅ | 非 root 用户、`no-new-privileges`、内存限制 |

### ⚠️ 还需要你做的事

| 事项 | 说明 |
|------|------|
| Docker Hub 账号 | 去 [hub.docker.com](https://hub.docker.com) 注册一个 |
| 镜像命名 | 决定你的仓库名，例如 `你的用户名/star-reader-nas` |
| API Key（可选） | 如果希望鉴权，设置一个强密码 |

---

## 4. 如何上传镜像到 Docker Hub

### 4.1 注册 Docker Hub 账号

1. 访问 [https://hub.docker.com](https://hub.docker.com)
2. 点击 **Sign Up**，填写用户名、邮箱、密码
3. 验证邮箱后登录
4. 建议开启 **两步验证（2FA）** 保护账号

### 4.2 创建仓库

```mermaid
flowchart TD
    A[登录 Docker Hub] --> B[点击 Create Repository]
    B --> C[填写仓库名\n例如 star-reader-nas]
    C --> D[设置 Visibility\nPublic 公开 / Private 私有]
    D --> E[点击 Create]
```

> **仓库命名规范**: `<DockerHub用户名>/<镜像名>`  
> 例如: `litz/star-reader-nas`

### 4.3 本地构建并推送

在项目 `docker/` 目录下执行以下步骤：

```bash
# 1. 登录 Docker Hub
docker login

# 2. 构建镜像（注意最后的 . 表示当前目录）
docker build -t 你的用户名/star-reader-nas:latest .

# 3. 推送到 Docker Hub
docker push 你的用户名/star-reader-nas:latest
```

### 4.4 完整推送流程图

```mermaid
flowchart TD
    A[cd docker/] --> B[docker login]
    B --> C{登录成功?}
    C -->|否| Z[检查用户名/密码]
    C -->|是| D[docker build -t user/star-reader-nas:latest .]
    D --> E[构建中...\n安装 Node.js\n安装 Chromium\n安装依赖\n复制代码]
    E --> F[docker push user/star-reader-nas:latest]
    F --> G[推送层 1/10...]
    G --> H[推送完成 ✅]
    H --> I[NAS 上 docker pull 即可]
```

### 4.5 版本管理建议

```bash
# 推送时打版本号（推荐）
docker build -t 你的用户名/star-reader-nas:3.0.0 .
docker push 你的用户名/star-reader-nas:3.0.0

# 同时更新 latest
docker tag 你的用户名/star-reader-nas:3.0.0 你的用户名/star-reader-nas:latest
docker push 你的用户名/star-reader-nas:latest

# 更新后 NAS 拉取新版本
docker pull 你的用户名/star-reader-nas:latest
docker compose up -d
```

---

## 5. NAS 端：一行 YML 拉取部署

### 5.1 回答你的核心疑问

> **问**: 是不是只需要填个 YML 类型的文档，它自己就会去拉取？

**答**: 是的！完全正确。你只需要一个 `docker-compose.yml` 文件，Docker 会自动：
1. 从 Docker Hub 拉取镜像
2. 创建容器
3. 挂载数据卷
4. 启动服务

### 5.2 方式一：使用 Docker Hub 镜像（推荐）

在 NAS 上新建一个目录（如 `/volume1/docker/star-reader`），然后创建 `docker-compose.yml`：

```yaml
version: "3.8"

services:
  star-reader:
    image: 你的用户名/star-reader-nas:latest   # ← 从 Docker Hub 拉取
    container_name: star-reader-nas
    restart: unless-stopped
    ports:
      - "3721:3721"       # ← 左边是 NAS 端口，可自定义
    volumes:
      - ./data:/data      # ← 数据持久化到当前目录的 data 文件夹
    environment:
      - PORT=3721
      - DATA_DIR=/data
      - API_KEY=          # ← 设置密码（可选）
      - CHECK_TIMEOUT=12000
      - CONCURRENCY=3
      - SCREENSHOT_TTL=604800000
      - CONTENT_TTL=2592000000
      - LLM_API_URL=
      - LLM_API_KEY=
      - LLM_MODEL=gpt-4o-mini
    shm_size: "256mb"
    security_opt:
      - no-new-privileges:true
    deploy:
      resources:
        limits:
          memory: 512M
```

然后执行：

```bash
cd /volume1/docker/star-reader
docker compose up -d
```

### 5.3 方式二：本地构建（不推荐 NAS 使用）

如果你非要本地构建（需要把 Dockerfile 和源码传到 NAS）：

```yaml
version: "3.8"

services:
  star-reader:
    build: .              # ← 用 Dockerfile 本地构建
    image: star-reader:local
    container_name: star-reader-nas
    restart: unless-stopped
    ports:
      - "3721:3721"
    volumes:
      - ./data:/data
    environment:
      - PORT=3721
      - DATA_DIR=/data
      - API_KEY=
    shm_size: "256mb"
```

```bash
docker compose up -d --build
```

### 5.4 NAS 部署流程图

```mermaid
flowchart TD
    A[NAS 新建目录\n/volume1/docker/star-reader] --> B[创建 docker-compose.yml]
    B --> C{选择部署方式}
    C -->|Docker Hub 拉取| D[填写 image: user/star-reader-nas:latest]
    C -->|本地构建| E[填写 build: . 并上传源码]
    D --> F[docker compose up -d]
    E --> F
    F --> G[Docker 检查本地镜像]
    G --> H{镜像存在?}
    H -->|否| I[从 Docker Hub 拉取]
    H -->|是| J[创建容器]
    I --> J
    J --> K[挂载 Volume /data]
    K --> L[启动 Node.js 服务]
    L --> M[监听端口 3721]
    M --> N[服务就绪 ✅]
    N --> O[Star Reader 配置 NAS 地址]
```

### 5.5 常用管理命令

| 操作 | 命令 |
|------|------|
| 启动服务 | `docker compose up -d` |
| 停止服务 | `docker compose down` |
| 查看日志 | `docker compose logs -f` |
| 重启服务 | `docker compose restart` |
| 更新镜像 | `docker compose pull && docker compose up -d` |
| 进入容器 | `docker exec -it star-reader-nas sh` |
| 备份数据 | `cp -r ./data ./backup_$(date +%Y%m%d)` |

---

## 6. 端口处理

### 6.1 端口映射说明

Docker 端口映射格式为 `宿主机端口:容器端口`：

```yaml
ports:
  - "3721:3721"    # 宿主机端口:容器端口
```

| 端口 | 角色 | 是否可改 | 说明 |
|------|------|----------|------|
| **3721**（容器端口） | 服务监听端口 | ❌ 固定 | 代码中 `EXPOSE 3721` 硬编码 |
| **3721**（宿主机端口） | 外部访问端口 | ✅ 可改 | 改成别的也行，如 `8080:3721` |

### 6.2 端口自定义示例

```yaml
# 如果你想用 8080 对外暴露
ports:
  - "8080:3721"    # 访问 http://NAS-IP:8080

# 如果 3721 已被占用，改成 3722
ports:
  - "3722:3721"    # 访问 http://NAS-IP:3722
```

### 6.3 端口占用检查

```bash
# Linux / NAS 上检查端口是否被占用
netstat -tlnp | grep 3721
# 或
lsof -i :3721
```

### 6.4 端口对照表

```mermaid
flowchart LR
    subgraph 外部访问
        A[浏览器 / Star Reader] -->|http://NAS-IP:3721| B[NAS 3721 端口]
    end
    subgraph Docker
        B -->|转发| C[容器 3721 端口]
        C --> D[Node.js Express]
    end
```

---

## 7. 防火墙配置

### 7.1 是否需要开放防火墙？

| 场景 | 是否需要 | 说明 |
|------|----------|------|
| **NAS 在内网，仅自己用** | ❌ 不需要 | 内网设备互访不受防火墙限制 |
| **NAS 在内网，多设备用** | ❌ 不需要 | 同上 |
| **需要从外网（手机4G）访问** | ✅ 需要 | 必须开放端口 + 建议配合 VPN |
| **NAS 暴露在公网** | ✅ 必须 | 需要严格防火墙规则 + HTTPS |

### 7.2 内网场景（推荐）

**什么都不用做。** 你的 NAS 和手机/电脑在同一个路由器下，直接通过内网 IP 访问即可：

```
http://192.168.1.100:3721    # 假设 NAS 内网 IP 是 192.168.1.100
```

### 7.3 外网访问场景

如果你需要从外网访问，有两种方案：

#### 方案 A：端口转发 + 防火墙（简单但不够安全）

```mermaid
flowchart LR
    A[手机 4G] -->|公网IP:3721| B[路由器]
    B -->|端口转发 3721| C[NAS 192.168.1.100:3721]
    C --> D[Docker 容器]
```

**路由器设置**:
1. 登录路由器管理界面
2. 找到「端口转发」或「虚拟服务器」
3. 添加规则：外部端口 3721 → 内部 IP `192.168.1.100` 端口 `3721`
4. 协议：TCP

**防火墙规则**:

```bash
# 如果 NAS 是 Linux，用 iptables 限制访问 IP
iptables -A INPUT -p tcp --dport 3721 -s 你的公网IP -j ACCEPT
iptables -A INPUT -p tcp --dport 3721 -j DROP

# 或用 ufw（更简单）
ufw allow from 你的公网IP to any port 3721
```

#### 方案 B：VPN / Tailscale（强烈推荐 ✅）

```mermaid
flowchart LR
    A[手机 4G] -->|VPN 隧道| B[Tailscale 内网]
    B -->|100.x.x.x:3721| C[NAS Tailscale IP]
    C --> D[Docker 容器]
```

**优势**:
- 不需要开放任何端口
- 端到端加密
- 配置极简

**Tailscale 部署**:
```bash
# NAS 上安装 Tailscale
curl -fsSL https://tailscale.com/install.sh | sh
tailscale up

# 然后在任何设备上安装 Tailscale 客户端
# 通过 Tailscale IP（100.x.x.x）直接访问服务
```

### 7.4 安全建议优先级

```mermaid
flowchart TD
    A[安全方案] --> B{是否外网访问?}
    B -->|否| C[✅ 内网直连\n无需任何配置]
    B -->|是| D{选择方案}
    D -->|最安全| E[🔒 Tailscale VPN\n零开放端口]
    D -->|次安全| F[🔐 反向代理 + HTTPS\nNginx + Let's Encrypt]
    D -->|一般| G[⚠️ 端口转发 + IP白名单\n必须设置 API_KEY]
```

### 7.5 必须设置 API Key 的场景

只要满足以下任一条件，**务必设置 `API_KEY`**：

- 端口映射到非标准端口但仍在内网
- 路由器做了端口转发
- 使用了反向代理
- 任何情况下镜像端口暴露给他人

在 `docker-compose.yml` 中设置：

```yaml
environment:
  - API_KEY=your-super-secret-key-here
```

---

## 8. 完整操作流程图

### 8.1 开发者（你）的操作流程

```mermaid
flowchart TD
    A[本地修改代码] --> B[cd docker/]
    B --> C[docker build -t user/star-reader-nas:3.0.0 .]
    C --> D[docker push user/star-reader-nas:3.0.0]
    D --> E[docker tag user/star-reader-nas:3.0.0 user/star-reader-nas:latest]
    E --> F[docker push user/star-reader-nas:latest]
    F --> G[镜像已发布到 Docker Hub ✅]
```

### 8.2 NAS 用户的操作流程

```mermaid
flowchart TD
    A[SSH 登录 NAS 或打开 Docker 套件] --> B[创建目录\nmkdir -p ~/docker/star-reader]
    B --> C[创建 docker-compose.yml\n填写 image 和配置]
    C --> D[docker compose up -d]
    D --> E[等待拉取镜像\n约 200MB，1-3 分钟]
    E --> F[docker compose logs -f\n确认启动成功]
    F --> G[浏览器访问\nhttp://NAS-IP:3721/api/health]
    G --> H{返回 ok?}
    H -->|是| I[✅ 服务就绪]
    H -->|否| J[检查日志排查]
    I --> K[Star Reader 配置\nNAS 地址 + API Key]
```

### 8.3 更新服务流程

```mermaid
flowchart LR
    A[有新版本] --> B[docker compose pull]
    B --> C[docker compose down]
    C --> D[docker compose up -d]
    D --> E[✅ 更新完成]
```

---

## 9. 常见问题 FAQ

### Q1: Docker Hub 免费吗？

| 计划 | 价格 | 私有仓库 | 公开仓库 |
|------|------|----------|----------|
| Free | ¥0 | 1 个 | 无限 |

**结论**: 公开镜像完全免费，放心用。

### Q2: 镜像构建失败怎么办？

```bash
# 查看详细构建日志
docker build --no-cache -t test-build .

# 常见原因：
# 1. 网络问题（npm install 超时）→ 换源或使用代理
# 2. 磁盘空间不足 → docker system prune -a
# 3. Dockerfile 语法错误 → 检查缩进和指令
```

### Q3: NAS 上 docker compose 和 docker-compose 的区别？

| 命令 | 说明 |
|------|------|
| `docker-compose` | V1 版本（Python 编写，已弃用） |
| `docker compose` | V2 版本（Go 编写，内置于 Docker） |

**建议**: 统一使用 `docker compose`（中间没有横杠）。

### Q4: 数据丢了怎么办？

```bash
# 备份数据
cd /volume1/docker/star-reader
tar -czvf backup_$(date +%Y%m%d).tar.gz ./data

# 恢复数据
tar -xzvf backup_20260727.tar.gz
docker compose up -d
```

### Q5: 如何查看容器运行状态？

```bash
# 查看运行中的容器
docker ps

# 查看资源占用
docker stats star-reader-nas

# 查看日志
docker logs star-reader-nas --tail 100
```

### Q6: 群晖 NAS 怎么操作？

1. 安装 **Container Manager**（Docker 套件）
2. 打开 Container Manager → **项目** → **新增**
3. 选择路径，粘贴 `docker-compose.yml` 内容
4. 点击构建 → 启动

### Q7: 能不能用群晖的 GUI 直接拉镜像？

可以，但用 compose 更灵活。群晖 Container Manager 支持导入 compose 文件。

---

## 附录：环境变量完整参考

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `PORT` | `3721` | 服务监听端口 |
| `DATA_DIR` | `/data` | 数据存储目录 |
| `API_KEY` | _(空)_ | Bearer Token 鉴权，空 = 不鉴权 |
| `CHECK_TIMEOUT` | `12000` | 链接检测超时（毫秒） |
| `CONCURRENCY` | `3` | Puppeteer 并发页面数 |
| `SCREENSHOT_TTL` | `604800000` | 截图缓存有效期（毫秒，7天） |
| `CONTENT_TTL` | `2592000000` | 内容缓存有效期（毫秒，30天） |
| `LLM_API_URL` | _(空)_ | OpenAI 兼容 API 地址 |
| `LLM_API_KEY` | _(空)_ | LLM API 密钥 |
| `LLM_MODEL` | `gpt-4o-mini` | 使用的模型名称 |

---

> **文档版本**: v1.0 | **更新日期**: 2026-07-27  
> **项目**: Star Reader NAS Service v3.0.0
