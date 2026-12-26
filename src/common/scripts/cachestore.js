/**
 * 轻量 TTL 缓存（内存 + @system.storage 分片持久化）
 *
 * 设计要点：
 * - 内存命中时同步回调，页面内重复读取不会反复 JSON.parse。
 * - @system.storage 单值长度有限（Vela 设备上通常不超过 1KB），较大的缓存值
 *   按 240 字符分片写入 bc1_<hash>_0..n，元信息放 bc1_<hash>；读取时合并。
 * - 任何 storage 调用失败/异常/超时都只当作缓存未命中，绝不向页面抛异常，
 *   也不让缓存写入阻塞页面主流程。
 * - 调用方通过 key + ttlMs 控制缓存范围与过期时间。
 */

import storage from '@system.storage'

var PREFIX = 'bc1_'
var INDEX_KEY = PREFIX + 'index'
var CHUNK_SIZE = 240
var READ_TIMEOUT = 1500
var mem = {}
var indexBusy = false
var indexQueue = []

function nowMs() {
  return new Date().getTime()
}

function hashKey(str) {
  var h = 5381
  var i = 0
  for (i = 0; i < str.length; i++) {
    h = ((h << 5) + h + str.charCodeAt(i)) & 0xffffffff
  }
  return (h >>> 0).toString(16)
}

function storageKey(key) {
  return PREFIX + hashKey(key)
}

function chunkKey(baseKey, index) {
  return baseKey + '_' + index
}

function safeSet(key, value, callback) {
  var called = false
  function finish(ok) {
    if (called) return
    called = true
    if (callback) callback(ok)
  }
  try {
    storage.set({
      key: key,
      value: value,
      success: function() { finish(true) },
      fail: function() { finish(false) }
    })
  } catch (e) {
    finish(false)
  }
}

function safeGet(key, callback) {
  var called = false
  function finish(value) {
    if (called) return
    called = true
    callback(value)
  }
  try {
    storage.get({
      key: key,
      success: function(raw) {
        finish(raw === undefined ? null : raw)
      },
      fail: function() { finish(null) }
    })
  } catch (e) {
    finish(null)
  }
}

function safeDelete(key, callback) {
  var called = false
  function finish() {
    if (called) return
    called = true
    if (callback) callback()
  }
  try {
    storage.delete({
      key: key,
      success: finish,
      fail: finish
    })
  } catch (e) {
    finish()
  }
}

function splitChunks(payload) {
  var chunks = []
  var start = 0
  while (start < payload.length) {
    var end = start + CHUNK_SIZE
    if (end > payload.length) end = payload.length
    // 避免把 UTF-16 代理对切成两半
    if (end < payload.length) {
      var code = payload.charCodeAt(end - 1)
      if (code >= 0xD800 && code <= 0xDBFF) {
        end = end - 1
      }
    }
    if (end <= start) end = start + 1
    chunks.push(payload.substring(start, end))
    start = end
  }
  if (chunks.length === 0) chunks.push('')
  return chunks
}

function writeRaw(baseKey, payload, expires, callback) {
  if (typeof payload !== 'string') {
    if (callback) callback(false)
    return
  }
  var chunks = splitChunks(payload)
  var remaining = chunks.length
  var failed = false
  var i = 0
  function onChunkDone(ok) {
    if (!ok) failed = true
    remaining--
    if (remaining > 0) return
    if (failed) {
      safeDelete(baseKey)
      if (callback) callback(false)
      return
    }
    safeSet(baseKey, JSON.stringify({ n: chunks.length, e: expires || 0 }), callback)
  }
  for (i = 0; i < chunks.length; i++) {
    safeSet(chunkKey(baseKey, i), chunks[i], onChunkDone)
  }
}

function deleteStored(baseKey) {
  safeGet(baseKey, function(metaRaw) {
    var n = 0
    var parsed = null
    if (metaRaw) {
      try {
        parsed = JSON.parse(metaRaw)
      } catch (e) {
        parsed = null
      }
    }
    if (parsed && parsed.n > 0) {
      n = parsed.n
    }
    safeDelete(baseKey)
    var i = 0
    for (i = 0; i < n; i++) {
      safeDelete(chunkKey(baseKey, i))
    }
  })
}

