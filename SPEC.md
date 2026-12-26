# WristBili 性能 + 体积优化 需求单（SPEC）

需求方：YizhimiaoYa（大肥鱼 代写、代验收） · 2026-12-26
目标项目：`G:\projects\wristbili-optimize`（上游 `Velvetine13245/WristBili` v2.1.0，AGPL-3.0，**保留 LICENSE 与版权**）
设备：小米手环 9 Pro（Vela 快应用，336×480 AMOLED，JS 解释执行、内存与帧率都紧张）
语言约束：**只改 JS / .ux / 资源，走官方 Vela 快应用路线**。不引入原生 SDK、不改构建链（`aiot-toolkit` + `npm run build`）。

---

## 总目标

1. **性能**：全屏播放页的弹幕与帧播放更顺、CPU 更省；页面切换/进入更快。
2. **体积**：`src/` 4.11 MB → 尽量压到 1.5 MB 以下（图片占 3.5 MB）。
3. 功能与外观不回退：现有页面、按钮、交互、接口全部照旧；优化要可量化说明收益。

---

## P0 — 资源体积（收益最大、风险最低，先做）

现状（实测 `src/` 4,114,300 字节，168 个文件）：

| 类型 | 数量 | 大小 |
|---|---|---|
| .png | 123 | 2678.8 KB |
| .jpg | 9 | 830.5 KB |
| .ux | 32 | 454 KB |
| .js | 3 | 51 KB |

重点：
- `src/common/images/splash/*`：10 张启动图，合计约 1.7 MB（单张 200 KB+）。压成 JPEG（或降色深 PNG），尺寸不超过 336×480。
- `src/common/images/icon.png` 与 `icon_512.png` **字节完全相同（各 256.8 KB）**：查引用（`/common/images/icon.png` 被多处当默认封面/头像用），去掉没用的那份，保留的那份压小。
- `vid_play.jpg`(199 KB)、`icon_back.jpg`(161 KB)、`settings_server.jpg`(107 KB) 等大图按显示尺寸压缩。

要求：
- 逐张核对引用再动手，**不要删掉还在用的资源**；删了未引用的要列清单。
- 压缩后逐张检查尺寸/清晰度没有明显损失（尺寸上限 336×480；图里不能出现糊成一团的文字）。
- 产出对比表：文件 → 原大小 → 新大小 → 处理方式。

## P0 — 全屏播放页弹幕（`src/Fullscreen/fullscreen.ux`）

现状：
- `startDanmakuScroll`（约 L690 起）：`setInterval(tickDanmaku, 50)` → 每秒 20 次。
- `tickDanmaku`（约 L748–775）：**每次 tick 都新建 `newItems` 数组**，遍历 `activeDanmaku` 改 `left`，最后 `this.activeDanmaku = newItems` 整体赋值 → 整片弹幕节点每 50ms 全量重渲染。
- 模板 `<text class="dm-item" for="{{item in activeDanmaku}}" style="left/top 内联">`，同屏条数上限 20。
- `parseProtobufDanmaku(bytes, 150)`：进页后一次解 150 条（逐字节读 varint + UTF-8 拼串），同步跑在主线程。

要求：
1. tick 频率降到 **60–70ms（约 15fps）**，观感要流畅不要卡顿。
2. 原地更新：复用同一批 item 对象，尽量不要每个 tick 都新建数组/整表替换；只更新真正变化的字段。
3. 同屏弹幕上限从 20 降到 **8–10 条**（观感够用即可，可先试 10）。
4. 弹幕解析量降到 **50–80 条**或分段解析；解析结果可以缓存（见 P1 缓存）。
5. 不要破坏「弹幕开关」「清屏」等既有逻辑（`toggleDanmaku`、`stopDanmakuScroll` 等）。

## P0 — 帧播放循环（同在 `fullscreen.ux`）

现状：
- `restartPlayback`（L776）和 `startPlayback`（L793）各自都建了一个 `frameTimer`，逻辑重复，注意清理避免双 timer。
- 每帧 `self.currentFrame = self.frameList[self.frameIndex]` 后 `self.updateProgress()` → 每帧都改 `progressWidth`（多一次 setData/重绘）。

