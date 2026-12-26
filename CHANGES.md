# WristBili 性能 + 体积优化改动说明（CHANGES）

> 本仓库是 Velvetine13245/WristBili（AGPL-3.0）的 fork，原作者署名与 LICENSE 保留；下述改动均为在此基础上进行。

日期：2026-12-26
环境：Node v24.22.1、npm 11、aiot-toolkit 2.0.5
约束遵守：只改 JS / `.ux` / 资源；未引入新依赖、未改构建链、未改 UI 布局与接口签名；`LICENSE`、`README` 署名、`server/` 均未改动。

## 总结

| 指标 | 优化前 | 优化后 | 变化 |
|---|---:|---:|---:|
| `src/` 总大小 | 4,114,300 B | 1,259,855 B | **-2,854,445 B（-69.4%）** |
| `src/` 文件数 | 168 | 143 | -25 |
| `.rpk` 大小（debug 2.1.0） | 3,711,856 B | 1,075,567 B | **-2,636,289 B（-71.0%）** |

> 说明：本机沙箱禁止向项目上一级目录 `G:\projects` 写入，而 aiot build 固定会在 `../.temp_<项目名>` 建临时目录；因此构建是在工作区内的同源镜像目录中执行的（`src/`、`package.json` 等完全一致），产物已复制到 `dist/com.example.band.bilibili.lite.debug.2.1.0.rpk`，镜像目录和根目录构建产生的临时文件已清理。**未连真机**，真机观感由需求方验收。

---

## P0 — 资源体积

### 压缩 / 转换（原大小 → 新大小）

| 文件 | 原大小 (B) | 新大小 (B) | 处理方式 |
|---|---:|---:|---|
| `src/common/images/splash/splash_01.png` | 107,355 | 24,557 | PNG → JPEG q85，保持 336×480；引用改为 `.jpg` |
| `src/common/images/splash/splash_02.png` | 90,578 | 21,864 | 同上 |
| `src/common/images/splash/splash_03.png` | 259,403 | 44,043 | 同上 |
| `src/common/images/splash/splash_04.png` | 265,775 | 57,635 | 同上 |
| `src/common/images/splash/splash_05.png` | 100,185 | 24,452 | 同上 |
| `src/common/images/splash/splash_06.png` | 74,112 | 18,617 | 同上 |
| `src/common/images/splash/splash_07.png` | 196,218 | 38,762 | 同上 |
| `src/common/images/splash/splash_08.png` | 182,379 | 36,734 | 同上 |
| `src/common/images/splash/splash_09.png` | 245,674 | 44,358 | 同上 |
| `src/common/images/splash/splash_10.png` | 90,480 | 22,094 | 同上 |
| `src/common/images/icon.png` | 262,981 | 91,777 | PNG 512×512 → PNG 256×256（保留透明通道） |
| `src/common/images/icon_back.jpg` | 164,698 | 4,180 | JPEG 1920×1920 → 128×128 q85（页面显示约 26×26） |
| `src/common/images/settings_server.jpg` | 109,713 | 1,861 | JPEG 1920×1920 → 110×110 q85（页面显示约 55×55） |

- 启动图小计：1,612,159 B → 333,116 B（-79.3%）。
- 10 张启动图逐张检查了尺寸（均 336×480）和显示效果，文字（如 Bilibili World / Bilibili Macro Link / Merry Christmas 等）可辨认，无明显糊字。
- `Splash/splash.ux` L19、L76、L80 与 `SelectSplash/selectsplash.ux` L14-L50 的启动图路径已同步改为 `.jpg`；`src/manifest.json` 的 `icon` 仍为 `/common/images/icon.png`，无需改引用。

### 已删除的未引用资源（26 个，共 1,162,956 B）

全仓（`src/`、`index.html`、`README.md`、`assets/` 等，排除 `SPEC.md` 文档本身）检索确认无引用；`level_bili_0..6.png` 被 `My/my.ux` 动态拼接引用，**已保留**。