function readRaw(baseKey, callback) {
  safeGet(baseKey, function(metaRaw) {
    if (!metaRaw) {
      callback(null, 0)
      return
    }
    var meta = null
    try {
      meta = JSON.parse(metaRaw)
    } catch (e) {
      meta = null
    }
    if (!meta || typeof meta.n !== 'number' || meta.n < 0) {
      callback(null, 0)
      return
    }
    if (meta.e && meta.e <= nowMs()) {
      deleteStored(baseKey)
      callback(null, 0)
      return
    }
    var count = meta.n
    if (count === 0) {
      callback('', meta.e)
      return
    }
    var parts = new Array(count)
    var remaining = count
    var failed = false
    var i = 0
    function onChunkRead(idx, value) {
      if (value === null || value === undefined) {
        failed = true
      } else {
        parts[idx] = value
      }
      remaining--
      if (remaining > 0) return
      if (failed) {
        callback(null, 0)
        return
      }
      callback(parts.join(''), meta.e)
    }
    for (i = 0; i < count; i++) {
      ;(function(idx) {
        safeGet(chunkKey(baseKey, idx), function(value) {
          onChunkRead(idx, value)
        })
      })(i)
    }
  })
}

function updateIndexNow(sk, add, callback) {
  readRaw(INDEX_KEY, function(raw) {
    var arr = []
    if (raw) {
      try {
        arr = JSON.parse(raw)
      } catch (e) {
        arr = []
      }
    }
    if (!Array.isArray(arr)) arr = []
    var idx = arr.indexOf(sk)
    if (add) {
      if (idx < 0) arr.push(sk)
    } else if (idx >= 0) {
      arr.splice(idx, 1)
    }
    writeRaw(INDEX_KEY, JSON.stringify(arr), 0, callback)
  })
}

function updateIndex(sk, add) {
  indexQueue.push({ sk: sk, add: add })
  if (indexBusy) return
  indexBusy = true
  function next() {
    var task = indexQueue.shift()
    if (!task) {
      indexBusy = false
      return
    }
    updateIndexNow(task.sk, task.add, function() {
      next()
    })
  }
  next()
}

export default {
  /**
   * 读取缓存。命中内存同步回调；否则读取 storage。
   * callback(value) 未命中/已过期时 value 为 null。永远不会同步抛异常。
   */
  get: function(key, callback) {
    var cb = callback || function() {}
    var sk = storageKey(key)
    var entry = mem[key]
    if (entry) {
      if (entry.expires > nowMs()) {
        cb(entry.value)
        return
      }
      delete mem[key]
    }
    var done = false
    var timer = setTimeout(function() {
      if (done) return
      done = true
      cb(null)
    }, READ_TIMEOUT)
    function finish(value) {
      if (done) return
      done = true
      clearTimeout(timer)
      cb(value)
    }
    try {
      readRaw(sk, function(raw, expires) {
        if (raw === null || raw === undefined) {
          finish(null)
          return
        }
        var parsed = null
        var okParse = true
        try {
          parsed = JSON.parse(raw)
        } catch (e) {
          okParse = false
        }
        if (!okParse) {
          finish(null)
          return
        }
        var memExpires = expires || (nowMs() + 60 * 1000)
        mem[key] = { value: parsed, expires: memExpires }
        finish(parsed)
      })
    } catch (e) {
      finish(null)
    }
  },

  /**
   * 只查内存（不触发 storage 读取），用于同步旁路场景。
   */
  peek: function(key) {
    var entry = mem[key]
    if (entry && entry.expires > nowMs()) {
      return entry.value
    }
    return null
  },

  /**
   * 写入缓存，ttlMs 为过期毫秒数。缓存失败不会影响调用方。
   */
  set: function(key, value, ttlMs) {
    var ttl = ttlMs || 0
    var expires = nowMs() + ttl
    var payload = ''
    try {
      payload = JSON.stringify(value)
    } catch (e) {
      return
    }
    if (payload === undefined) {
      return
    }
    mem[key] = { value: value, expires: expires }
    var sk = storageKey(key)
    try {
      updateIndex(sk, true)
    } catch (e) {}
    try {
      writeRaw(sk, payload, expires)
    } catch (e) {}
  },

  /**
   * 删除单个缓存。
   */
  remove: function(key) {
    var sk = storageKey(key)
    delete mem[key]
    try {
      updateIndex(sk, false)
    } catch (e) {}
    try {
      deleteStored(sk)
    } catch (e) {}
  },

  /**
   * 仅清空内存缓存（用于调试/页面切换场景）。
   */
  clearMemory: function() {
    mem = {}
  },

  /**
   * 清空所有持久化缓存（供设置页“清除缓存”调用）。
   */
  clearAll: function(callback) {
    mem = {}
    var done = callback || function() {}
    readRaw(INDEX_KEY, function(raw) {
      var arr = []
      if (raw) {
        try {
          arr = JSON.parse(raw)
        } catch (e) {
          arr = []
        }
      }
      if (!Array.isArray(arr) || arr.length === 0) {
        safeDelete(INDEX_KEY)
        done()
        return
      }
      var i = 0
      for (i = 0; i < arr.length; i++) {
        deleteStored(arr[i])
      }
      deleteStored(INDEX_KEY)
      done()
    })
  }
}