要求：
1. 两个建 timer 的地方合并成一个（或调用同一个函数），确保不会出现两个 timer 同时跑。
2. 进度条**每 1%（或每 2 帧）才更新一次**，不要每帧都刷新。
3. 切帧前预加载接下来 2–3 帧（能看到 `currentFrame` 是图片 URL；用 Vela 支持的图片预加载方式，找不到就说明原因跳过）。
4. 页面离开/暂停时清 timer（`onDestroy`/`onHide`/`onBackPress` 现有位置顺手检查）。

## P1 — 网络层 `src/common/scripts/fetchbridge.js`

现状：所有请求走 FetchBridge 协议（网桥/Bridge 页握手、分片、ACK 流控），响应在 JS 里 `base64Decode/hexDecode` + `bytesToUtf8` 逐字节拼字符串，调用处还反复 `JSON.parse`。

要求：
1. **默认直连**：优先 `@system.fetch` 直连，网桥（bridge）保留为可选降级路径（逻辑不能删，别把老功能搞坏）。
2. `bytesToUtf8` 改成批量转换（如分块 `String.fromCharCode.apply`），避免逐字节字符串拼接。
3. 同一份响应只 `JSON.parse` 一次，能传对象的地方别来回 stringify/parse。
4. 保守改动：保持 `fetchBridge.fetch(options)` 的调用签名兼容（各页面不用大改），只换内部实现。

## P1 — 数据缓存

现状：首页、视频详情、搜索、评论等每次进页都重新请求；弹幕每次进全屏页都请求 `api.bilibili.com/x/v2/dm/web/seg.so?...` 并解析；多处直接 `storage.get` + `JSON.parse`。

要求：
1. 加一层轻量缓存（内存 Map + `@system.storage` 持久化）：首页推荐、视频详情、弹幕列表等，**带过期时间（TTL）**，例如弹幕 30 分钟、首页 5 分钟。给每个页面提供可开关的旁路（比如拉刷新时不读缓存）。
2. 弹幕用 `cid+segment` 做 key 缓存解析结果，重进页面不重复解析。
3. storage 读取结果先进内存，避免同一页面反复 `JSON.parse`。

## P2 — 页面与 timer 清理

现状：全工程 19 个 `setInterval`（`fullscreen.ux` 4 个、`home.ux` 3 个、`video.ux` 3 个、`search.ux` 2 个、`chatdetail.ux` 2 个、`login.ux`/`manga.ux`/`postcomment.ux` 各 1 个），还有大量 `setTimeout`（`fullscreen.ux` 里 8 个以上）；`home.ux` 的 `preloadTimer`/`picTimer`、`fullscreen.ux` 的 `serverPollTimer` 等轮询。

要求：
1. 逐个检查 timer：页面销毁/隐藏（`onDestroy`/`onHide`）时必须 `clearInterval/clearTimeout`。
2. 能合并的轮询合并（例如多个只做 UI 刷新的 timer 合成一个）。
3. 巨型文件不用拆（风险大）；只改逻辑不动结构。

## 验收与交付

- 每改一档都跑一次 `npm install`（若缺依赖）+ `npm run build`（`aiot build`），确认能出 `.rpk`，并在 `dist/` 看 rpk 大小变化。
- 产出 `CHANGES.md`：按 P0/P1/P2 列改动（文件 + 行号 + 改了什么 + 预期收益 + 是否实测），以及体积对比表、rpk 前后大小。
- 不删 `LICENSE`、不改 `README` 的署名；`server/` 目录不用动。
- 不做的事：不重写成原生、不引入新依赖（除构建必需之外）、不动 UI 布局和功能表现。
- 有拿不准的（比如某张图能不能删、某接口是否还能用）**先列出来问，别擅自做**。

## 已知环境

- Node v24、npm 11；`aiot-toolkit 2.0.5` 已在 `G:\node\npm-global`。
- 本机没有手环连着：能验证的是构建成功、rpk 产出、静态检查；真机效果由需求方验收。