| 文件 | 大小 (B) | 说明 |
|---|---:|---|
| `bg_postcomment.jpg` | 54,361 | 无引用，已删除 |
| `bg_yellow.png` | 29,146 | 无引用，已删除 |
| `error_network.png` | 53,859 | 无引用，已删除 |
| `icon_128.png` | 27,389 | 无引用，已删除 |
| `icon_256.png` | 84,084 | 无引用，已删除 |
| `icon_32.png` | 2,720 | 无引用，已删除 |
| `icon_48.png` | 5,418 | 无引用，已删除 |
| `icon_512.png` | 262,981 | 与优化前 `icon.png` 字节完全相同，无引用，删除；保留 `icon.png` 并压缩 |
| `icon_64.png` | 8,880 | 无引用，已删除 |
| `icon_comic.jpg` | 81,623 | 无引用（实际使用 `icon_manga.png`），已删除 |
| `icon_comic.png` | 30,703 | 无引用，已删除 |
| `icon_loading.png` | 394 | 无引用，已删除 |
| `icon_message_white.png` | 629 | 无引用，已删除 |
| `level_0.png` ~ `level_6.png` | 24,367 | 7 个旧等级图无引用（实际使用 `level_bili_*`），已删除 |
| `loading.jpg` | 40,107 | 无引用，已删除 |
| `splash.jpg` | 18,654 | 无引用，已删除 |
| `splash_bg.png` | 55,928 | 无引用，已删除 |
| `vid_fullscreen.jpg` | 92,896 | 无引用，已删除 |
| `vid_pause.jpg` | 84,385 | 无引用，已删除 |
| `vid_play.jpg` | 203,992 | 无引用（`SPEC.md` 列出但代码中未使用；实际暂停图标为 `vid_pause_new.png`），已删除 |

**实测**：全部图片改动后重新构建成功，构建产物中的图片资源正常；启动图与图标已人工查看清晰度。

---

## P0 — 全屏播放页弹幕（`src/Fullscreen/fullscreen.ux`）

| 位置 | 改动 | 预期收益 | 实测 |
|---|---|---|---|
| L122 | 新增 `maxDanmaku: 10`，同屏上限从 20 降到 10（初始最多 7 条，与 7 条弹幕轨道匹配） | 节点数减半，渲染/布局压力下降 | 构建通过 |
| L608-L705 | `loadDanmakuV2` 改为先查缓存；protobuf 解析量 `150 → 70`（L640 附近），XML 兜底 `count < 70`；新增 `applyDanmakuList` / `fetchDanmakuV2`，解析结果按 `danmaku_<cid>_1` 缓存 30 分钟 | 进页同步解析量减半；重进页面不再重复请求/解析 | 构建通过；缓存逻辑通过 mock 测试 |
| L809-L830 | `startDanmakuScroll`：`setInterval` 从 50ms 降为 **65ms（约 15fps）**；支持 `preservePosition` 从后台返回时保留现有弹幕位置 | 每秒 tick 20 → 15 次，CPU 下降约 25% | 构建通过 |
| L832-L884 | `releaseOneDanmaku` 支持传入生成中的数组，复用同一批 item 对象；上限判断加入 | 减少对象分配 | 构建通过 |
| L886-L933 | `tickDanmaku` 移除每 tick 的 `newItems = []`，改为**原地修改 `item.left`**、原地压缩数组（`items.length = write`），仅增删成员时才 `slice(0)` 通知一次；释放节拍 10 → 8 tick | 消除每 50ms 全量数组分配/赋值，弹幕移动更省 CPU | 构建通过；逻辑静态检查 |
| L1051-L1066、L1111/L1122/L1177/L1188/L1236/L1249/L1291 | 全屏页 7 处点赞/投币/收藏重试 `setTimeout` 统一由 `scheduleRetry` 记录，`fullCleanup` L1332 清理 | 页面销毁后不再有残留重试回调 | 构建通过 |

保留逻辑：`toggleDanmaku`（开关与持久化）、`stopDanmakuScroll`、清空 `activeDanmaku` 的行为不变；`showDanmaku` 控制层仍在。

---

## P0 — 帧播放循环（`src/Fullscreen/fullscreen.ux`）

