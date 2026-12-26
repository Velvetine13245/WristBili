/**
 * 纯 JS 本地二维码生成器（不依赖网络/外部服务）
 *
 * 仅实现 Byte 模式 + 纠错等级 M，支持 Version 1-12（最大 287 字节，
 * 足够存放 B 站 TV 端登录二维码 URL）。算法参考 Kazuhiko Arase 的
 * qrcode-generator（MIT）及 QR Code 标准的 Reed-Solomon / 掩码规则，
 * 全部计算在快应用本地完成。
 */

var CODEWORDS_COUNT = [
  0,
  26, 44, 70, 100, 134, 172, 196, 242, 292, 346,
  404, 466
]

// 纠错等级 M：每版本分块数 / 总纠错码字数
var EC_BLOCKS_M = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8]
var EC_CODEWORDS_M = [0, 10, 16, 26, 36, 48, 64, 72, 88, 110, 130, 150, 176]

var EXP_TABLE = new Array(512)
var LOG_TABLE = new Array(256)

;(function initGalois() {
  var x = 1
  var i = 0
  for (i = 0; i < 255; i++) {
    EXP_TABLE[i] = x
    LOG_TABLE[x] = i
    x <<= 1
    if (x & 0x100) {
      x ^= 0x11D
    }
  }
  for (i = 255; i < 512; i++) {
    EXP_TABLE[i] = EXP_TABLE[i - 255]
  }
})()

function gfMul(x, y) {
  if (x === 0 || y === 0) return 0
  return EXP_TABLE[LOG_TABLE[x] + LOG_TABLE[y]]
}

function polyMul(p1, p2) {
  var coeff = []
  var i = 0
  var j = 0
  for (i = 0; i < p1.length + p2.length - 1; i++) {
    coeff[i] = 0
  }
  for (i = 0; i < p1.length; i++) {
    for (j = 0; j < p2.length; j++) {
      coeff[i + j] ^= gfMul(p1[i], p2[j])
    }
  }
  return coeff
}

function generateECPolynomial(degree) {
  var poly = [1]
  var i = 0
  for (i = 0; i < degree; i++) {
    poly = polyMul(poly, [1, EXP_TABLE[i]])
  }
  return poly
}

function rsEncode(data, gen) {
  var res = []
  var i = 0
  var j = 0
  var len = data.length + gen.length - 1
  for (i = 0; i < len; i++) {
    res[i] = i < data.length ? data[i] : 0
  }
  for (i = 0; i < data.length; i++) {
    var coef = res[i]
    if (coef !== 0) {
      for (j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef)
      }
    }
  }
  return res.slice(data.length)
}

function utf8Bytes(str) {
  var out = []
  var i = 0
  for (i = 0; i < str.length; i++) {
    var c = str.charCodeAt(i)
    if (c < 0x80) {
      out.push(c)
    } else if (c < 0x800) {
      out.push(0xC0 | (c >> 6))
      out.push(0x80 | (c & 0x3F))
    } else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < str.length) {
      var c2 = str.charCodeAt(++i)
      var cp = 0x10000 + ((c - 0xD800) << 10) + (c2 - 0xDC00)
      out.push(0xF0 | (cp >> 18))
      out.push(0x80 | ((cp >> 12) & 0x3F))
      out.push(0x80 | ((cp >> 6) & 0x3F))
      out.push(0x80 | (cp & 0x3F))
    } else {
      out.push(0xE0 | (c >> 12))
      out.push(0x80 | ((c >> 6) & 0x3F))
      out.push(0x80 | (c & 0x3F))
    }
  }
  return out
}

function getBCHDigit(data) {
  var digit = 0
  while (data !== 0) {
    digit++
    data >>>= 1
  }
  return digit
}

var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | 1
var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1)
var G15_BCH = getBCHDigit(G15)

function getFormatBits(mask) {
  // 纠错等级 M 的 bit 值为 0
  var data = mask
  var d = data << 10
  while (getBCHDigit(d) - G15_BCH >= 0) {
    d ^= (G15 << (getBCHDigit(d) - G15_BCH))
  }
  return ((data << 10) | d) ^ G15_MASK
}

var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | 1
var G18_BCH = getBCHDigit(G18)

function getVersionBits(version) {
  var d = version << 12
  while (getBCHDigit(d) - G18_BCH >= 0) {
    d ^= (G18 << (getBCHDigit(d) - G18_BCH))
  }
  return (version << 12) | d
}

function getSymbolSize(version) {
  return version * 4 + 17
}

function getDataCapacityBits(version) {
  var total = CODEWORDS_COUNT[version]
  var ec = EC_CODEWORDS_M[version]
  return (total - ec) * 8
}

