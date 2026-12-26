#!/usr/bin/env node
/**
 * WristBili 视频帧解码服务器
 * 
 * 功能：接收手环发来的视频 BVID/CID，从 B 站获取视频流，
 * 用 ffmpeg 解码拆分成帧图片，通过 HTTP 提供给手环播放。
 * 
 * 部署方式（Oracle Cloud Free Tier 推荐）：
 *   1. 注册 Oracle Cloud 账号，创建 ARM Ampere A1 实例（免费）
 *   2. 安装 Node.js 和 ffmpeg
 *   3. npm install
 *   4. node video-frame-server.js
 *   5. 在手环设置中填入服务器公网 IP:3000
 * 
 * 接口：
 *   GET  /api/frames?bvid=XXX&cid=XXX&cookie=XXX  → 启动解码并返回会话/帧列表
 *   GET  /api/frame/:sessionId/:index              → 获取单帧图片
 *   GET  /api/status/:sessionId                    → 查询解码状态
 *   GET  /api/live/status?room_id=XXX              → 启动/查询直播实时取帧（可选功能，ffmpeg 解码直播流）
 *   GET  /api/live/frame?room_id=XXX               → 获取直播最新一帧 JPEG
 *   GET  /api/live/stop?room_id=XXX                → 停止该直播间的取帧会话
 *   GET  /api/health                               → 健康检查
 */

const http = require('http')
const https = require('https')
const { spawn } = require('child_process')
const path = require('path')
const fs = require('fs')
const os = require('os')

const PORT = process.env.PORT || 3000
const FRAME_RATE = parseInt(process.env.FRAME_RATE) || 2  // 每秒提取帧数
const MAX_FRAMES = parseInt(process.env.MAX_FRAMES) || 600  // 最多帧数
const FRAME_WIDTH = 320  // 帧宽度（适配手环屏幕）
const FRAME_HEIGHT = 180  // 帧高度
const OUTPUT_DIR = path.join(os.tmpdir(), 'wristbili_frames')
const SESSION_TIMEOUT = 30 * 60 * 1000  // 30分钟过期

// 直播取帧（可选功能）：默认目标 3fps，输出 312x176 JPEG，手环端按最新 seq 拉取
const LIVE_FPS = parseInt(process.env.LIVE_FPS) || 3
const LIVE_WIDTH = 312
const LIVE_HEIGHT = 176
const LIVE_IDLE_MS = 30 * 1000  // 30秒无请求自动停止 ffmpeg
const LIVE_MAX_BUFFER = 4 * 1024 * 1024
const JPEG_SOI = Buffer.from([0xff, 0xd8])
const JPEG_EOI = Buffer.from([0xff, 0xd9])

// 确保输出目录存在
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true })
}

// 会话存储
const sessions = new Map()
const liveSessions = new Map()

/**
 * HTTP GET 请求封装
 */
function httpGet(url, headers, timeout) {
  return new Promise((resolve, reject) => {
    const options = {
      headers: headers || {},
      timeout: timeout || 15000
    }
    const client = url.startsWith('http://') ? http : https
    const req = client.get(url, options, (res) => {
      let data = ''
      res.on('data', (chunk) => { data += chunk })
      res.on('end', () => {
        resolve({ statusCode: res.statusCode, body: data, headers: res.headers })
      })
    })
    req.on('error', reject)
    req.on('timeout', () => {
      req.destroy()
      reject(new Error('请求超时'))
    })
  })
}

/**
 * 从 B 站获取视频信息（CID 等）
 */
async function getVideoInfo(bvid, cookie) {
  const url = `https://api.bilibili.com/x/web-interface/view?bvid=${bvid}`
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Referer': 'https://www.bilibili.com/',
    'Accept': 'application/json'
  }
  if (cookie && cookie.length > 10) {
    headers['Cookie'] = cookie
  }
  const res = await httpGet(url, headers, 15000)
  const data = JSON.parse(res.body)
  if (data.code !== 0) {
    throw new Error('获取视频信息失败: ' + data.message)
  }
  return data.data
}