| 位置 | 改动 | 预期收益 | 实测 |
|---|---|---|---|
| L935-L956 | 合并 `restartPlayback` 与 `startPlayback` 的 timer 逻辑：统一走 `startFrameTimer()` / `stopFrameTimer()`，每次启动先清旧 timer，杜绝双 timer | 修复潜在重复计时，切速度更可靠 | 构建通过 |
| L944-L988 | `advanceFrame` 中进度条每 2 帧或回到首帧才调用 `updateProgress`；`updateProgress` L990 仅在宽度变化时赋值 | 进度 update 次数约降为 1/2，少一次 setData/重绘 | 构建通过 |
| L5-L7、L958-L966、L1385 | 模板新增 3 个 1×1 透明隐藏 `<image>` 绑定 `preloadFrame1/2/3`，每帧更新为接下来 3 帧 URL，走 Vela 图片组件缓存预加载（Vela 无独立 `@system.image` 预加载 API，采用隐藏 image 触发框架缓存这一 Vela 支持的方式） | 下一帧切换更快、减少黑帧/闪烁 | 构建通过；真机效果待验 |
| L1300-L1312 | `togglePause` 暂停时 `stopFrameTimer()`，继续时恢复 timer | 暂停时不再空转定时器 | 构建通过 |
| L160-L188、L1326-L1359 | 新增 `onHide` 暂停帧/弹幕/轮询并清重试 timer，`onShow` 恢复；`onBackPress`/`back`/`onDestroy` 的 `fullCleanup` 统一清理 frame/danmaku/serverPoll/retry 及预加载字段 | 离开、隐藏、销毁都无残留 timer | 构建通过 |
| L301-L346、L466-L531 | 视频详情/视频快照接入缓存（`view_<bvid>` 10 分钟、`shot_<cid>` 30 分钟），进入全屏页可直接复用缓存 | 减少重复网络请求与解析 | 构建通过 |

---

## P1 — 网络层（`src/common/scripts/fetchbridge.js`）

| 位置 | 改动 | 预期收益 | 实测 |
|---|---|---|---|
| L1006-L1014 | `fetch()` 默认走 `@system.fetch` 直连；仅当用户在设置/网桥页显式启用网桥且握手就绪（`enabled && connected && handshakeDone`）时才走 `bridgeFetch`；网桥未就绪/发送失败自动降级直连，原协议逻辑完整保留 | 默认直连少一次 interconnect 握手与分片/ACK 开销 | 构建通过；单测编解码 |
| L91-L132 | `bytesToUtf8` 改为按 4096 码元分块 `String.fromCharCode.apply` 批量拼接，消除逐字节 `+=` | 大响应 UTF-8 解码字符串拼接开销大幅下降 | Node 单测：中英文/emoji/长文本与 `Buffer.from(...,'utf8')` 结果一致 |
| L42-L89、L134-L143 | `base64Decode` 改用 256 项查表 + 尾部处理；`hexDecode` 预分配数组 | base64/hex 解码避免 `indexOf` 与 `push` 开销 | Node 单测通过（有无 padding、多字节字符、长文本） |
| L459-L500 | `directFetch` 对 `json` 响应只 `JSON.parse` 一次（若底层返回字符串则转对象），调用方直接拿对象；`bytes` 模式保持原数组转换 | 避免同一响应反复 parse/stringify | 构建通过；单测辅助函数 |
| L271-L288、L867-L893 | 握手超时重复设置先清旧 timer；`closeSession` 清理握手 timer 与分片重组 timer | 网桥关闭/销毁无残留 timer | 构建通过 |

调用签名 `fetchBridge.fetch(options)` 完全兼容，各页面无需改调用方式。

---

## P1 — 数据缓存（新增 `src/common/scripts/cachestore.js`）

新模块：内存对象 + `@system.storage` 持久化；带 TTL；存储 key 用 `bc1_` + djb2 哈希（避免超长/中文 key 风险）；命中内存同步回调，未命中读 storage 并只解析一次后写入内存；维护索引 key，支持 `clearAll()`。

