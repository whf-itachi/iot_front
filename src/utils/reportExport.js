// 报表打印 / PDF 导出公共能力（加工日志、平面度、报表中心共用）

// 加工日志 / 平面度打印样式（包含曲线图与测量数据表格样式）
export const REPORT_PRINT_CSS = `*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Microsoft YaHei',sans-serif;padding:24px;color:#f1f5f9;background:#1a2940}.rp-title{background:linear-gradient(135deg,#60c7f3,#38bdf8);color:#0f172a;text-align:center;font-size:22px;font-weight:700;padding:16px}.rp-subtitle{display:flex;gap:16px;padding:12px 18px;background:#1a2940;border:1px solid rgba(148,163,184,0.1);border-top:none;font-size:13px;color:#bcc9db}.rp-table{width:100%;border-collapse:collapse;border:1px solid rgba(148,163,184,0.1)}.rp-section{background:rgba(96,199,243,0.08);color:#60c7f3;font-size:13px;font-weight:700;padding:9px 18px}.rp-table td{padding:8px 18px;border-bottom:1px solid rgba(148,163,184,0.05);font-size:13px}.rp-label{color:#8ea0b4;width:150px}.rp-value{color:#f1f5f9;font-weight:600}.rp-unit{color:#bcc9db}.c-ok{color:#4ade80;font-weight:700}.c-fail{color:#fca5a5;font-weight:700}.chart-box{width:100%;height:380px}.rp-section-inner{background:rgba(96,199,243,0.08);color:#60c7f3;font-size:13px;font-weight:700;padding:9px 18px}.table-wrap table{width:100%;border-collapse:collapse}.table-wrap th{background:#1a2940;color:#bcc9db;font-weight:600;padding:8px 14px;border-bottom:1px solid rgba(148,163,184,0.1);text-align:center}.table-wrap td{padding:6px 14px;border-bottom:1px solid rgba(148,163,184,0.05);text-align:center;color:#f1f5f9}@media print{body{padding:6mm}}`

function replaceCanvases(sourceEl, cloneEl) {
  const originalCanvases = sourceEl.querySelectorAll('canvas')
  const cloneCanvases = cloneEl.querySelectorAll('canvas')
  for (let i = 0; i < originalCanvases.length; i++) {
    const origCanvas = originalCanvases[i]
    const cloneCanvas = cloneCanvases[i]
    if (!cloneCanvas || !origCanvas.width || !origCanvas.height) continue
    const img = document.createElement('img')
    img.src = origCanvas.toDataURL('image/png')
    img.style.width = origCanvas.offsetWidth + 'px'
    img.style.height = origCanvas.offsetHeight + 'px'
    img.style.display = 'block'
    cloneCanvas.parentNode.replaceChild(img, cloneCanvas)
  }
}

