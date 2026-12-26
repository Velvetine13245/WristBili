# TASK3：直播页「在手环上看」直播画面

背景：官方闭源「腕上哔哩 v3.1.6（2026-12-10）」更新日志写着：
「2.直播新增在手环上看可在手环播放帧率大约3fps」。
我们 fork 的底子仍是开源 v2.1.0，`src/Live/live.ux` 里没有这个功能。
用户（用小米手环 VelaOs 快应用）刚才在测试最新包，反馈「原版有一个在手环上看直播的选项」。

当前 `src/Live/live.ux` 已有：
- 进页面拉 `room/v1/Room/get_info?room_id=`，取 `keyframe` 显示在封面上（`liveFrame`、`displayPic`），每 8s（直播中）/15s（未开播）轮询一次；
- 封面上有一个小按钮 「看画面 / 看封面」（`toggleFrameMode`），手动切换显示关键帧还是封面图；
- 底部两个按钮：「前往直播间」（d5b054f 改成了弹提示卡显示 live.bilibili.com/<roomId>）和「手机上看」（二维码页）。

需求（按用户原话：「直播页要有一个在手环上看直播的选项」）：

1. 直播页 actions 区新增/替换一个明确按钮「在手环上看」（现在的「前往直播间」在手环上没有用处，可以把它换成「在手环上看」，保留「手机上看」）。
2. 点它进入「在手环上看直播」的状态：
   - 封面区放大/持续显示直播实时画面（`displayPic` 走 liveFrame），按目前能做到的最快速度刷新；
   - 能退出回到普通信息页（点一下画面或返回按钮即可）。
3. 直播帧来源：请先自己验证 B 站现有接口对 Vela 是否可用：
   - `room/v1/Room/get_info` 的 `keyframe`（我实测 URL 里带分钟级时间戳，看起来约一分钟才换一张，太慢）；
   - 找有没有更快的直播截图/秒开接口（例如 xlive 的 getRoomPlayInfo、web-interface 系列，或 `live.bilibili.com` 的某个实时截图接口），用 System.fetch 或项目里的 `fetchbridge`（`src/common/scripts/fetchbridge.js`）请求；
   - 若只能拿到分钟级 keyframe，就在 UI 上写明「实时画面约 x 秒更新」并在有变化时刷新，不要假装 3fps；
   - 如果仓库 `server/` 的 ffmpeg 取帧服务器能顺带做直播截帧（ffmpeg -i <直播流> -vf fps=3），可以加一个可选接口，但必须是可选的：没配服务器时手环端也要能用（走 keyframe）。
4. 未开播 / 请求失败 / 无 roomId：给清晰的提示文字和重试，别静默。
5. 不要动已经通过验收的东西：转码加载进度（b6cd6ad）、提示卡（d5b054f）、直播关键帧刷新（8fd4dc8）的行为保持。
6. 完成标准：`node node_modules/aiot-toolkit/lib/bin.js build` 构建通过（`dist/com.example.band.bilibili.lite.debug.2.1.0.rpk` 更新，记下文件大小）；在 `CHANGES.md` 加一节说明；**不要 git commit / git push**，我会验收后自己提交。
   回复用中文，说明：改了哪些文件、直播帧靠什么接口、最快刷新间隔是多少、有哪些限制。