| 文件 / 位置 | 改动 | TTL / 旁路 | 预期收益 | 实测 |
|---|---|---|---|---|
| `src/common/scripts/cachestore.js` L1-L180 | 新增 `get/peek/set/remove/clearMemory/clearAll` | 通用 | 统一缓存层，减少重复请求与 `JSON.parse` | mock storage 单测 10 项通过 |
| `Home/home.ux` L355、L1109-L1176、L953-L979 | 首页推荐缓存 `home_<mode>_<page>`，只存页面需要的精简字段（标题/bvid/cid/封面/播放量）；`refresh()` 传 `force=true` 绕过缓存，`retryLoad()` 也强制刷新；`onShow` 恢复 spinner/图片/预加载 | 5 分钟；`cacheBypass` / `loadPopular(true)` | 二次进首页秒开，省 1 次大列表请求与解析 | 构建通过 |
| `Video/video.ux` L78、L352-L459、L752-L825 | 视频详情 `view_<bvid>`（10 分钟）、视频快照 `shot_<cid>`（30 分钟）、评论区 `comments_<aid>`（5 分钟）缓存；`cacheBypass` 可旁路；`fetchViewInfo`/`loadAidInfo` 共用同一份详情缓存 | 10 / 30 / 5 分钟 | 视频页/全屏页/评论页复用详情与快照，减少重复请求 | 构建通过 |
| `Comments/comments.ux` L27、L41-L155 | 共用 `view_<bvid>` 与 `comments_<aid>` 缓存；写入完整精简详情，避免覆盖成缺字段数据 | 10 / 5 分钟；`cacheBypass` | 评论页二次进入不再请求 view/reply | 构建通过 |
| `Search/search.ux` L107、L389-L490 | 搜索结果 `search_<type>_<kw>_<index>` 缓存精简结果，主/备接口分别缓存 | 5 分钟；`cacheBypass` | 重复搜索/切换 tab 少请求与解析 | 构建通过 |
| `Fullscreen/fullscreen.ux` L301-L346、L466-L531、L608-L705 | 弹幕解析结果 `danmaku_<cid>_1`（30 分钟）；视频详情 `view_<bvid>`、快照 `shot_<cid>` 与视频页共用 | 30 / 10 / 30 分钟 | 重进全屏页不重复拉取/解析弹幕 | 构建通过 |
| `Cache/cache.ux` L46、L145-L150 | “清除缓存”同时调用 `cacheStore.clearAll()` 清空新缓存层及索引 | - | 设置页清缓存行为覆盖新缓存 | 构建通过 |

---

## P2 — 页面与 timer 清理

逐个审计全工程 `setInterval` / `setTimeout`，统一在 `onHide` / `onDestroy`（及 `back`/`cleanup`）清理；可合并的帧 timer 已合并。

