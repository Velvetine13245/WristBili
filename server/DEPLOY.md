# WristBili 服务器部署指南（Render.com 免费版）

> 服务器模式是**可选功能**：普通用户只安装 WristBili 手环应用即可使用，默认转码模式不依赖服务器。
> 只有想获得更高画质/更多帧的用户才需要自行部署本文档中的服务。

## 本机 / 局域网快速启动（Node + ffmpeg）

系统需要安装 **Node.js 18+** 和 **ffmpeg**（需在 PATH 中可执行），无其他 npm 依赖：

```bash
cd server
node video-frame-server.js
```

默认监听 `0.0.0.0:3000`，可通过环境变量调整：

| 环境变量 | 默认值 | 说明 |
|---|---:|---|
| `PORT` | `3000` | HTTP 监听端口 |
| `FRAME_RATE` | `2` | 每秒抽取帧数（越大越流畅，解码/存储压力越大） |
| `MAX_FRAMES` | `600` | 单次会话最多帧数 |
| `LIVE_FPS` | `3` | 直播实时取帧的目标帧率（`/api/live/*`，越大越流畅，服务器带宽/CPU 压力越大） |
| `FFMPEG_PATH` | `ffmpeg` | ffmpeg 可执行文件路径（默认从 PATH 查找） |

验证服务是否启动：

```bash
curl http://127.0.0.1:3000/api/health
# {"status":"ok","ip":"...","port":3000}
```

手环端设置：

1. 打开 WristBili → 设置 → 播放源，切换到“服务器”
2. 点击“服务器地址”，填写 `电脑局域网IP:3000`（如 `192.168.1.100:3000`）或 `https://你的域名`（支持 `http://` / `https://`；不写协议默认 `http://`）
3. 点“测试连接”，显示连接成功；需要清空地址时点“清空”
4. 打开视频或全屏页，手环会请求 `/api/frames` 并轮询 `/api/status/:sessionId`，解码完成后逐帧播放

注意：手环与服务器需网络互通；局域网使用 http 即可，公网 HTTPS 部署请填写完整 `https://` 地址。

### 可选：直播「在手环上看」实时取帧

直播页的「在手环上看」默认直接使用 B 站 `get_info` 返回的关键帧（约 5 分钟更新一次，不需要服务器）。如果已经在设置里填写了服务器地址，手环会优先请求以下可选接口，由服务器用 ffmpeg 从 B 站直播流约 3fps 截帧：

| 接口 | 说明 |
|---|---|
| `GET /api/live/status?room_id=5050` | 自动启动/查询该直播间的取帧会话，返回 `{ status, seq, fps, frameUrl, error }` |
| `GET /api/live/frame?room_id=5050&seq=N` | 返回当前最新一帧 JPEG（`Cache-Control: no-store`） |
| `GET /api/live/stop?room_id=5050` | 手环退出观看时停止 ffmpeg 会话（30 秒无请求也会自动清理） |

服务器取流失败或未填写服务器地址时，手环端会自动回退到 B 站关键帧并在画面下方提示，仍可正常观看。直播接口会向 B 站 `getRoomPlayInfo` 请求 FLV 流地址，再交给 ffmpeg 解码；服务器上仍需安装 ffmpeg。

## Render.com 免费资源

Render.com 提供 [$TRAE_REF](https://render.com/docs/free.md) 永久免费的 Web 服务：
- 0.1 CPU / 512 MB RAM
- 750 小时/月（15 分钟无活动后自动休眠，有请求时自动唤醒）
- 自动 HTTPS
- 从 GitHub 仓库自动部署

## 快速部署（3 步）

### 第 1 步：准备 GitHub 账号

如果没有 GitHub 账号，前往 [github.com](https://github.com) 注册（免费）。

### 第 2 步：上传服务器代码到 GitHub

**方法 A - 一键部署脚本（推荐）**

在你的电脑上安装 GitHub CLI：
```bash
# macOS
brew install gh

# Ubuntu/Debian
sudo apt install gh

# Windows
winget install GitHub.cli
```

登录 GitHub：
```bash
gh auth login
```

运行部署脚本：
```bash
cd server
./deploy-render.sh
```

脚本会自动创建 GitHub 仓库并推送代码。

**方法 B - 手动上传**

1. 在 GitHub 创建新仓库 `wristbili-server`
2. 上传以下文件到仓库根目录：
   - `video-frame-server.js`
   - `package.json`
   - `Dockerfile`
   - `render.yaml`

### 第 3 步：在 Render.com 部署

1. 前往 [Render Dashboard](https://dashboard.render.com/web/new)
2. 连接你的 GitHub 账号
3. 选择 `wristbili-server` 仓库
4. Render 会自动识别 `render.yaml`，确认配置：
   - **Runtime**: Docker
   - **Plan**: Free
   - **Dockerfile Path**: `./Dockerfile`
5. 点击 "Create Web Service"
6. 等待 2-3 分钟构建完成
7. Render 分配地址，格式如：`wristbili-frame-server.onrender.com`

### 第 4 步：手环端配置

1. 在手环上打开 WristBili
2. **设置 → 播放源** → 切换到"服务器"
3. **设置 → 服务器地址** → 填入 Render 地址（建议填写完整 `https://` 地址）
   - 如：`https://wristbili-frame-server.onrender.com`
4. 点击"测试连接"，显示"连接成功"即可
5. 打开视频，服务器自动解码视频为帧并发送到手环

## Render.com 注意事项

- 免费版在 15 分钟无活动后会休眠，首次唤醒约需 30 秒
- 512 MB RAM 适合短视频解码（< 5 分钟）
- 服务器会自动清理超过 30 分钟的临时帧文件
- 每月 750 小时免费额度，足够个人使用

## 备选方案：Oracle Cloud（更强大，永久免费）

如果需要更强的解码能力，参考 [Oracle Cloud 部署指南](#oracle-cloud-部署)

### Oracle Cloud 优势
- 4 核 ARM + 24 GB RAM（比 Render 强 50 倍）
- 10 TB/月出站流量
- 不休眠，7×24 小时运行
- 需要 5 分钟注册（含信用卡验证，不扣费）

### Oracle Cloud 部署步骤
1. 注册 [Oracle Cloud](https://www.oracle.com/cloud/free/)
2. 创建 ARM Ampere A1 实例（4 核 24 GB）
3. SSH 登录后执行：
```bash
sudo apt update && sudo apt install -y nodejs ffmpeg
git clone <你的GitHub仓库> ~/wristbili-server
cd ~/wristbili-server
node video-frame-server.js
```
4. 开放 3000 端口（iptables + OCI 安全列表）
5. 在手环设置中填入公网 IP:3000

## API 接口说明

| 接口 | 方法 | 说明 |
|------|------|------|
| `/api/health` | GET | 健康检查，返回服务器状态和 IP |
| `/api/frames?bvid=XXX&cid=XXX&cookie=XXX` | GET | 启动解码，返回会话 ID |
| `/api/status/:sessionId` | GET | 查询解码进度和帧列表 |
| `/api/frame/:sessionId/:index` | GET | 获取单帧 JPEG 图片 |
