import { compactTimestamp } from './format'

// 识别后端以 JSON 返回的下载错误（responseType=blob 时也会拿到 JSON）
export function isJsonResponse(res) {
  const contentType = String(res?.headers?.['content-type'] || '')
  const blobType = String(res?.data?.type || '')
  return contentType.includes('application/json') || blobType.includes('application/json')
}

export async function parseBlobErrorMessage(blob, fallback = '下载失败') {
  try {
    if (blob && typeof blob.text === 'function') {
      const text = await blob.text()
      if (text) {
        const data = JSON.parse(text)
        return data.message || data.detail || data.error || fallback
      }
    }
  } catch (_) {
    // 非法 JSON 时回退为兜底文案
  }
  return fallback
}

export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// 统一保存文件响应：识别 JSON 错误并抛出，成功则触发浏览器下载
export async function saveBlobResponse(res, filename) {
  if (isJsonResponse(res)) {
    const msg = await parseBlobErrorMessage(res.data, '下载失败')
    throw new Error(msg)
  }
  const blob = res.data
  if (!(blob instanceof Blob)) {
    const msg = blob && typeof blob === 'object' ? (blob.message || blob.detail || '下载失败') : '下载失败'
    throw new Error(msg)
  }
  triggerDownload(blob, filename)
}

export function batchZipName(prefix) {
  return `${prefix}_批量_${compactTimestamp()}.zip`
}