| 文件 | 原 timer | 处理（最终行号） | 实测 |
|---|---|---|---|
| `Fullscreen/fullscreen.ux` | `serverPollTimer`、`danmakuTimer`、`frameTimer`×2、7 处重试 timeout | 合并 frame timer 为 `startFrameTimer/stopFrameTimer`（L924-L956）；`onHide` L166 暂停并清 retry（L169-L176）；`onShow` 恢复（L178-L188）；`togglePause` L1300 停/启；`fullCleanup` L1326 统一清理 | 构建通过 |
| `Home/home.ux` | `spinTimer`、`preloadTimer`、`picTimer`、`liveRetryTimer` | L599-L622 新增 `onShow/onHide`，隐藏清 spinner/图片加载/预加载/直播重试，显示恢复；`onDestroy` L1351 再清；`startFramePreloader`/`startPicLoader` 防重复 timer | 构建通过 |
| `Video/video.ux` | `serverPollTimer`、`frameTimer`×2、7 处重试 timeout | 合并为 `startFrameTimer/stopFrameTimer/advanceFrame`（L924-L979）；`onHide` L196 清 timer/轮询/重试；`onShow` L176 恢复；`cleanupPlayback` L1787 全清 | 构建通过 |
| `Search/search.ux` | `cursorTimer`、`spinTimer` | `startCursorTimer/stopCursorTimer`（L168-L180）；`onHide` L164 清光标与 spinner；`back` L633、`onDestroy` L638 清理 | 构建通过 |
| `ChatDetail/chatdetail.ux` | `cursorTimer`、`refreshTimer`、2 处 timeout | `onShow/onHide` L109-L125 与 `onDestroy` L153-L163 清理光标/10s 轮询/滚动/重试 timer；`scrollTimer` L216、`retryTimer` L370 记录 id | 构建通过 |
| `Login/login.ux` | `timer`、3 处重试 timeout、登录成功回退 timeout | `schedulePageTimer/clearPageTimer` L57-L71；`onHide` L50 停轮询并清 timer；`onShow` L45 恢复轮询；`onDestroy` L372 清理 | 构建通过 |
| `My/my.ux` | `timer`、4 处重试 timeout | `schedulePageTimer/clearPageTimer` L144-L158；`onHide` L137、`onShow` L132、`onDestroy` L683 清理 | 构建通过 |
| `Manga/manga.ux` | `cursorTimer` | `start/stopCursorTimer` L111-L123；`onHide` L108、`back` L292、`onDestroy` L296 清理 | 构建通过 |
| `PostComment/postcomment.ux` | `cursorTimer` | `start/stopCursorTimer` L56-L68；`onHide` L53、`back` L165、`onDestroy` L169 清理 | 构建通过 |
| `PhoneFrames/phoneframes.ux` | `timer` | `onHide` L54 暂停并记录状态，`onShow` L48 恢复；`onDestroy` L190 清理 | 构建通过 |
| `Splash/splash.ux` | 5s 跳转 timeout | `onHide` L34 清除并记录剩余时间，`onShow` L21 恢复，`onDestroy` L85 清理 | 构建通过 |
| `Bridge/bridge.ux` | 100ms 刷新 timeout | `refreshTimer` L55、L115；`onHide` L59、`onDestroy` L65 清理并解绑状态回调 | 构建通过 |
| `Cache/cache.ux` | 300ms 重算 timeout | `calcTimer` L57、L162；`onHide` L61、`onDestroy` L67 清理 | 构建通过 |
| `Live/live.ux` | 3s 重试 timeout | `retryTimer` L62、L154；`onHide` L72、`onDestroy` L78 清理 | 构建通过 |
| `DownloadProgress/downloadprogress.ux` | 300ms 构建 timeout、500ms 震动 timeout | `buildTimer`/`vibrateTimer` L107-L108；`clearPageTimers` L120；`onHide` L114、`onDestroy` L117、`back` L458 清理 | 构建通过 |
| `common/scripts/fetchbridge.js` | 握手/请求/分片/重连 timeout | 握手重复设置先清旧 timer（L271）；`closeSession` 清握手与分片 timer（L867-L893） | 构建通过 |

未拆分任何巨型 `.ux` 文件，仅改逻辑。

---

## 验收记录

1. 依赖检查：项目原先无本地 `node_modules`；使用环境已安装的 `aiot-toolkit 2.0.5` 构建（未新增项目依赖），构建前根目录构建尝试产生的 `node_modules/.cache`、`debug.log` 已清理。
2. 构建命令：`aiot build`（开发模式）。根目录直接构建受沙箱限制无法创建上级临时目录，故在同源镜像目录执行；最终产物已放入 `dist/com.example.band.bilibili.lite.debug.2.1.0.rpk`。
3. 构建结果：`build success`，产出 `.rpk` 1,075,567 B（优化前 3,711,856 B）。
4. 静态 / 单元验证：
   - `fetchbridge.js` 的 `bytesToUtf8`、`base64Decode`、`hexDecode` 用 Node 对拍 `Buffer`（ASCII、中文、emoji、长文本、有无 padding）全部通过。
   - `cachestore.js` 用 mock storage 验证内存命中、storage 回读、TTL 过期、key 哈希、`clearAll` 共 10 项通过。
   - 图片引用全量扫描：无失效引用，删除资源均确认全仓无引用。
5. **未做**：真机帧率/弹幕流畅度/图片预加载效果实测（本机无手环），由需求方真机验收；`Video/Home` 缓存、全屏预加载真机表现同理。

## 拿不准 / 需需求方确认的点

