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

## 四、R8 追加（2026-08-25 下午）：合成层病灶——动画背景 × 毛玻璃面板

> 前七项修完复测仍卡 → 无头 A/B 实验定位到**第二层病灶**：
> 卡顿不烧 JS（LoAF 脚本归因为空、longtask 全是渲染段），烧的是 GPU backdrop 重投影。

### 8. 星云光斑永动动画 × 数百层卡片毛玻璃 ★★★ 滚动/悬停掉帧主因
- 机制：`.nebula .aur` 4 个 40–54vw blur(80px) 光斑以 nebA/B/C keyframes **永不停歇地位移缩放**
  （transform 动画=合成器每帧重绘该层）；应用界面 #topbar/#sidebar/#selbar/.modal 及
  **每张书签卡**都挂 backdrop-filter——身后任何像素持续位移都会强制浏览器对全部玻璃层
  **每帧重新采样重投影**。300 书签时实测 `#content` 内生效 backdrop-filter 元素 **602 个**
  （thumb-card 14px + thumb-favi 8px + card-rank 4px + card-star 5px，每卡 2–3 层）。
- 修复（观感无损优先级排序）：
  a. `html.sky-still` 应用态冻结光斑动画（enterApp 挂类；CSS `animation:none`）。
     落地页是展示面、玻璃覆盖少，**保留完整动效**；另补 prefers-reduced-motion 全局降级。
  b. 卡片级玻璃全部撤除改近不透明底色：thumb-card 14px / thumb-favi 8px→88% 底色 /
     card-rank 4px→78% 底色 / fsec chip 5px→78% 底色。顶栏/侧栏/弹层等「大面积、低频变化」
     玻璃保留（数量个位数，成本可忽略）。
- 教训（已记入技能）：**毛玻璃的成本模型不是「层数×面积」而是「背后像素动不动」**。
  静态背景上千层玻璃也只付一次采样；背景一动，每一层都变成逐帧税。

### 9. 搜索防抖双保险确认（无重复渲染）
- 正源与产物均已是 140ms 尾沿防抖版（本轮尝试再修时 patch 失败→发现已修）；
  grep 确认全仓仅此一个 input 监听器，无旧版残留双绑。

## 五、验证记录（R8）

- 双构建全绿 + GUARD OK + 幂等复跑字节稳定 + 冲突标记清零 + `node --check` 22 文件清零
- 运行时（300 书签种子库，扩展产物 newtab.html）：
  - `#content` 生效 backdrop-filter：**602 → 0**（顶栏/侧栏玻璃保留）
  - 进应用后光斑 animationName：nebA/B/C → none；落地页 4 个 running 保留 ✓（真首启链路专测）
  - renderMain avg：23.9ms → 19.5ms；搜索派发同步耗时 ~0（防抖后置）
  - 空闲 longtask：[198,124,153]ms → **[]**；滚动 longtask []，FPS 稳定
- 单文件版 file:// 冒烟：bootDone 清除→真首启落地页动画在→进入即冻结 ✓

## 六、R8 遗留建议

1. `.thumb-bg` 的 filter:blur(22px) 大模糊底图仍在（每卡一张静态大模糊图，静态成本一次，
   但数百张同时上屏的首次光栅化不小）；若低端机仍有首屏抖动，可换预模糊占位或降为纯色渐变。
2. renderMain 全量重建仍是最大交互成本（见上轮建议 1，方向不变）。
3. 若未来给 settings.sky 加「应用内也动」档位，务必同时给出「关卡片玻璃」联动开关，
   否则等于恢复本病灶。
