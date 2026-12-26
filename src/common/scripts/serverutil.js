/**
 * 服务器模式公共工具
 *
 * 统一服务器地址规范化与 URL 拼接，避免各页面重复拼接 http:// 导致
 * 用户填写 https:// 地址（如 Render 等公网部署）时无法连接。
 */

function normalizeAddr(addr) {
  var a = (addr || '').trim()
  if (!a) {
    return ''
  }
  while (a.length > 1 && a.charAt(a.length - 1) === '/') {
    a = a.substring(0, a.length - 1)
  }
  var lower = a.toLowerCase()
  if (lower.indexOf('http://') !== 0 && lower.indexOf('https://') !== 0) {
    a = 'http://' + a
  }
  return a
}

function buildUrl(base, path) {
  var b = normalizeAddr(base)
  if (!b) {
    return ''
  }
  var p = path || ''
  if (p.indexOf('http://') === 0 || p.indexOf('https://') === 0) {
    return p
  }
  if (!p) {
    return b
  }
  if (p.charAt(0) !== '/') {
    p = '/' + p
  }
  return b + p
}

function parseJson(data) {
  if (typeof data !== 'string') {
    return data
  }
  try {
    return JSON.parse(data)
  } catch (e) {
    return null
  }
}

function shortAddr(addr) {
  var a = normalizeAddr(addr)
  if (!a) {
    return '未设置'
  }
  a = a.replace('http://', '').replace('https://', '')
  if (a.length > 20) {
    a = a.substring(0, 18) + '...'
  }
  return a
}

export default {
  normalizeAddr: normalizeAddr,
  buildUrl: buildUrl,
  parseJson: parseJson,
  shortAddr: shortAddr
}