- `vid_play.jpg`（204 KB）在 SPEC 中被点名“按显示尺寸压缩”，但全仓检索无任何引用；按“删了未引用的要列清单”原则已直接删除。如仍有外部/预留引用，请告知恢复。
- `icon.png` 由 512×512 缩到 256×256（依然保留透明通道，manifest 仍指向它）；若应用商店或桌面图标要求 512，可单独换回原图（仅影响 172 KB）。
- Vela 无独立图片预加载 API，帧预加载采用模板中 3 个 1×1 透明 `<image>` 触发图片组件缓存；如真机发现隐藏节点占用异常或预加载无收益，可删掉模板 3 行与 `updatePreloadFrames` 调用。
- 缓存层持久化 key 使用 `bc1_` 哈希键（避免超长/中文 key），并在“清除缓存”页接入 `clearAll()`；若希望“清除缓存”同时统计/展示这部分缓存大小，可后续补 UI 文案/统计。
- 缓存旁路：`Home` 的刷新/重试已绕过缓存；`Video/Comments/Search/Fullscreen` 提供 `cacheBypass` 属性（或 `force` 参数）可关闭读缓存，但当前这些页面没有“下拉刷新”按钮，仅保留开关能力。
- 弹幕 `tickDanmaku` 按需求改为原地修改 item 字段、仅在成员增删时通知数组；若真机 Vela 深层字段修改不触发重绘导致弹幕不移动，请反馈，可改回每 tick 通知（代价是增加少量数组分配）。

---

## 真机回归修复

日期：2026-12-26 晚（针对真机反馈：视频/全屏帧画面不显示、登录/账号二维码加载不出来）

### 根因结论

1. **二维码依赖外网图片服务**：`Login/login.ux`、`My/my.ux` 以及同样带二维码的 `WatchOnPhone/watchonphone.ux` 都把二维码交给 `api.qrserver.com` / `quickchart.io` / `chart.googleapis.com` 在线生成；手环网络里这些域名不可达，所以登录二维码必然加载失败。
2. **帧数据被缓存写入链路阻断**：`Video/video.ux`、`Fullscreen/fullscreen.ux` 在拿到 `videoshot` 后先调用 `cache.set('shot_<cid>', ...)`，再调用 `applyShotData()` 构建 `frameList`；原 `cachestore.js` 把完整 `shot`/`view` JSON 直接写入 Vela `@system.storage` 单个 key，真机上单值长度有限、写入可能失败或抛异常，且缓存读取没有超时兜底。一旦 `cache.set` 或 storage 回调异常，帧数据就不会落地，表现为进入视频/全屏页一直看不到帧画面。另外 View 详情缓存也存在同样的“先写缓存、后应用数据”顺序。
3. **首屏/恢复时序与边界问题**：Fullscreen 新增的 3 个隐藏预加载 `<image>` 初始 `src` 为空字符串；`Fullscreen.onShow` 未重新确保 `pageReady/tryStartPlayback()`；`Video.advanceFrame` 在首轮播放结束回绕时直接 `return`，会跳过第 0 帧；`fetchbridge.directFetch` 对真机 `responseType:'json'` 返回字符串/对象的差异处理不够稳；视频帧 URL 只升级了 `//` 未处理 `http://` 的 B 站图床地址。
4. **图片资源核对**：重新全仓核对删除清单和动态/拼接引用，`level_bili_0..6.png`、`splash/splash_01..10.jpg`、`icon.png`、`icon_back.jpg`、`settings_server.jpg` 等实际引用均存在；`level_0..6.png`、`loading.jpg`、`error_network.png` 等确实无任何代码/模板/CSS 引用，本次未恢复未引用文件，也未删除任何功能。

### 改动文件与修法

