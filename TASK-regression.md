# 真机回归修复任务（2026-12-26 晚）

项目：`G:\projects\wristbili-optimize`（WristBili 优化 fork，今天 16:19 那一版优化已 commit `6baa9c9`，并已构建 `dist\com.example.band.bilibili.lite.debug.2.1.0.rpk`）。

## 真机测试反馈（小米手环 9 Pro，用 AstroBox 装的就是 dist 里那个 debug 包）

1. 首页视频列表能正常刷出来（网络 / fetchbridge 看起来是通的）。
2. **视频播放画面不显示**：进入全屏/视频页后看不到帧画面（帧播放没起来，或者图片加载不出来）。
3. **登录页的二维码图片加载不出来**（`login.ux` 的 `qrImg` / `my.ux` 的扫码页），扫不了码也就登录不了。
4. 用户原话：「不建议删掉功能优化」——不要靠删功能来减体积/提速，要修的是回归。

## 要求

1. 用 `git diff HEAD~1` / `git show HEAD~1:<path>` 对比原版，逐项找出今天这版改动里导致上面两个问题的回归，并修掉。重点怀疑：
   - 图片压缩 / png→jpg 转换 / 「未引用资源」删除（注意有没有被拼接字符串、动态表达式引用的图片，例如 `level_`、`loading`、`error_network` 等）；
   - `Fullscreen/fullscreen.ux` 与 `Video/video.ux` 的帧播放、`frameList` / 缓存（`cachestore.js`，`shot_<cid>` / `view_<bvid>`）、timer 合并、`onInit/onReady/onShow` 时序；
   - `common/scripts/fetchbridge.js` 的 `directFetch` JSON 处理与默认直连改动（比如 @system.fetch 对 `responseType:'json'` 在真机上返回字符串/对象的差异）；
   - `cachestore.js` 用 `@system.storage` 是否存在 key 超长 / 写入失败 / 缓存了不完整数据导致后续页面拿不到字段。
2. 二维码必须**实时刷新**：auth_code 每次刷新/过期后要重新生成并重画（保留原来的 createQr → updateQrImage → poll 节奏）。
3. 二维码不能依赖外部在线服务（手机/手环网络里 `api.qrserver.com`、`quickchart.io`、`chart.googleapis.com` 基本不可达）。请改成**本地离线生成二维码**（在快应用内用 JS 把 QR 码渲染出来，或任何不依赖外网的可靠方式），`login.ux` 和 `my.ux` 都要能用。
3. 改完运行 `npm run build`，确认产出新的 debug rpk 在 `dist/`，在回复里写明产物文件名和大小。
4. 在 `CHANGES.md` 末尾追加一节「真机回归修复」，逐条写明改了哪些文件、原因、修法。
5. 不要 git push。

回复用中文，给出：根因结论、改动列表、新 rpk 路径。