/**
 * 从 B 站获取视频播放地址
 */
async function getPlayUrl(bvid, cid, cookie) {
  const url = `https://api.bilibili.com/x/player/playurl?bvid=${bvid}&cid=${cid}&qn=16&fnval=16&fnver=0&fourk=0`
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Referer': 'https://www.bilibili.com/',
    'Accept': 'application/json'
  }
  if (cookie && cookie.length > 10) {
    headers['Cookie'] = cookie
  }
  const res = await httpGet(url, headers, 15000)
  const data = JSON.parse(res.body)
  if (data.code !== 0) {
    throw new Error('获取播放地址失败: ' + data.message)
  }
  // 优先 dash 格式（选最低码率，减少带宽和解码压力）
  if (data.data && data.data.dash && data.data.dash.video && data.data.dash.video.length > 0) {
    let videoStream = data.data.dash.video[0]
    for (const stream of data.data.dash.video) {
      const bw = stream.bandwidth || 0
      const bestBw = videoStream.bandwidth || 0
      if (bw > 0 && (bestBw === 0 || bw < bestBw)) {
        videoStream = stream
      }
    }
    return { url: videoStream.baseUrl, type: 'dash' }
  }
  // 回退 durl 格式
  if (data.data && data.data.durl && data.data.durl.length > 0) {
    return { url: data.data.durl[0].url, type: 'durl' }
  }
  throw new Error('无法获取视频流地址')
}

/**
 * 从 B 站直播接口获取直播 FLV 流地址（只取最低延迟的 http_stream / flv / avc）
 */
async function getLivePlayUrl(roomId) {
  const url = `https://api.live.bilibili.com/xlive/web-room/v2/index/getRoomPlayInfo?room_id=${roomId}&protocol=0,1&format=0,1&codec=0&qn=150&platform=web&ptype=8`
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Referer': 'https://live.bilibili.com/',
    'Accept': 'application/json'
  }
  const res = await httpGet(url, headers, 15000)
  let data = null
  try {
    data = JSON.parse(res.body)
  } catch (e) {
    throw new Error('直播接口返回内容无法解析')
  }
  if (!data || data.code !== 0) {
    throw new Error('获取直播信息失败: ' + ((data && (data.message || data.msg)) || '未知错误'))
  }
  const d = data.data || {}
  if (d.live_status !== 1) {
    const err = new Error('主播未开播')
    err.offline = true
    throw err
  }
  const info = d.playurl_info
  if (!info || !info.playurl || !info.playurl.stream) {
    const err = new Error('暂无可用直播流（可能未开播、被隐藏或加密）')
    err.offline = true
    throw err
  }
  let streamUrl = ''
  // 优先 http_stream / flv / avc
  for (const proto of info.playurl.stream) {
    if (proto.protocol_name !== 'http_stream') continue
    for (const fmt of (proto.format || [])) {
      if (fmt.format_name !== 'flv') continue
      for (const codec of (fmt.codec || [])) {
        if (codec.codec_name !== 'avc') continue
        const u = (codec.url_info || [])[0]
        if (u && u.host && codec.base_url) {
          streamUrl = u.host + codec.base_url + (u.extra || '')
          break
        }
      }
      if (streamUrl) break
    }
    if (streamUrl) break
  }
  // 兜底取任意可用流
  if (!streamUrl) {
    for (const proto of info.playurl.stream) {
      for (const fmt of (proto.format || [])) {
        for (const codec of (fmt.codec || [])) {
          const u = (codec.url_info || [])[0]
          if (u && u.host && codec.base_url) {
            streamUrl = u.host + codec.base_url + (u.extra || '')
            break
          }
        }
        if (streamUrl) break
      }
      if (streamUrl) break
    }
  }
  if (!streamUrl) {
    throw new Error('未找到可播放的直播流地址')
  }
  return streamUrl
}

/**
 * 给直播会话挂上 MJPEG 流解析器：ffmpeg 的 image2pipe 输出是连续的 JPEG
 */