| 文件 | 改动 | 原因 / 修法 |
|---|---|---|
| `src/common/scripts/qrgen.js`（新增） | 本地纯 JS QR 生成器：Byte 模式、ECC M、Version 1-12，含 Reed-Solomon、定位/校正图形、格式/版本信息、8 种掩码评分和横向合并暗块渲染数据 | 不依赖任何外网服务；实测与 `qrcode` 库强制 Byte 模式下版本 1/4/5/8/9/12 矩阵逐位一致（含 80/130/169/170/270 字节 URL 及中文/emoji） |
| `src/Login/login.ux` | 用本地 `qrDots/qrSize` 点阵 `<div>` 替换在线 `<image>`；`updateQrImage()` 改为调用 `qrgen.encode(this.qrUrl)`；`switchQrSource` 改为本地重绘；增加生成失败提示；更新文案 | 二维码完全离线生成，登录页扫码可用 |
| `src/My/my.ux` | 同上接入本地二维码生成；保留刷新/检查登录/已导入 Cookie 流程 | 未登录状态下账号页可直接显示离线二维码 |
| `src/WatchOnPhone/watchonphone.ux` | 同步将 `api.qrserver.com` 替换为 `qrgen.encode(watchUrl, 160)` 本地点阵 | 保留“手机上看/手机看直播”功能，且不再依赖外网二维码图片 |
| `src/common/scripts/cachestore.js` | 重写持久化：大值按 240 字符分片写入 `bc1_<hash>_0..n`、元信息放 `bc1_<hash>`；读写全部 try/catch 包裹，失败只当未命中；读取加 1.5s 超时兜底；索引更新串行化；保留 TTL/内存命中/`peek`/`remove`/`clearAll` 接口 | 避免 Vela storage 单值长度限制、写入失败、并发索引竞态和不完整数据阻断页面；任何缓存异常都不再影响帧播放/页面流程 |
| `src/Fullscreen/fullscreen.ux` | 预加载 `<image>` 增加 `if` 条件避免空 `src`；`onShow` 重新执行 `tryStartPlayback()/resumeTimersAfterShow()`；`fetchViewThenShot`/`fetchVideoShot` 先 `applyViewData/applyShotData` 再 `cache.set`；新增安全 JSON 解析；B 站图床 `http://` 升级 `https://` | 修复帧数据被缓存写入阻断、页面恢复不启动帧 timer、空预加载图影响首屏、真机 JSON 返回值差异与明文图床 URL 问题 |
| `src/Video/video.ux` | 与全屏页同样调整缓存写入顺序与安全 JSON 解析；`applyViewInfo` 用 `cleanImageUrl` 清理封面；`startFrameTimer` 增加默认间隔；`advanceFrame` 首轮回绕时同步更新第 0 帧与进度；B 站图床 `http://` 升级 `https://` | 修复视频页帧播放回绕跳过第 0 帧、缓存写入/解析异常导致不构建帧列表，以及封面/帧 URL 兼容性问题 |
| `src/common/scripts/fetchbridge.js` | `directFetch` 抽出 `parseJsonText`：兼容 `@system.fetch` 对 `responseType:'json'` 返回字符串/对象及二次编码；`bytes` 兼容 ArrayBuffer/TypedArray/Array/string；捕获 `fetch.fetch` 同步异常并回调 `fail`；`text` 保持原文 | 修复真机直连模式下 JSON 响应差异、字节响应边界与同步异常；保留网桥可选路径不变 |

### 验证与构建

- 本地测试：`qrgen.js` 与 `node_modules/qrcode` 强制 Byte 模式逐位对拍通过；`cachestore.js` 用 1KB 单值上限的异步 mock storage 测试大对象分片回读、TTL 过期、写入失败不抛异常、clearAll 清理全部通过。
- 构建：在受限环境下使用工作区内镜像目录执行 `npm run build`（`aiot build` 需要向项目上级创建 `.temp_*`，且本机 `node` shim 是 Electron 而非真实 Node，已用 `G:\node\node.exe` 环境变量路径规避），编译通过并产出 `com.example.band.bilibili.lite.debug.2.1.0.rpk`，大小 **1,093,487 字节**。
- **产物位置说明**：本会话 DSH 沙箱对既有 `G:\projects\wristbili-optimize\dist` 目录没有写入授权（向其中复制/新建文件均被拒绝，且无权重启目录）；新构建的 rpk 已保存到工作区可写目录 `dist-new\com.example.band.bilibili.lite.debug.2.1.0.rpk`。需在本会话临时切换「完全权限」(full access) 后执行：
  `Copy-Item -Force dist-new\com.example.band.bilibili.lite.debug.2.1.0.rpk dist\com.example.band.bilibili.lite.debug.2.1.0.rpk`
  即可把新产物放回 `dist\`。
