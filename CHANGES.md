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

---

## 服务器模式补全 + 直播关键帧画面 + 默认播放源（2026-12-26 晚 · 第二批）

日期：2026-12-26 晚

本轮目标：用户要求「服务器功能也一起写了」，同时补齐直播画面与进入视频/全屏页的加载体验。**服务器仍是可选功能，普通用户只安装手环应用即可使用，默认档位不依赖任何外部服务器。**

### 1. 服务器模式整条链路

#### 接口核对结论

逐项核对了 `server/video-frame-server.js` 与 `src/Video/video.ux`、`src/Fullscreen/fullscreen.ux` 的调用：

| 接口 | 服务端返回 | 手环端使用 | 本轮处理 |
|---|---|---|---|
| `GET /api/health` | `{ status:'ok', ip, port }` | 设置页测试连接 | 手环端改用 `fetchBridge`，兼容 `status:'ok'` / `code:0`，支持 `http://` / `https://` |
| `GET /api/frames?bvid=&cid=&cookie=` | `{ sessionId, status:'decoding'\|'ready'\|'error', totalFrames, frames:[路径] }` | 启动解码/轮询 | 手环端补齐 `status:'error'`、`{error:...}`、无 `sessionId` 等失败分支；地址支持 `http://` / `https://` 与不带协议的 `IP:端口` |
| `GET /api/status/:sessionId` | `{ sessionId, status, totalFrames, decodedFrames, frames, error }` | 轮询状态 | 手环端安全解析 JSON；连续 3 次失败或 60 次超时即停止轮询并提示重试，不再出现 3 分钟无反馈卡死 |
| `GET /api/frame/:sessionId/:index` | JPEG 图片 | 拼成帧 URL 播放 | 手环端用 `baseUrl + 路径` 正确拼接（支持 http/https）；服务端增加 session 校验，避免任意路径读取 |

#### 改动文件与修法

| 文件 | 改动 | 原因 |
|---|---|---|
| `src/common/scripts/serverutil.js`（新增） | 提供 `normalizeAddr` / `buildUrl` / `parseJson` / `shortAddr`：空地址、去尾部 `/`、无协议默认 `http://`、已有 `http://` / `https://` 保持原样、路径自动补 `/` | 原视频页/全屏页/设置页都硬编码 `'http://' + addr`，用户填 Render 的 `https://` 地址会拼成 `http://https://...`，必然连不上 |
| `src/ServerConfig/serverconfig.ux` | 增加「清空」按钮；保存时规范化地址；测试连接改用 `fetchBridge` + `serverutil`，明确显示成功/失败原因；空地址提示；更新使用说明（Node+ffmpeg、可选功能、http/https） | 满足「能填地址（含清空/编辑）、测试连接」；原实现只支持 http 且失败提示笼统 |
| `src/Settings/settings.ux` | 播放源显示名改为「转码 / 封面 / 服务器」（去掉「不能使用」）；服务器地址行显示当前地址摘要；`onShow` 重读播放源与地址；未设置时默认显示「转码」 | 服务器功能已可用；默认档位与视频页保持一致 |
| `src/Video/video.ux` | 服务器模式：`startServerRequest / requestServerFrames / pollServerStatus / buildServerFrameList` 重写，支持 http/https、安全 JSON 解析、错误提示与点击重试；新增 `showCoverOnly(keepTip)` 保留提示条（原来 `showCoverOnly()` 会把错误提示一起隐藏）；新增 `stopServerPoll`；转码失败也给出提示与重试；加载时先用缓存封面/占位封面 + 「加载中...」 | 修复提示被隐藏、https 地址无法连接、JSON 解析异常、轮询失败无提示/不停止等问题 |
| `src/Fullscreen/fullscreen.ux` | 同样重写服务器模式；新增 `showHint / hideHint / retryLoad` 与播放器内提示条（加载中、未设置地址、无法连接、服务器错误、解码超时、解码失败、无帧等），失败可点「重试」；播放开始自动隐藏提示；全屏失败回退小尺寸封面；保留 `showDbg: false` 隐藏调试叠字 | 原全屏页服务器失败完全无提示、无重试；`showDbg` 默认 false 保持隐藏 |
| `server/video-frame-server.js` | `httpGet` 按 URL 协议选择 `http`/`https`；DASH 改为选最低码率流；解码前先确认 session 存在；ffmpeg 结束时要求至少有 1 帧生成才标记 ready，错误信息附带生成帧数；同 cid 解码中会话复用避免重复起 ffmpeg；`/api/frame` 校验 session 存在且合法 | 修复潜在协议/空结果/重复解码/路径读取问题 |

