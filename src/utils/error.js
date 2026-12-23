// 统一提取接口 / 运行时错误提示
export function getErrorMessage(error, fallback = '操作失败') {
  if (!error) return fallback
  if (typeof error === 'string') return error || fallback
  const data = error.response?.data
  if (data && typeof data === 'object' && !(data instanceof Blob)) {
    const msg = data.detail || data.message || data.error
    if (msg) return String(msg)
  }
  if (typeof error.message === 'string' && error.message) return error.message
  return fallback
}