function attachJpegParser(session) {
  let buf = Buffer.alloc(0)
  session._feed = function(chunk) {
    if (!chunk || chunk.length === 0) return
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk
    let guard = 0
    while (guard < 200) {
      guard++
      const start = buf.indexOf(JPEG_SOI)
      if (start < 0) {
        // 保留最后 1 字节，避免 SOI 跨 chunk 被截断
        buf = buf.length > 1 ? buf.slice(buf.length - 1) : buf
        break
      }
      if (start > 0) {
        buf = buf.slice(start)
      }
      const end = buf.indexOf(JPEG_EOI, 2)
      if (end < 0) {
        if (buf.length > LIVE_MAX_BUFFER) {
          const next = buf.indexOf(JPEG_SOI, 2)
          buf = next >= 0 ? buf.slice(next) : Buffer.alloc(0)
        }
        break
      }
      const frame = Buffer.from(buf.slice(0, end + 2))
      buf = buf.slice(end + 2)
      session.frame = frame
      session.seq += 1
      session.lastFrameAt = Date.now()
      session.status = 'streaming'
      session.error = ''
    }
  }
}

function stopLiveSession(roomId) {
  const key = String(roomId)
  const sess = liveSessions.get(key)
  if (!sess) return false
  liveSessions.delete(key)
  sess.stopped = true
  if (sess.client) {
    try {
      sess.client.kill('SIGKILL')
    } catch (e) {}
    sess.client = null
  }
  return true
}

async function startLiveFfmpeg(session) {
  const key = session.roomId
  try {
    const streamUrl = await getLivePlayUrl(key)
    if (liveSessions.get(key) !== session || session.stopped) return

    const ffmpegPath = process.env.FFMPEG_PATH || 'ffmpeg'
    const ffmpegArgs = [
      '-hide_banner',
      '-loglevel', 'error',
      '-headers', 'Referer: https://live.bilibili.com/\r\nUser-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36\r\n',
      '-i', streamUrl,
      '-vf', `fps=${LIVE_FPS},scale=${LIVE_WIDTH}:${LIVE_HEIGHT}`,
      '-q:v', '6',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-'
    ]
    const proc = spawn(ffmpegPath, ffmpegArgs, { stdio: ['ignore', 'pipe', 'pipe'] })
    session.client = proc
    let stderrData = ''
    proc.stdout.on('data', (chunk) => {
      if (liveSessions.get(key) !== session || session.stopped) return
      session._feed(chunk)
    })
    proc.stderr.on('data', (chunk) => {
      stderrData = (stderrData + chunk.toString()).slice(-2000)
    })
    proc.on('error', (err) => {
      if (liveSessions.get(key) !== session) return
      session.client = null
      session.status = 'error'
      session.error = 'ffmpeg 启动失败: ' + err.message + '（请确认服务器已安装 ffmpeg 并加入 PATH）'
    })
    proc.on('close', (code) => {
      if (liveSessions.get(key) !== session) return
      session.client = null
      if (session.stopped) return
      if (session.status === 'streaming' || session.status === 'starting') {
        session.status = 'error'
        const tail = stderrData ? ('；' + stderrData.substring(Math.max(0, stderrData.length - 200))) : ''
        session.error = 'ffmpeg 已退出（退出码 ' + code + '）' + tail
      }
    })
  } catch (err) {
    if (liveSessions.get(key) !== session || session.stopped) return
    if (err && err.offline) {
      session.status = 'offline'
      session.error = '主播未开播'
    } else if (err && (err.code === 'ENOENT' || err.code === 'EACCES' || err.code === 'EPERM')) {
      session.status = 'error'
      session.error = 'ffmpeg 启动失败: ' + err.message + '（请确认服务器已安装 ffmpeg 并加入 PATH）'
    } else {
      session.status = 'error'
      session.error = (err && err.message) ? err.message : '获取直播流失败'
    }
  }
}