### 2. 服务器用法（`server/video-frame-server.js`）

**可选功能，默认转码不需要它。**

服务端要求：Node.js 18+、`ffmpeg` 在 PATH 中可执行；无 npm 依赖。

```bash
cd server
node video-frame-server.js
```

- 默认监听 `0.0.0.0:3000`。
- 环境变量：`PORT`（默认 3000）、`FRAME_RATE`（默认 2，每秒帧数）、`MAX_FRAMES`（默认 600）。
- 健康检查：`GET /api/health` 返回 `{ status:'ok', ip, port }`。
- 手环端：设置 → 播放源 → 服务器 → 服务器地址，填 `局域网IP:3000` 或 `https://你的域名`（支持 `http://`/`https://`，不写协议默认 `http://`），点「测试连接」成功后打开视频/全屏即可。需要清空地址时点「清空」。
- `server/DEPLOY.md` 已补充本机/局域网快速启动、环境变量表、HTTPS 地址填写说明。

### 3. 直播画面（`src/Live/live.ux`）

- 研究 B 站直播接口可用于轮播的图源：`room/v1/Room/get_info` 的 `keyframe`（直播间关键帧，B 站网页端悬浮预览用）与 `user_cover`（直播间封面）。`keyframe` 是 B 站侧定时生成的快照 URL（实测同一直播间 URL 带时间戳，会随 B 站刷新变化），不是逐秒视频流；B 站没有开放无需解码/外部服务的逐帧直播截图接口。
- 实现：使用应用自身 `fetchBridge`（未启网桥时退化为 `@system.fetch`）每 8 秒（未开播时 15 秒）轮询 `get_info`；直播中且拿到 `keyframe` 时显示关键帧，URL 变化自动切换到新画面；拿不到/失败/下播回退直播封面。封面上有提示标签、「看画面/看封面」切换与「重试」按钮；保留原有「前往直播间」「手机上看」两个按钮，不依赖任何外部图片服务。
- 定时器：`pollTimer`、`retryTimer` 在 `onHide` 停止/清理，`onShow` 恢复，`onDestroy` 清理。
- 局限：单应用内无法解码 RTMP/FLV/HLS 直播流，所以不能做到平滑实时播放；关键帧刷新频率由 B 站决定（通常数十秒到数分钟级）。备选方案：用现有按钮在手机/手环浏览器打开直播间，或后续在可选的 `server/` 里增加 ffmpeg 定时截帧接口（本轮按「不依赖外部服务器」要求未做）。

### 4. 默认播放源与加载体验

| 文件 | 改动 | 原因 |
|---|---|---|
| `src/Video/video.ux` | `loadPlaySource` 未设置/未知 `bili_playsource` 时默认 `transcode`（`fail` 分支同样）；用户手动存 `cover` 仍走纯封面；`onInit` 先用 `cache.peek('view_<bvid>')` 同步拿封面/标题，再显示小尺寸占位封面与「加载中...」 | 原来未设置时走 `cover` 只显示静态封面，容易被误认为坏了；默认转码后首屏有帧可播 |
| `src/Fullscreen/fullscreen.ux` | 进入即用小封面占位 + 加载提示；`cache.peek('view_<bvid>')` 同步取封面；优先 `view_<bvid>` / `shot_<cid>` 缓存；播放开始隐藏提示；转码/信息获取失败有提示与重试 | 缩短空白等待，失败不再无声 |
| `src/Settings/settings.ux` | 未设置时播放源显示「转码」，与视频页实际默认一致 | 避免设置页显示与实际默认矛盾 |

