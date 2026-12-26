/**
 * 轻量 TTL 缓存（内存 + @system.storage 持久化）
 *
 * 设计要点：
 * - 内存命中时同步回调，页面内重复读取不会反复 JSON.parse。
 * - 首次未命中时读 storage，解析一次后写入内存；过期数据自动忽略。
 * - 调用方通过 key + ttlMs 控制缓存范围与过期时间。
 */

import storage from '@system.storage'

var PREFIX = 'bc1_'
var INDEX_KEY = PREFIX + 'index'
var mem = {}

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

function updateIndex(sk, add) {
  storage.get({
    key: INDEX_KEY,
    success: function(raw) {
      var arr = []
      try {
        arr = JSON.parse(raw || '[]')
      } catch (e) {
        arr = []
      }
      if (!Array.isArray(arr)) arr = []
      var idx = arr.indexOf(sk)
      if (add) {
        if (idx < 0) arr.push(sk)
      } else if (idx >= 0) {
        arr.splice(idx, 1)
      }
      storage.set({ key: INDEX_KEY, value: JSON.stringify(arr), fail: function() {} })
    },
    fail: function() {
      if (add) {
        storage.set({ key: INDEX_KEY, value: JSON.stringify([sk]), fail: function() {} })
      }
    }
  })
}

export default {
  /**
   * 读取缓存。命中内存同步回调；否则读取 storage。
   * callback(value) 未命中/已过期时 value 为 null。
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
    storage.get({
      key: sk,
      success: function(raw) {
        if (!raw) {
          cb(null)
          return
        }
        var parsed = null
        try {
          parsed = JSON.parse(raw)
        } catch (e) {
          parsed = null
        }
        if (parsed && parsed.e > nowMs() && parsed.v !== undefined) {
          mem[key] = { value: parsed.v, expires: parsed.e }
          cb(parsed.v)
        } else {
          cb(null)
          try {
            storage.delete({ key: sk, fail: function() {} })
          } catch (e2) {}
        }
      },
      fail: function() {
        cb(null)
      }
    })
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
   * 写入缓存，ttlMs 为过期毫秒数。
   */
  set: function(key, value, ttlMs) {
    var ttl = ttlMs || 0
    var expires = nowMs() + ttl
    var sk = storageKey(key)
    mem[key] = { value: value, expires: expires }
    updateIndex(sk, true)
    try {
      storage.set({
        key: sk,
        value: JSON.stringify({ v: value, e: expires }),
        fail: function() {}
      })
    } catch (e) {}
  },

  /**
   * 删除单个缓存。
   */
  remove: function(key) {
    var sk = storageKey(key)
    delete mem[key]
    updateIndex(sk, false)
    try {
      storage.delete({ key: sk, fail: function() {} })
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
    storage.get({
      key: INDEX_KEY,
      success: function(raw) {
        var arr = []
        try {
          arr = JSON.parse(raw || '[]')
        } catch (e) {
          arr = []
        }
        if (!Array.isArray(arr) || arr.length === 0) {
          done()
          return
        }
        var remaining = arr.length
        var finishOne = function() {
          remaining--
          if (remaining <= 0) done()
        }
        for (var i = 0; i < arr.length; i++) {
          storage.delete({ key: arr[i], success: finishOne, fail: finishOne })
        }
      },
      fail: function() {
        done()
      }
    })
    try {
      storage.delete({ key: INDEX_KEY, fail: function() {} })
    } catch (e) {}
  }
}