function ensureLiveSession(roomId, force) {
  const key = String(roomId)
  const now = Date.now()
  const existing = liveSessions.get(key)
  if (existing) {
    existing.lastAccess = now
    if (force === true) {
      // 用户点重试：强制重建会话
    } else if (existing.status === 'error' && now - existing.lastStartAttempt > 5000) {
      // 失败后 5 秒才允许自动重试
    } else if (existing.status === 'offline' && now - existing.lastStartAttempt > 10000) {
      // 未开播时每 10 秒复查一次
    } else {
      return existing
    }
  }
  stopLiveSession(key)
  const session = {
    roomId: key,
    status: 'starting',
    seq: 0,
    frame: null,
    lastFrameAt: 0,
    createdAt: now,
    lastAccess: now,
    lastStartAttempt: now,
    error: '',
    client: null,
    stopped: false,
    _feed: null
  }
  attachJpegParser(session)
  liveSessions.set(key, session)
  startLiveFfmpeg(session)
  return session
}

/**
 * 用 ffmpeg 解码视频为帧图片
 */
function decodeVideoToFrames(videoUrl, sessionId, cookie) {
  return new Promise((resolve, reject) => {
    const session = sessions.get(sessionId)
    if (!session) {
      reject(new Error('会话不存在'))
      return
    }
    const sessionDir = path.join(OUTPUT_DIR, sessionId)
    if (!fs.existsSync(sessionDir)) {
      fs.mkdirSync(sessionDir, { recursive: true })
    }

    const framePattern = path.join(sessionDir, 'frame_%04d.jpg')
    
    // ffmpeg 命令：提取帧，缩放到手环尺寸
    // -headers: B站视频流需要 Referer 否则 403
    const ffmpegArgs = [
      '-headers', 'Referer: https://www.bilibili.com/\r\nUser-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36\r\n',
      '-i', videoUrl,
      '-vf', `fps=${FRAME_RATE},scale=${FRAME_WIDTH}:${FRAME_HEIGHT}`,
      '-frames:v', String(MAX_FRAMES),
      '-q:v', '5',
      '-y',
      framePattern
    ]

    const ffmpeg = spawn('ffmpeg', ffmpegArgs, {
      stdio: ['ignore', 'pipe', 'pipe']
    })

    let stderrData = ''
    ffmpeg.stderr.on('data', (chunk) => {
      stderrData += chunk.toString()
      // 更新进度
      const frameMatch = stderrData.match(/frame=\s*(\d+)/g)
      if (frameMatch && frameMatch.length > 0) {
        const lastFrame = frameMatch[frameMatch.length - 1].match(/frame=\s*(\d+)/)
        if (lastFrame) {
          session.decodedFrames = parseInt(lastFrame[1])
        }
      }
    })

    ffmpeg.on('close', (code) => {
      // 统计生成的帧文件
      const files = fs.existsSync(sessionDir)
        ? fs.readdirSync(sessionDir).filter(f => f.match(/^frame_\d+\.jpg$/)).sort()
        : []
      if (files.length > 0 && (code === 0 || code === 255)) {
        session.totalFrames = files.length
        session.status = 'ready'
        session.frames = files.map(f => `/api/frame/${sessionId}/${f.replace('frame_', '').replace('.jpg', '')}`)
        resolve(files.length)
      } else {
        session.status = 'error'
        session.error = 'ffmpeg 退出码: ' + code + '，生成帧数: ' + files.length + ', stderr: ' + stderrData.substring(stderrData.length - 500)
        reject(new Error('ffmpeg 解码失败，退出码: ' + code + '，生成帧数: ' + files.length))
      }
    })

    ffmpeg.on('error', (err) => {
      session.status = 'error'
      session.error = err.message
      reject(err)
    })
  })
}

/**
 * 获取本机 IP 地址
 */
function getLocalIP() {
  const interfaces = os.networkInterfaces()
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address
      }
    }
  }
  return '127.0.0.1'
}

/**
 * 生成会话 ID
 */
function genSessionId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 6)
}