帧率说明：videoshot 接口一部片约 100 帧是 B 站接口限制；单应用内没有不引入外部服务/不删功能的可行提帧方式，本轮保留原有播放、倍速、预加载逻辑，未删功能。

### 5. 构建与验证

- 构建命令（工作区内同源镜像目录执行，原因同上一节：aiot 固定向 `../.temp_<项目名>` 写入，而 `G:\projects` 上级目录不在可写范围）：
  `& G:\node\node.exe node_modules\aiot-toolkit\lib\bin.js build`
- 构建结果：`build success`，新产物 `com.example.band.bilibili.lite.debug.2.1.0.rpk`，大小 **1,281,122 字节**（旧产物 1,264,796 字节）。已复制到 `dist-new\com.example.band.bilibili.lite.debug.2.1.0.rpk`。
- 本会话仍受同样的 DSH 沙箱限制：既有 `dist\` 目录由上一轮环境创建，手环侧工具对其中写入/覆盖/改名均被拒绝（`Permission denied`），因此**无法在本会话直接覆盖 `dist\com.example.band.bilibili.lite.debug.2.1.0.rpk`**。请切到「完全权限」后执行一次：
  `Copy-Item -Force dist-new\com.example.band.bilibili.lite.debug.2.1.0.rpk dist\com.example.band.bilibili.lite.debug.2.1.0.rpk`
- 静态/接口验证：
  - `node --check server/video-frame-server.js` 通过。
  - 实际启动服务器（PORT=3999）：`/api/health` 返回 `status=ok`；`/api/frames` 缺参数返回 HTTP 400；`/api/frame/notexist/1`、`/api/status/nope` 返回 HTTP 404。
  - `serverutil.js` Node 单测通过（地址规范化、http/https、路径拼接、安全 JSON 解析、摘要）。
  - `aiot-toolkit` 构建通过，仅有既有未使用变量警告，无本轮新增语法/模板错误。
- **未做**：真机回归测试（手环端服务器连接、直播关键帧显示/切换、默认转码首屏体验需真机验收）。

## 21:30 转码加载进度显示

- src/Video/video.ux startFramePlayback / dvanceFrame：第 1 遍 25ms 快扫时，帧数提示改为「加载中 x/y 帧」（每 4 帧刷一次，沿用原来的 rameInfoText，不新增节点）；扫完进入正常速度后恢复显示「转码 y 帧」。
- 构建通过，rpk 1,281,190 B。

## 21:37 直播页「前往直播间」提示

- 原因：上游 openInBrowser() 只是把底部 9px、30% 透明度的 
ote 小字改成「请在手环浏览器中打开: live.bilibili.com/xxx」，手环上几乎看不到，看着像按钮没反应。手环本身也没有浏览器可以跳。
- 改法：src/Live/live.ux 点击后弹出一个居中提示卡（「手环上没有浏览器」+ 地址 live.bilibili.com/<roomId> + 「知道了」关闭），未加载到房间号时提示稍后再试。构建通过，rpk 1,281,629 B。

## 21:49 直播页「在手环上看」直播画面

### 改动文件

| 文件 | 改动 |
|---|---|
| `src/Live/live.ux` | 底部动作区把「前往直播间」换成「在手环上看」（保留「手机上看」）；新增全屏看直播层、关键帧/可选服务器两种画面来源、提示与重试、返回键退出；保留原提示卡，改由底部小字「直播间地址 live.bilibili.com/<roomId>」触发；保留正常页 8s/15s 关键帧轮询、看画面/看封面切换和重试逻辑 |
| `server/video-frame-server.js` | 新增可选直播取帧接口：`GET /api/live/status?room_id=`、`GET /api/live/frame?room_id=&seq=`、`GET /api/live/stop?room_id=`；用 `getRoomPlayInfo` 取直播 FLV 流，ffmpeg 以 `fps=LIVE_FPS`（默认 3）、`scale=312:176` 输出 MJPEG，服务端解析最新帧；30 秒无请求自动停止 ffmpeg；支持 `LIVE_FPS`、`FFMPEG_PATH` 环境变量 |
| `server/DEPLOY.md` | 补充可选直播取帧接口、环境变量和手环端回退说明 |
| `CHANGES.md` | 本节说明 |

### 直播帧接口核对结论

- `https://api.live.bilibili.com/room/v1/Room/get_info?room_id=`：手环端现有 `fetchBridge` 可直接请求；`data.keyframe` 是 B 站生成的直播关键帧图片 URL（文件名含 `keyframe` + `MMddHHmmss` 时间戳）。2026-12-26 21:37~21:49 实测房间 5050 的时间戳为 21:37 → 21:42 → 21:47（300 秒），42062 为 21:41 → 21:45（240 秒），6732538 为 21:38 → 21:46（480 秒）：**分钟级且不同房间间隔不完全固定，常见约 4~5 分钟**，无法直接做到 3fps。
- `https://api.live.bilibili.com/room/v1/Room/get_status_info_by_uids?uids[]=`：返回的 `keyframe` 与 `get_info` 相同，没有更快。
- `https://api.live.bilibili.com/xlive/web-room/v2/index/getRoomPlayInfo?room_id=...&protocol=0,1&format=0,1&codec=0&qn=150&platform=web&ptype=8`：可无登录返回直播流地址（`http_stream/flv/avc`）；实测按返回地址请求 FLV 返回 HTTP 200 且开头为 `FLV` 头。但它是视频流，Vela 快应用内无法解码 H.264/FLV/HLS，只能交给可选服务器 ffmpeg 取帧。
- `xlive/web-interface` 列表类接口与 `getInfoByRoom` 在本机测试返回 `-352`（风控/签名限制）；没有找到可替代 keyframe 的、无需解码的实时截图/秒开图片接口。
- 因此手环端默认走 B 站 keyframe，并在界面明确写「实时画面约 x 秒更新（B站关键帧）」，不显示 3fps；遇到新的 keyframe 时间戳变化时按实测间隔自动更新 x（默认 300 秒）。