function chooseVersion(byteLen) {
  var v = 0
  for (v = 1; v <= 12; v++) {
    var countBits = v <= 9 ? 8 : 16
    var needBits = 4 + countBits + byteLen * 8
    if (needBits <= getDataCapacityBits(v)) {
      return v
    }
  }
  return 0
}

function createDataCodewords(bytes, version) {
  var bits = []
  function put(val, len) {
    var i = 0
    for (i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1)
    }
  }
  put(4, 4) // Byte mode
  put(bytes.length, version <= 9 ? 8 : 16)
  var i = 0
  for (i = 0; i < bytes.length; i++) {
    put(bytes[i], 8)
  }

  var capacityBits = getDataCapacityBits(version)
  if (bits.length + 4 <= capacityBits) {
    put(0, 4)
  }
  while (bits.length % 8 !== 0) {
    bits.push(0)
  }
  var dataCodewords = []
  for (i = 0; i < bits.length; i += 8) {
    var b = 0
    var j = 0
    for (j = 0; j < 8; j++) {
      b = (b << 1) | bits[i + j]
    }
    dataCodewords.push(b)
  }
  var padIndex = 0
  while (dataCodewords.length < capacityBits / 8) {
    dataCodewords.push(padIndex % 2 === 0 ? 0xEC : 0x11)
    padIndex++
  }
  return dataCodewords
}

function buildCodewords(dataCodewords, version) {
  var total = CODEWORDS_COUNT[version]
  var ecTotal = EC_CODEWORDS_M[version]
  var numBlocks = EC_BLOCKS_M[version]
  var blocksInGroup2 = total % numBlocks
  var blocksInGroup1 = numBlocks - blocksInGroup2
  var totalInGroup1 = Math.floor(total / numBlocks)
  var dataTotal = total - ecTotal
  var dataInGroup1 = Math.floor(dataTotal / numBlocks)
  var dataInGroup2 = dataInGroup1 + 1
  var ecCount = totalInGroup1 - dataInGroup1
  var gen = generateECPolynomial(ecCount)

  var dcData = []
  var ecData = []
  var offset = 0
  var b = 0
  var maxDataSize = 0
  for (b = 0; b < numBlocks; b++) {
    var size = b < blocksInGroup1 ? dataInGroup1 : dataInGroup2
    var block = dataCodewords.slice(offset, offset + size)
    dcData.push(block)
    ecData.push(rsEncode(block, gen))
    offset += size
    if (size > maxDataSize) maxDataSize = size
  }

  var out = []
  var i = 0
  var r = 0
  for (i = 0; i < maxDataSize; i++) {
    for (r = 0; r < numBlocks; r++) {
      if (i < dcData[r].length) {
        out.push(dcData[r][i])
      }
    }
  }
  for (i = 0; i < ecCount; i++) {
    for (r = 0; r < numBlocks; r++) {
      out.push(ecData[r][i])
    }
  }
  return out
}

function getRowColCoords(version) {
  if (version === 1) return []
  var posCount = Math.floor(version / 7) + 2
  var size = getSymbolSize(version)
  var intervals = size === 145 ? 26 : Math.ceil((size - 13) / (2 * posCount - 2)) * 2
  var positions = [size - 7]
  var i = 0
  for (i = 1; i < posCount - 1; i++) {
    positions[i] = positions[i - 1] - intervals
  }
  positions.push(6)
  return positions.reverse()
}

function getAlignmentPositions(version) {
  var coords = []
  var pos = getRowColCoords(version)
  var len = pos.length
  var i = 0
  var j = 0
  for (i = 0; i < len; i++) {
    for (j = 0; j < len; j++) {
      if ((i === 0 && j === 0) ||
          (i === 0 && j === len - 1) ||
          (i === len - 1 && j === 0)) {
        continue
      }
      coords.push([pos[i], pos[j]])
    }
  }
  return coords
}

function BitMatrix(size) {
  this.size = size
  this.data = []
  this.reserved = []
  var i = 0
  var total = size * size
  for (i = 0; i < total; i++) {
    this.data[i] = 0
    this.reserved[i] = 0
  }
}

BitMatrix.prototype.set = function(row, col, value, reserved) {
  var idx = row * this.size + col
  this.data[idx] = value ? 1 : 0
  if (reserved) this.reserved[idx] = 1
}

BitMatrix.prototype.get = function(row, col) {
  return this.data[row * this.size + col]
}

BitMatrix.prototype.xor = function(row, col, value) {
  if (value) {
    this.data[row * this.size + col] ^= 1
  }
}

BitMatrix.prototype.isReserved = function(row, col) {
  return this.reserved[row * this.size + col]
}