// 打开新窗口打印指定 DOM 区域；自动把 canvas 替换为图片避免图表丢失
export function printElement(el, { title = '报表', css = REPORT_PRINT_CSS } = {}) {
  if (!el) throw new Error('未找到可打印内容')
  const clone = el.cloneNode(true)
  replaceCanvases(el, clone)
  const w = window.open('', '_blank', 'width=900,height=700')
  if (!w) throw new Error('打印窗口被浏览器拦截，请允许弹出窗口后重试')
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title><style>${css}</style></head><body>${clone.innerHTML}</body></html>`)
  w.document.close()
  setTimeout(() => {
    w.focus()
    w.print()
    w.close()
  }, 400)
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('报表图片渲染失败'))
    img.src = src
  })
}

// 加工日志 / 平面度：按分节截图并自动切页，避免长报表被截断
export async function exportPagedSectionPdf({
  pageSelector = '.report-page',
  items = [],
  filename = 'report.pdf',
  backgroundColor = '#1a2332',
  scale = 3,
}) {
  const page = document.querySelector(pageSelector)
  if (!page) throw new Error('未找到可导出的报表内容')
  const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
    import('jspdf'),
    import('html2canvas'),
  ])

  const doc = new jsPDF('p', 'mm', 'a4')
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const margin = 8
  const contentW = pageW - margin * 2
  const contentH = pageH - margin * 2

  async function renderElement(el) {
    const canvas = await html2canvas(el, { scale, backgroundColor, logging: false })
    return { dataURL: canvas.toDataURL('image/png'), mmHeight: contentW * (canvas.height / canvas.width) }
  }

  async function addSection(imgURL, mmHeight, y) {
    let cy = y
    if (mmHeight <= 0) return cy
    const img = await loadImage(imgURL)
    const pxPerMm = img.naturalWidth / contentW
    let srcY = 0
    let rem = mmHeight
    while (rem > 0) {
      const space = contentH - cy
      if (space < 5) {
        doc.addPage()
        cy = margin
        continue
      }
      const sliceMm = Math.min(rem, space)
      const srcH = Math.ceil(sliceMm * pxPerMm)
      const c = document.createElement('canvas')
      c.width = img.naturalWidth
      c.height = srcH
      c.getContext('2d').drawImage(img, 0, Math.floor(srcY), img.naturalWidth, srcH, 0, 0, img.naturalWidth, srcH)
      doc.addImage(c.toDataURL('image/png'), 'PNG', margin, cy, contentW, sliceMm)
      cy += sliceMm + 1.5
      srcY += srcH
      rem -= sliceMm
    }
    return cy
  }

  let y = margin
  for (const item of items) {
    let rendered = null
    if (item.selector) {
      const el = page.querySelector(item.selector)
      if (!el) continue
      rendered = await renderElement(el)
    } else if (item.element) {
      rendered = await renderElement(item.element)
    } else if (item.chart) {
      const chart = typeof item.chart === 'function' ? item.chart() : item.chart
      if (!chart || typeof chart.getDataURL !== 'function') continue
      const dataURL = chart.getDataURL({
        type: 'png',
        pixelRatio: item.pixelRatio || 3,
        backgroundColor: item.backgroundColor || backgroundColor,
      })
      const img = await loadImage(dataURL)
      rendered = { dataURL, mmHeight: contentW * (img.naturalHeight / img.naturalWidth) }
    }
    if (rendered) y = await addSection(rendered.dataURL, rendered.mmHeight, y)
  }
  doc.save(filename)
}

// A4 纵向 PDF 版心尺寸（mm），离屏分页计算与导出共用
export const PDF_LAYOUT = { width: 210, height: 297, margin: 8, contentW: 194, contentH: 281 }

// 报表中心：每个 .pdf-section 作为不可分割整体分页导出
export async function exportSectionsPdf({
  pageSelector = '.report-page',
  sectionsSelector = '.pdf-section',
  filename = 'report.pdf',
  backgroundColor = '#ffffff',
  scale = 2,
}) {
  const page = document.querySelector(pageSelector)
  if (!page) throw new Error('未找到可导出的报表内容')
  const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
    import('jspdf'),
    import('html2canvas'),
  ])
  const doc = new jsPDF('p', 'mm', 'a4')
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const margin = 8
  const contentW = pageW - margin * 2
  const contentH = pageH - margin * 2

  const sections = Array.from(page.querySelectorAll(sectionsSelector))
  let y = margin
  for (const sec of sections) {
    const canvas = await html2canvas(sec, { scale, backgroundColor, logging: false, useCORS: true })
    const hMm = contentW * (canvas.height / canvas.width)
    const mbPx = parseFloat(getComputedStyle(sec).marginBottom) || 0
    const mbMm = (mbPx / (sec.offsetWidth || 1)) * contentW

    // 单个分节高于整页时不再整体等比缩小居中，改为按内容宽度纵向切片跨页输出
    if (hMm > contentH) {
      const img = await loadImage(canvas.toDataURL('image/png'))
      const pxPerMm = img.naturalWidth / contentW
      let srcY = 0
      while (srcY < img.naturalHeight) {
        const space = margin + contentH - y
        if (space < 12) {
          doc.addPage()
          y = margin
          continue
        }
        const restH = img.naturalHeight - srcY
        let sliceH = Math.min(restH, Math.max(1, Math.floor(space * pxPerMm)))
        if (restH - sliceH <= 2) sliceH = restH // 避免最后多出一行像素的空白页
        const sliceMm = sliceH / pxPerMm
        const c = document.createElement('canvas')
        c.width = img.naturalWidth
        c.height = sliceH
        const ctx = c.getContext('2d')
        ctx.fillStyle = backgroundColor || '#ffffff'
        ctx.fillRect(0, 0, c.width, c.height)
        ctx.drawImage(img, 0, srcY, img.naturalWidth, sliceH, 0, 0, img.naturalWidth, sliceH)
        doc.addImage(c.toDataURL('image/png'), 'PNG', margin, y, contentW, sliceMm)
        y += sliceMm
        srcY += sliceH
        if (srcY < img.naturalHeight) {
          doc.addPage()
          y = margin
        }
      }
      y += mbMm
      continue
    }

    if (y + hMm > margin + contentH) {
      doc.addPage()
      y = margin
    }
    doc.addImage(canvas.toDataURL('image/png'), 'PNG', margin, y, contentW, hMm)
    y += hMm + mbMm
  }
  doc.save(filename)
}