### 「在手环上看」行为

- 入口：直播页 actions 第一个按钮「在手环上看」；点击进入全屏看直播层（336×480 黑底，画面 336×189 占满宽度），`displayPic` 在关键帧模式下直接使用 `liveFrame`，服务器的帧则使用 `/api/live/frame?...&seq=N` URL；点画面、左上「返回」或系统返回键返回普通信息页。
- 关键帧模式：未配置 `bili_server_addr` 时自动使用；看直播状态下每 3 秒请求一次 `get_info`（比普通页 8s/15s 更快发现新关键帧，普通页行为未变），只有 `keyframe` URL 变化时才切换画面；界面状态文字写明「实时画面约 x 秒更新（B站关键帧）」与「点击画面或按返回键退出」。
- 服务器模式（可选）：如果设置里保存了 `bili_server_addr`，优先请求服务器 `/api/live/status`；服务器 ffmpeg 以默认 3fps 生成帧，手环每 330ms 左右轮询一次 `seq`，有变化才更新 `displayPic` 为带新 `seq` 的帧地址，目标是约 3 帧/秒；退出/隐藏/销毁时调用 `/api/live/stop`（服务端另有 30 秒空闲自动清理）。服务器连接失败、返回错误或启动超过 20 秒时自动回退到 B 站关键帧，并在画面下方提示「…已回退B站关键帧」，同时保留「重试」按钮可再次尝试服务器。
- 异常提示：无 roomId 显示「缺少房间号，无法观看直播」+ 重试；未开播显示「主播未开播 · 暂无实时画面」+ 重试；请求失败累计 3 次暂停关键帧刷新并提示点击重试；服务器未开播/出错/无响应都有明确文字，不静默。
- 定时器：新增 `watchKeyframeTimer`、`watchServerTimer`，在退出、`onHide`、`onDestroy` 清理；`onHide` 停止服务器会话，`onShow` 恢复。
- 保留验收项：`Video/video.ux` 转码加载进度未改动；`Live/live.ux` 原提示卡（d5b054f）的卡片、文案、关闭逻辑保持，只是入口从原按钮移到「直播间地址」小字；普通直播页关键帧 8s/15s 轮询、封面/关键帧切换、重试流程保持。