// 创建 HTTP 服务器
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`)
  const pathname = url.pathname

  // CORS 头
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  if (req.method === 'OPTIONS') {
    res.writeHead(200)
    res.end()
    return
  }

  // 健康检查
  if (pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ status: 'ok', ip: getLocalIP(), port: PORT }))
    return
  }

  // 获取帧列表（启动解码）
  if (pathname === '/api/frames') {
    const bvid = url.searchParams.get('bvid') || ''
    const cid = url.searchParams.get('cid') || ''
    const cookie = url.searchParams.get('cookie') || ''

    if (!bvid && !cid) {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: '缺少 bvid 或 cid 参数' }))
      return
    }

    try {
      // 如果没有 cid，先获取视频信息
      let actualCid = cid
      if (!actualCid && bvid) {
        const videoInfo = await getVideoInfo(bvid, cookie)
        actualCid = videoInfo.cid ? String(videoInfo.cid) : ''
      }
      if (!actualCid) {
        res.writeHead(400, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: '无法获取 cid' }))
        return
      }

      // 检查是否已有同 cid 的会话（解码中或已完成都复用，避免重复起 ffmpeg）
      let existingSession = null
      for (const [id, sess] of sessions) {
        if (sess.cid === actualCid && (sess.status === 'ready' || sess.status === 'decoding')) {
          existingSession = id
          break
        }
      }

      if (existingSession) {
        const sess = sessions.get(existingSession)
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({
          sessionId: existingSession,
          status: sess.status,
          totalFrames: sess.totalFrames,
          frames: sess.frames
        }))
        return
      }

      // 创建新会话
      const sessionId = genSessionId()
      sessions.set(sessionId, {
        id: sessionId,
        bvid,
        cid: actualCid,
        status: 'decoding',
        totalFrames: 0,
        decodedFrames: 0,
        frames: [],
        createdAt: Date.now()
      })

      // 异步开始解码
      getPlayUrl(bvid, actualCid, cookie)
        .then(({ url: videoUrl }) => {
          return decodeVideoToFrames(videoUrl, sessionId, cookie)
        })
        .then((count) => {
          console.log(`[会话 ${sessionId}] 解码完成，共 ${count} 帧`)
        })
        .catch((err) => {
          console.error(`[会话 ${sessionId}] 解码失败:`, err.message)
          const sess = sessions.get(sessionId)
          if (sess) {
            sess.status = 'error'
            sess.error = err.message
          }
        })

      // 立即返回会话 ID，客户端轮询状态
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({
        sessionId,
        status: 'decoding',
        totalFrames: 0,
        frames: []
      }))
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: err.message }))
    }
    return
  }

  // 查询解码状态
  const statusMatch = pathname.match(/^\/api\/status\/(.+)$/)
  if (statusMatch) {
    const sessionId = statusMatch[1]
    const sess = sessions.get(sessionId)
    if (!sess) {
      res.writeHead(404, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: '会话不存在' }))
      return
    }
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({
      sessionId,
      status: sess.status,
      totalFrames: sess.totalFrames,
      decodedFrames: sess.decodedFrames,
      frames: sess.frames,
      error: sess.error || null
    }))
    return
  }

  // 获取单帧图片
  const frameMatch = pathname.match(/^\/api\/frame\/([^/]+)\/(\d+)$/)
  if (frameMatch) {
    const sessionId = frameMatch[1]
    if (!sessions.has(sessionId) || !/^[a-zA-Z0-9_-]+$/.test(sessionId)) {
      res.writeHead(404, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: '会话不存在' }))
      return
    }
    const frameNum = parseInt(frameMatch[2])
    const paddedNum = String(frameNum).padStart(4, '0')
    const framePath = path.join(OUTPUT_DIR, sessionId, `frame_${paddedNum}.jpg`)

    if (!fs.existsSync(framePath)) {
      res.writeHead(404)
      res.end('Frame not found')
      return
    }

    const img = fs.readFileSync(framePath)
    res.writeHead(200, { 'Content-Type': 'image/jpeg' })
    res.end(img)
    return
  }

  // ============================================================
  // 直播实时取帧（可选功能，需要服务器安装 ffmpeg）
  // ============================================================
  if (pathname === '/api/live/status') {
    const roomId = (url.searchParams.get('room_id') || '').trim()
    if (!/^\d+$/.test(roomId)) {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: '缺少或非法 room_id 参数' }))
      return
    }
    const forceRetry = url.searchParams.get('force') === '1'
    const sess = ensureLiveSession(roomId, forceRetry)
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify({
      status: sess.status,
      room_id: roomId,
      fps: LIVE_FPS,
      seq: sess.seq,
      updatedAt: sess.lastFrameAt || 0,
      frameUrl: sess.frame ? `/api/live/frame?room_id=${roomId}&seq=${sess.seq}` : '',
      error: sess.error || ''
    }))
    return
  }

  if (pathname === '/api/live/frame') {
    const roomId = (url.searchParams.get('room_id') || '').trim()
    if (!/^\d+$/.test(roomId)) {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: '缺少或非法 room_id 参数' }))
      return
    }
    const sess = liveSessions.get(roomId)
    if (sess) sess.lastAccess = Date.now()
    if (!sess || !sess.frame) {
      res.writeHead(404, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify({ error: '暂无可用的直播画面' }))
      return
    }
    res.writeHead(200, {
      'Content-Type': 'image/jpeg',
      'Content-Length': sess.frame.length,
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'X-Frame-Seq': String(sess.seq),
      'X-Frame-Time': String(sess.lastFrameAt)
    })
    res.end(sess.frame)
    return
  }

  if (pathname === '/api/live/stop') {
    const roomId = (url.searchParams.get('room_id') || '').trim()
    if (!/^\d+$/.test(roomId)) {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: '缺少或非法 room_id 参数' }))
      return
    }
    const stopped = stopLiveSession(roomId)
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify({ status: 'ok', stopped }))
    return
  }

  // 404
  res.writeHead(404, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({ error: 'Not found' }))
})

// 定期清理过期会话
setInterval(() => {
  const now = Date.now()
  for (const [id, sess] of sessions) {
    if (now - sess.createdAt > SESSION_TIMEOUT) {
      const sessionDir = path.join(OUTPUT_DIR, id)
      if (fs.existsSync(sessionDir)) {
        fs.rmSync(sessionDir, { recursive: true })
      }
      sessions.delete(id)
      console.log(`[清理] 删除过期会话 ${id}`)
    }
  }
}, 5 * 60 * 1000)

// 直播会话空闲清理：手环端退出后 30 秒停止 ffmpeg，避免长期占用服务器
setInterval(() => {
  const now = Date.now()
  for (const [roomId, sess] of liveSessions) {
    if (now - sess.lastAccess > LIVE_IDLE_MS) {
      console.log(`[直播清理] 停止空闲直播间 ${roomId}`)
      stopLiveSession(roomId)
    }
  }
}, 10 * 1000)

server.listen(PORT, '0.0.0.0', () => {
  const ip = getLocalIP()
  console.log('═══════════════════════════════════════════')
  console.log('  WristBili 视频帧解码服务器')
  console.log('═══════════════════════════════════════════')
  console.log(`  本机地址:  http://${ip}:${PORT}`)
  console.log(`  健康检查:  http://${ip}:${PORT}/api/health`)
  console.log(`  帧率:     ${FRAME_RATE} fps`)
  console.log(`  最大帧数:  ${MAX_FRAMES}`)
  console.log(`  帧尺寸:   ${FRAME_WIDTH}x${FRAME_HEIGHT}`)
  console.log(`  临时目录:  ${OUTPUT_DIR}`)
  console.log('───────────────────────────────────────────')
  console.log('  在手环设置 → 播放源 → 服务器')
  console.log(`  填入地址: ${ip}:${PORT}`)
  console.log('═══════════════════════════════════════════')
})
