// 统一时间 / 数值格式化工具
// 时间戳兼容秒/毫秒（按 1e12 阈值判断），字符串支持 ISO、日期串等
const SECONDS_THRESHOLD = 1e12
const pad = (n) => String(n).padStart(2, '0')

export function parseDate(value) {
  if (value === null || value === undefined || value === '' || value === 0) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  const text = typeof value === 'string' ? value.trim() : value
  if (text === '') return null
  const numeric = typeof text === 'number' || /^\d+(\.\d+)?$/.test(String(text))
  if (numeric) {
    const n = Number(text)
    if (!Number.isFinite(n) || n <= 0) return null
    const date = new Date(n > SECONDS_THRESHOLD ? n : n * 1000)
    return Number.isNaN(date.getTime()) ? null : date
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

// YYYY-MM-DD HH:mm:ss
export function formatDateTime(value, fallback = '-') {
  const d = parseDate(value)
  if (!d) return fallback
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

// MM-DD HH:mm（紧凑展示，如首页告警时间）
export function formatShortDateTime(value, fallback = '--:--') {
  const d = parseDate(value)
  if (!d) return fallback
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// YYYY-MM-DD
export function formatDate(value, fallback = '-') {
  const d = parseDate(value)
  if (!d) return fallback
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function formatDateFromDate(date = new Date()) {
  const d = parseDate(date)
  if (!d) return '-'
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayStr() {
  return formatDateFromDate(new Date())
}

export function daysAgoStr(days = 0) {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return formatDateFromDate(d)
}

export function monthStartStr() {
  const now = new Date()
  return formatDateFromDate(new Date(now.getFullYear(), now.getMonth(), 1))
}

export function compactTimestamp(date = new Date()) {
  const d = parseDate(date) || new Date()
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
}

export function formatNumber(value, digits = 2, fallback = '-') {
  if (value === null || value === undefined || value === '') return fallback
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return n.toFixed(digits)
}