### 构建与验证

- 直接在工作区根目录执行 `node node_modules/aiot-toolkit/lib/bin.js build` 仍会因工具固定向 `../.temp_wristbili-optimize` 写入而被 `G:\projects` 上级目录权限拒绝（EPERM）；按前几轮同样方式在工作区内同源镜像目录执行，`aiot-toolkit` 构建 **build success**，新产物大小 **1,285,642 字节**（旧 dist 产物 1,281,629 字节）。
- `dist` 目录内旧 rpk 的 Windows 文件权限仍拒绝覆盖（Permission denied，且本次沙箱审批通道不可用无法修 ACL），新产物已放到 **`dist-new\com.example.band.bilibili.lite.debug.2.1.0.rpk`**；在本会话切「完全权限」或本机执行：
  `Copy-Item -Force dist-new\com.example.band.bilibili.lite.debug.2.1.0.rpk dist\com.example.band.bilibili.lite.debug.2.1.0.rpk`
  即可更新 `dist\`。
- 本地验证：
  - `node --check server/video-frame-server.js` 通过。
  - 实际启动服务器（PORT=3999）验证：`/api/health` 正常；`/api/live/status?room_id=1` 返回 `offline`；`/api/live/status?room_id=abc` 返回 400；`/api/live/frame?room_id=1` 返回 404；`/api/live/stop?room_id=5050` 返回 `{status:'ok'}`；活动房间在无 ffmpeg 环境下返回 `status:'error'` 且提示「ffmpeg 启动失败…」；`/api/frames` 缺参数仍返回 400。
  - 用 Node 对 `live.ux` 脚本做 mock 测试（fetchBridge/storage/serverutil/定时器打桩）覆盖：关键帧模式进入、显示 `displayPic=liveFrame`、300 秒/60 秒间隔动态更新、未开播回退封面与重试、退出恢复普通页、无 roomId 提示、提示卡开关、普通 8000ms 轮询与看画面/看封面切换、服务器 3fps 帧切换、服务器失败自动回退关键帧、关键帧连续失败暂停刷新、`onDestroy` 清理全部定时器，共 40 项全部通过。
  - 用真实图片字节模拟 MJPEG 流并随机切片，验证服务端 JPEG 解析器能正确切出连续帧。
  - 真实网络核对：B 站 `get_info`、`get_status_info_by_uids`、`getRoomPlayInfo` 可访问，FLV 地址可拉到 FLV 头。
- **未做**：真机手环显示效果与 3fps 实际帧率未测（本机无手环）；本机无 `ffmpeg` 且当前沙箱禁止 `spawn`（EPERM），未做完整 ffmpeg 拉流实跑，需部署带 ffmpeg 的服务器后验收。

### 已知限制

- 不配服务器时只有 B 站 `keyframe`，实测约 4~5 分钟更新一次（部分房间间隔不同），手环端最多做到「有新关键帧就立刻刷新」，无法达到 3fps；界面已如实标注，不假装流畅。
- 服务器模式依赖自建服务器和 ffmpeg，并消耗服务器带宽/CPU（3fps 约 312×176 JPEG）；需要手环与服务器网络互通；公网 HTTPS 地址需填写完整协议。
- B 站部分接口有风控（-352），直播流地址也有时效；`/api/live/status` 在 ffmpeg 退出后会返回错误并允许自动/手动重试，极少数加密/付费/隐藏直播间可能拿不到直播流。
- 手环端每 330ms 轮询一次 JSON 再按 `seq` 拉图，实际观感受图片加载速度和网络影响，可能低于目标 3fps；服务器日志/错误会在界面显示为简短提示。
