# Star Reader 性能体检报告（插件卡顿专项）

日期：2026-08-24 · 触发：用户反馈「浏览器插件里感觉性能不太好，有点卡」
范围：extension/newtab.html 运行链路（正源 star-reader.html → 双构建产物）
方法：定时器/刷新循环全形式盘点（rAF/setInterval/setTimeout/事件监听/Mirror 写路径）+ 逐点读上下文定级

> **R7-A 转正记录（2026-08-25）**：七项修复已由 wip/perf-persist-starfield-20260824(c7feb47)
> 以 main(7c9a035) 为基底语义移植转正（分支 orbitab/t_1025a637-r7-a）。改动仅
> star-reader.html 主逻辑 script 块 + extension/js/ext-bridge.js __srMirror 写路径 +
> 本文档；同步策略语义零触碰。验收：19 个 script 块抽取 node --check 全绿（block2/block20
> 为既有裸 `</script>` 报表死文本伪影，与未改 main 基线完全一致）；ext-bridge node --check 绿；
> 移植区与 c7feb47 代码形状逐段比对 IDENTICAL；addBookmark/deleteBookmark/墓碑/pushDiffs
> 删除语义零触碰自查通过。

---

## 一、结论速览

| # | 病灶 | 级别 | 状态 |
|---|---|---|---|
| 1 | 星空背景 Canvas 无条件 60fps 永久重绘 | ★★★ 常驻 CPU/GPU 大头 | ✅ 已修 |
| 2 | ext-bridge 镜像每次 persist 全量 JSON 序列化×3 | ★★★ 大库主线程卡顿 | ✅ 已修 |
| 3 | 搜索框每键全量重渲染（renderMain+renderSidebar） | ★★ 打字必卡 | ✅ 已修 |
| 4 | afterRender 高频触发缩略图回填风暴 | ★★ 连续操作卡顿 | ✅ 已修 |
| 5 | persistSoon 纯尾沿防抖（连续操作期间零落盘+突发大写） | ★ 写放大/突发冻结 | ✅ 已修 |
| 6 | 落地页视差 mousemove 应用期白跑 querySelector | ★ 微 | ✅ 已修 |
| 7 | renderMain/renderSidebar 重复声明（补丁残留） | 卫生 | ✅ 已清 |

## 二、逐项细节（证据为修复前行号）

### 1. 星空动画 —— 常驻性能大头
- 位置：base.js `starfield` IIFE（正源 ~5788 行）
- 问题：`frame()` 尾部无条件 `requestAnimationFrame(frame)` → 新标签页整个生命周期 60fps 重绘；每帧 clearRect + ~300 星逐个 sin()+arc 填充 + **4~7 个 hero 星每帧 createRadialGradient**（Canvas 最贵调用之一）+ 静态星座线每帧重描。
- 修复：
  - rAF 帧率钳制 ~30fps（时间戳驱动，运动速度按 dt 缩放，视觉几乎无差）
  - `document.hidden` 时暂停推进（lastTs 归零，恢复时跳过积压）
  - 星座层预渲染进离屏 canvas（每帧一次 drawImage）
  - hero 光晕贴图缓存（仅半径变化帧重建），替代每帧径向渐变
  - resize 走 rAF 合并；**首绘同步执行**（保底静态星空，防 rAF 异常黑屏）
- 收益估算：GPU 合成与脚本执行量约减半，标签页隐藏时归零。

### 2. 镜像桥三连序列化
- 位置：ext-bridge.js:59-71（旧）
- 问题：应用每次 persist 后 `JSON.stringify(db)` ×1 + `JSON.parse` ×2 + chrome.storage.local.set。300 书签级库每次编辑都全量跑三遍序列化。
- 修复：500ms「在途合并」（窗口内只保留最新快照只发一次）；pushDiffs 直接复用已解析对象（省 2 次 parse）；storage 直写对象省 stringify→parse 往返；pagehide 兜底冲刷防丢尾。
- 配合 #5 后：连续操作从「120ms 一发全量三连」变为「≥800ms 一发合并写」。

### 3. 搜索每键全量重渲染
- 位置：base.js:1734（旧）
- 修复：~140ms 尾沿防抖；清空搜索仍即时渲染；renderAll 自带 rAF 合并兜底。

### 4. 缩略图回填风暴
- 位置：afterRender → wireThumbBackfill（正源 ~6231 行）
- 问题：连续操作时 renderAll 每帧触发 afterRender，每轮全量遍历卡片并逐个 ThumbnailService.get（命中缓存的 dataURL 也反复 JSON.parse）。
- 修复：rAF + requestIdleCallback(timeout 300ms) 合并调度，一轮渲染至多回填一次。

### 5. persistSoon 合并窗口
- 位置：base.js:116（旧）
- 旧语义：纯尾沿 120ms——连续 touch 期间计时不断重置，**一次都不落盘**，停手瞬间突发一次全量大写（主线程长任务）。
- 新语义：首触起算 800ms 内强制合并为一次写（窗口内至多丢 800ms 数据，崩溃风险不变量级）；空闲单次操作保持 ~120ms 即时落盘。

### 6. 落地页视差守卫
- mousemove 高频回调里加 `!window.__srBootDone` 短路：进入应用后不再每次移动鼠标白跑 querySelector('.orbit')。

## 三、验证记录

- `node build-inline.js` + `node build-extension.js` 全绿；GUARD OK；19 脚本块抽取正常
- `node --check extension/js/*.js` 22 文件清零；冲突标记清零
- 无头冒烟：网页版/扩展版加载无控制台错误；renderAll/__srMirror/wireThumbBackfill 就位
- canvas 同步首绘落画确认（toDataURL 非空）；搜索防抖路径无异常
- 事故链回归（技能配方）：addBookmark 带 icon → persist → takeSnapshot → 全库抹 icon → restoreSnapshot → **icon 恢复 ✓**

### 无头验证环境的坑（记入技能）
- 该 browser-use 无头环境 rAF 完全饿死（8 秒 0 回调）→ 任何 rAF 动画都无法在此观察活性，旧版同样静止；不是本次改动引入。
- `toDataURL().length` 比对不可靠（不同像素可压出同长 PNG），需全串比对。

## 四、遗留建议（本轮未动，按需再战）

1. **renderMain 全量重建**：任何小改都 innerHTML 重建整视图（数百卡时仍是最大交互成本）。方向：卡片级 diff/复用，或至少文件夹内局部刷新。
2. **updateDbByteEstimate 每 persist 一次全量 stringify**：仅为仪表盘字节数，可用增量估算或降频。
3. **graph-view 力导向**：已有 alphaMin 收敛停帧，良好；拖拽时 alpha 重提属预期，无需处理。
4. **thumbnail prefetch**：250ms/个限流+自清，健康；若 NAS 截图层启用注意失败重试别绕过负缓存。
5. settings.sky 若加「静态星空/关动画」档，可直接复用 visibilitychange 暂停机制。