function setupFinderPattern(matrix) {
  var size = matrix.size
  // 左上 / 右上 / 左下 三个定位图形左上角
  var positions = [[0, 0], [0, size - 7], [size - 7, 0]]
  var p = 0
  var r = 0
  var c = 0
  for (p = 0; p < positions.length; p++) {
    var row = positions[p][0]
    var col = positions[p][1]
    for (r = -1; r <= 7; r++) {
      if (row + r <= -1 || size <= row + r) continue
      for (c = -1; c <= 7; c++) {
        if (col + c <= -1 || size <= col + c) continue
        if ((r >= 0 && r <= 6 && (c === 0 || c === 6)) ||
            (c >= 0 && c <= 6 && (r === 0 || r === 6)) ||
            (r >= 2 && r <= 4 && c >= 2 && c <= 4)) {
          matrix.set(row + r, col + c, true, true)
        } else {
          matrix.set(row + r, col + c, false, true)
        }
      }
    }
  }
}

function setupTimingPattern(matrix) {
  var size = matrix.size
  var r = 0
  for (r = 8; r < size - 8; r++) {
    var value = r % 2 === 0
    matrix.set(r, 6, value, true)
    matrix.set(6, r, value, true)
  }
}

function setupAlignmentPattern(matrix, version) {
  var pos = getAlignmentPositions(version)
  var i = 0
  var r = 0
  var c = 0
  for (i = 0; i < pos.length; i++) {
    var row = pos[i][0]
    var col = pos[i][1]
    for (r = -2; r <= 2; r++) {
      for (c = -2; c <= 2; c++) {
        if (r === -2 || r === 2 || c === -2 || c === 2 || (r === 0 && c === 0)) {
          matrix.set(row + r, col + c, true, true)
        } else {
          matrix.set(row + r, col + c, false, true)
        }
      }
    }
  }
}

function setupFormatInfo(matrix, mask) {
  var size = matrix.size
  var bits = getFormatBits(mask)
  var i = 0
  for (i = 0; i < 15; i++) {
    var mod = ((bits >> i) & 1) === 1
    if (i < 6) {
      matrix.set(i, 8, mod, true)
    } else if (i < 8) {
      matrix.set(i + 1, 8, mod, true)
    } else {
      matrix.set(size - 15 + i, 8, mod, true)
    }
    if (i < 8) {
      matrix.set(8, size - i - 1, mod, true)
    } else if (i < 9) {
      matrix.set(8, 15 - i - 1 + 1, mod, true)
    } else {
      matrix.set(8, 15 - i - 1, mod, true)
    }
  }
  matrix.set(size - 8, 8, 1, true)
}

function setupVersionInfo(matrix, version) {
  if (version < 7) return
  var size = matrix.size
  var bits = getVersionBits(version)
  var i = 0
  for (i = 0; i < 18; i++) {
    var row = Math.floor(i / 3)
    var col = i % 3 + size - 8 - 3
    var mod = ((bits >> i) & 1) === 1
    matrix.set(row, col, mod, true)
    matrix.set(col, row, mod, true)
  }
}

function setupData(matrix, data) {
  var size = matrix.size
  var inc = -1
  var row = size - 1
  var bitIndex = 7
  var byteIndex = 0
  var col = 0
  for (col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--
    while (true) {
      var c = 0
      for (c = 0; c < 2; c++) {
        if (!matrix.isReserved(row, col - c)) {
          var dark = false
          if (byteIndex < data.length) {
            dark = ((data[byteIndex] >>> bitIndex) & 1) === 1
          }
          matrix.set(row, col - c, dark)
          bitIndex--
          if (bitIndex === -1) {
            byteIndex++
            bitIndex = 7
          }
        }
      }
      row += inc
      if (row < 0 || size <= row) {
        row -= inc
        inc = -inc
        break
      }
    }
  }
}

function getMaskAt(pattern, i, j) {
  switch (pattern) {
    case 0: return (i + j) % 2 === 0
    case 1: return i % 2 === 0
    case 2: return j % 3 === 0
    case 3: return (i + j) % 3 === 0
    case 4: return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0
    case 5: return (i * j) % 2 + (i * j) % 3 === 0
    case 6: return ((i * j) % 2 + (i * j) % 3) % 2 === 0
    case 7: return ((i * j) % 3 + (i + j) % 2) % 2 === 0
    default: return false
  }
}

function applyMask(matrix, pattern) {
  var size = matrix.size
  var col = 0
  var row = 0
  for (col = 0; col < size; col++) {
    for (row = 0; row < size; row++) {
      if (!matrix.isReserved(row, col) && getMaskAt(pattern, row, col)) {
        matrix.xor(row, col, true)
      }
    }
  }
}

function getPenalty(matrix) {
  var size = matrix.size
  var points = 0
  var row = 0
  var col = 0
  var sameCountCol = 0
  var sameCountRow = 0
  var lastCol = -1
  var lastRow = -1

  // N1
  for (row = 0; row < size; row++) {
    sameCountCol = 0
    sameCountRow = 0
    lastCol = -1
    lastRow = -1
    for (col = 0; col < size; col++) {
      var module = matrix.get(row, col)
      if (module === lastCol) {
        sameCountCol++
      } else {
        if (sameCountCol >= 5) points += 3 + (sameCountCol - 5)
        lastCol = module
        sameCountCol = 1
      }
      module = matrix.get(col, row)
      if (module === lastRow) {
        sameCountRow++
      } else {
        if (sameCountRow >= 5) points += 3 + (sameCountRow - 5)
        lastRow = module
        sameCountRow = 1
      }
    }
    if (sameCountCol >= 5) points += 3 + (sameCountCol - 5)
    if (sameCountRow >= 5) points += 3 + (sameCountRow - 5)
  }

  // N2
  for (row = 0; row < size - 1; row++) {
    for (col = 0; col < size - 1; col++) {
      var last = matrix.get(row, col) + matrix.get(row, col + 1) +
        matrix.get(row + 1, col) + matrix.get(row + 1, col + 1)
      if (last === 4 || last === 0) points += 3
    }
  }

  // N3
  for (row = 0; row < size; row++) {
    var bitsCol = 0
    var bitsRow = 0
    for (col = 0; col < size; col++) {
      bitsCol = ((bitsCol << 1) & 0x7FF) | matrix.get(row, col)
      if (col >= 10 && (bitsCol === 0x5D0 || bitsCol === 0x05D)) points += 40
      bitsRow = ((bitsRow << 1) & 0x7FF) | matrix.get(col, row)
      if (col >= 10 && (bitsRow === 0x5D0 || bitsRow === 0x05D)) points += 40
    }
  }

  // N4
  var darkCount = 0
  var total = size * size
  var idx = 0
  for (idx = 0; idx < total; idx++) {
    darkCount += matrix.data[idx]
  }
  var k = Math.abs(Math.ceil((darkCount * 100 / total) / 5) - 10)
  points += k * 10
  return points
}

function createMatrix(text) {
  var bytes = utf8Bytes(text)
  var version = chooseVersion(bytes.length)
  if (version === 0) {
    return null
  }
  var dataCodewords = createDataCodewords(bytes, version)
  var codewords = buildCodewords(dataCodewords, version)
  var size = getSymbolSize(version)
  var matrix = new BitMatrix(size)

  setupFinderPattern(matrix)
  setupTimingPattern(matrix)
  setupAlignmentPattern(matrix, version)
  setupFormatInfo(matrix, 0)
  setupVersionInfo(matrix, version)
  setupData(matrix, codewords)

  var bestMask = 0
  var lowerPenalty = 999999999
  var p = 0
  for (p = 0; p < 8; p++) {
    setupFormatInfo(matrix, p)
    applyMask(matrix, p)
    var penalty = getPenalty(matrix)
    applyMask(matrix, p)
    if (penalty < lowerPenalty) {
      lowerPenalty = penalty
      bestMask = p
    }
  }
  applyMask(matrix, bestMask)
  setupFormatInfo(matrix, bestMask)
  return {
    version: version,
    size: size,
    data: matrix.data
  }
}

/**
 * 生成用于模板渲染的横向合并暗块列表。
 * 返回 { sizePx, cellPx, moduleCount, dots: [{x,y,w,h}] }
 * 尺寸包含 4 模块静区，整体像素不超过 maxPx（默认 228）。
 */
function encode(text, maxPx) {
  var matrix = createMatrix(String(text || ''))
  if (!matrix) {
    return null
  }
  var quiet = 4
  var totalModules = matrix.size + quiet * 2
  var limit = maxPx || 228
  var cellPx = Math.floor(limit / totalModules)
  if (cellPx < 2) cellPx = 2
  if (cellPx > 8) cellPx = 8
  var sizePx = totalModules * cellPx
  var dots = []
  var r = 0
  var c = 0
  for (r = 0; r < matrix.size; r++) {
    var runStart = -1
    for (c = 0; c <= matrix.size; c++) {
      var dark = c < matrix.size ? matrix.data[r * matrix.size + c] === 1 : false
      if (dark && runStart < 0) {
        runStart = c
      } else if (!dark && runStart >= 0) {
        dots.push({
          x: (runStart + quiet) * cellPx,
          y: (r + quiet) * cellPx,
          w: (c - runStart) * cellPx,
          h: cellPx
        })
        runStart = -1
      }
    }
  }
  return {
    sizePx: sizePx,
    cellPx: cellPx,
    moduleCount: matrix.size,
    quiet: quiet,
    version: matrix.version,
    dots: dots
  }
}

export default {
  encode: encode,
  createMatrix: createMatrix
}
