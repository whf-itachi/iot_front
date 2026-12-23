<template>
  <BladeExplorer
    :devices="devices"
    :loading-devices="loadingDevices"
    :devices-error="devicesError"
    :selected-device="selectedDevice"
    :blades="blades"
    :loading-blades="loadingBlades"
    :blades-error="bladesError"
    :total="total"
    :current-page="currentPage"
    :page-size="pageSize"
    :viewing="viewingBlade"
    list-title="叶片列表"
    empty-list-text="该设备暂无测量数据"
    @select-device="handleSelectDevice"
    @batch-download="showBatchDialog = true"
    @retry-devices="loadDevices"
    @retry-blades="fetchBlades"
    @update:current-page="onPageChange"
    @update:page-size="onPageSizeChange"
  >
    <template #blade="{ blade: b }">
      <li class="blade-item" @click="selectBlade(b)">
        <span class="blade-name">{{ b.blade_id }}</span>
        <span class="blade-time">{{ formatDateTime(b.measure_time) }}</span>
        <span class="blade-badge-wrap">
          <span v-if="b.before_id" class="badge ok">前</span>
          <span v-if="b.after_id" class="badge ok">后</span>
          <span v-if="!b.before_id && !b.after_id" class="badge none">无</span>
        </span>
      </li>
    </template>

    <template #detail>
      <div v-if="loadingDetail" class="empty-state"><p>加载中...</p></div>
      <div v-else-if="detailError" class="empty-state">
        <p class="detail-error">{{ detailError }}</p>
        <div class="detail-actions">
          <button class="back-btn" type="button" @click="retryDetail">重试</button>
          <button class="back-btn" type="button" @click="handleBack">← 返回叶片列表</button>
        </div>
      </div>
      <div v-else-if="!currentData" class="empty-state">
        <p>该叶片暂无测量数据</p>
        <button class="back-btn" type="button" style="margin-top:12px" @click="handleBack">← 返回叶片列表</button>
      </div>
      <template v-else>
        <div class="detail-header">
          <button class="back-btn" type="button" @click="handleBack">← 返回叶片列表</button>
          <h2>叶片：{{ selectedBlade.blade_id }}</h2>
          <div class="stage-toggle">
            <button class="toggle-btn" type="button" :class="{ active: stage === 'before' }" @click="stage = 'before'" :disabled="!selectedBlade.before">加工前</button>
            <button class="toggle-btn" type="button" :class="{ active: stage === 'after' }" @click="stage = 'after'" :disabled="!selectedBlade.after">加工后</button>
            <div class="tool-group">
              <button class="tool-btn" type="button" @click="handlePrint">🖨 打印</button>
              <button class="tool-btn" type="button" @click="handleExportPDF" :disabled="exporting">📄 PDF</button>
              <button class="tool-btn" type="button" @click="handleExportExcel">📊 Excel</button>
            </div>
          </div>
        </div>

        <div class="report-wrapper print-report" :id="'report-area-' + stage">
          <div class="report-page">
            <div class="rp-title">平面度报表（{{ stage === 'before' ? '加工前' : '加工后' }}）</div>
            <div class="rp-subtitle">
              <span>叶片 ID：{{ currentData.blade_id || '-' }}</span>
              <span>设备：{{ selectedBlade.device_name || '-' }}</span>
              <span>测量时间：{{ formatDateTime(currentData.measure_time) }}</span>
            </div>

            <table class="rp-table">
              <tbody>
                <tr><td colspan="3" class="rp-section">统计数据</td></tr>
                <tr><td class="rp-label">最大值</td><td class="rp-value">{{ formatNumber(currentData.max_value, 2) }}</td><td class="rp-unit">mm</td></tr>
                <tr><td class="rp-label">最小值</td><td class="rp-value">{{ formatNumber(currentData.min_value, 2) }}</td><td class="rp-unit">mm</td></tr>
                <tr><td class="rp-label">峰峰值（P-V值）</td><td class="rp-value">{{ formatNumber(currentData.pv_value, 2) }}</td><td class="rp-unit">mm</td></tr>
                <tr><td class="rp-label">RMS</td><td class="rp-value">{{ formatNumber(currentData.rms, 2) }}</td><td class="rp-unit">mm</td></tr>
              </tbody>
            </table>

            <div class="chart-section">
              <div class="rp-section-inner">曲线图</div>
              <div v-if="hasChartData(currentData)" class="chart-container">
                <div ref="chartRef" class="chart-box"></div>
              </div>
              <div v-else class="chart-empty">无曲线数据</div>
            </div>

            <div class="data-section" v-if="hasTableData(currentData)">
              <div class="rp-section-inner">测量数据</div>
              <div class="table-wrap">
                <table>
                  <thead><tr><th>#</th><th>孔角度 (°)</th><th>孔测量值 (mm)</th></tr></thead>
                  <tbody>
                    <tr v-for="(angle, di) in currentData.hole_angle" :key="di">
                      <td>{{ di + 1 }}</td>
                      <td>{{ formatNumber(angle, 4) }}</td>
                      <td>{{ formatNumber(currentData.hole_value?.[di], 4) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <!-- 离屏 PDF 导出区：白色浅色主题，样式与报表中心 PDF 保持一致 -->
        <div class="report-wrapper pdf-light pdf-offscreen" aria-hidden="true">
          <div class="report-page" id="flatness-pdf-page">
            <section class="pdf-section">
              <div class="pdf-doc-title">平面度测量报表（{{ stage === 'before' ? '加工前' : '加工后' }}）</div>
              <div class="pdf-doc-sub">叶片 ID：{{ currentData.blade_id || '-' }} ｜ 设备：{{ selectedBlade.device_name || '-' }} ｜ 测量时间：{{ formatDateTime(currentData.measure_time) }}</div>
            </section>

            <section class="pdf-section">
              <h3 class="pdf-section-title">一、统计数据</h3>
              <div class="chart-card">
                <table class="data-table pdf-kv-table">
                  <tbody>
                    <tr><td>最大值</td><td>{{ formatNumber(currentData.max_value, 2) }}</td><td class="pdf-kv-unit">mm</td></tr>
                    <tr><td>最小值</td><td>{{ formatNumber(currentData.min_value, 2) }}</td><td class="pdf-kv-unit">mm</td></tr>
                    <tr><td>峰峰值（P-V值）</td><td>{{ formatNumber(currentData.pv_value, 2) }}</td><td class="pdf-kv-unit">mm</td></tr>
                    <tr><td>RMS</td><td>{{ formatNumber(currentData.rms, 2) }}</td><td class="pdf-kv-unit">mm</td></tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section class="pdf-section">
              <h3 class="pdf-section-title">二、曲线图</h3>
              <div class="chart-card">
                <div v-if="hasChartData(currentData)" ref="pdfChartRef" class="chart-box"></div>
                <div v-else class="chart-empty">无曲线数据</div>
              </div>
            </section>

            <template v-for="(chunk, ci) in pdfMeasureChunks" :key="'measure-' + ci">
              <section class="pdf-section">
                <h3 class="pdf-section-title">三、测量数据{{ ci > 0 ? '（续）' : '' }}</h3>
                <div class="chart-card">
                  <table class="data-table">
                    <thead><tr><th>#</th><th>孔角度 (°)</th><th>孔测量值 (mm)</th></tr></thead>
                    <tbody>
                      <tr v-for="row in chunk.rows" :key="row.index">
                        <td>{{ row.index }}</td>
                        <td>{{ formatNumber(row.angle, 4) }}</td>
                        <td>{{ formatNumber(row.value, 4) }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
            </template>
          </div>
        </div>
      </template>
    </template>
  </BladeExplorer>

  <BatchDownloadDialog
    v-model="showBatchDialog"
    title="批量下载 — 平面度测量数据"
    endpoint="/iot/flatness/batch-download"
    filename-prefix="平面度"
    :device-name="selectedDevice?.name || ''"
    :total="total"
    :current-count="blades.length"
    note="每个叶片单独一个 Excel 文件，加工前/后数据在同一文件的不同工作表中。所有文件打包为 ZIP 下载。"
    hint="默认筛选最近一周的测量数据，可按叶片名称模糊过滤，您可手动调整日期范围"
  />
</template>

<script setup>
import { ref, watch, nextTick, onMounted } from 'vue'
import api from '../api'
import BladeExplorer from '../components/BladeExplorer.vue'
import BatchDownloadDialog from '../components/BatchDownloadDialog.vue'
import { useDeviceBlades } from '../composables/useDeviceBlades'
import { useEChart } from '../composables/useEChart'
import { formatDateTime, formatNumber } from '../utils/format'
import { saveBlobResponse } from '../utils/download'
import { getChartTheme, withAlpha } from '../utils/chartTheme'
import { printElement, exportSectionsPdf, PDF_LAYOUT } from '../utils/reportExport'
import { getErrorMessage } from '../utils/error'
import { toast } from '../utils/toast'

const {
  devices, selectedDevice, loadingDevices, devicesError,
  blades, selectedBlade, viewingBlade, loadingBlades, bladesError,
  currentPage, pageSize, total,
  loadDevices, fetchBlades, selectDevice, onPageChange, onPageSizeChange, backToList,
} = useDeviceBlades({ dataType: 'flatness', bladesEndpoint: '/iot/flatness/blades' })

const showBatchDialog = ref(false)
const stage = ref('before')
const currentData = ref(null)
const loadingDetail = ref(false)
const detailError = ref('')
const exporting = ref(false)
const chartRef = ref(null)
const pdfChartRef = ref(null)
// PDF 测量数据按页切片后的分段，导出前按实际渲染高度计算
const pdfMeasureChunks = ref([])

function hasChartData(item) {
  return item?.hole_angle?.length > 0 && item?.hole_value?.length > 0
}
function hasTableData(item) {
  return hasChartData(item)
}

function buildChartOption(item, light = false) {
  const t = getChartTheme(light)
  const angles = item.hole_angle.map(v => Number(v))
  const values = item.hole_value.map(v => Number(v))
  return {
    backgroundColor: 'transparent',
    animation: !light,
    tooltip: { show: false },
    grid: { left: 50, right: 30, top: 30, bottom: 50 },
    xAxis: {
      type: 'value', name: '孔角度 (°)', nameLocation: 'center', nameGap: 30,
      min: Math.min(...angles), max: Math.max(...angles),
      nameTextStyle: { color: t.axisText },
      axisLabel: { color: t.axisText, formatter: v => v.toFixed(1) },
      axisLine: { lineStyle: { color: t.axisLine } },
      splitLine: { show: false }
    },
    yAxis: {
      type: 'value', name: '孔测量值 (mm)', nameLocation: 'center', nameGap: 45,
      nameTextStyle: { color: t.axisText },
      axisLabel: { color: t.axisText },
      axisLine: { lineStyle: { color: t.axisLine } },
      splitLine: { lineStyle: { color: t.splitLine } }
    },
    series: [{
      data: angles.map((a, i) => [a, values[i]]),
      type: 'line', smooth: true, symbol: 'circle', symbolSize: 5,
      lineStyle: { color: t.primary, width: 2 },
      itemStyle: { color: t.primary },
      areaStyle: {
        color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: withAlpha(t.primary, 0.2) },
            { offset: 1, color: withAlpha(t.primary, 0.02) }
          ]
        }
      }
    }]
  }
}

const { render: renderChart } = useEChart(chartRef, () => {
  if (!currentData.value || !hasChartData(currentData.value)) return null
  return buildChartOption(currentData.value)
})

// 离屏 PDF 曲线图：浅色主题，白底导出
const { render: renderPdfChart } = useEChart(pdfChartRef, () => {
  if (!currentData.value || !hasChartData(currentData.value)) return null
  return buildChartOption(currentData.value, true)
})

function updateCurrentData() {
  if (!selectedBlade.value) {
    currentData.value = null
    return
  }
  currentData.value = selectedBlade.value[stage.value] || null
}

watch(stage, () => {
  updateCurrentData()
  renderChart()
})

watch([currentData, chartRef], () => {
  renderChart()
}, { flush: 'post' })

onMounted(loadDevices)

async function handleSelectDevice(device) {
  currentData.value = null
  detailError.value = ''
  await selectDevice(device)
}

async function selectBlade(blade) {
  selectedBlade.value = blade
  currentData.value = null
  detailError.value = ''
  loadingDetail.value = true
  viewingBlade.value = true
  try {
    const [beforeRes, afterRes] = await Promise.all([
      blade.before_id ? api.get(`/iot/flatness/detail/${blade.before_id}`) : Promise.resolve(null),
      blade.after_id ? api.get(`/iot/flatness/detail/${blade.after_id}`) : Promise.resolve(null),
    ])
    if (blade.before_id && !beforeRes?.data?.success) {
      throw new Error(beforeRes?.data?.message || '加工前测量数据加载失败')
    }
    if (blade.after_id && !afterRes?.data?.success) {
      throw new Error(afterRes?.data?.message || '加工后测量数据加载失败')
    }
    const before = beforeRes?.data?.success ? beforeRes.data.data : null
    const after = afterRes?.data?.success ? afterRes.data.data : null
    selectedBlade.value = { ...blade, before, after }
    stage.value = before ? 'before' : (after ? 'after' : 'before')
    updateCurrentData()
  } catch (e) {
    detailError.value = getErrorMessage(e, '加载详情失败')
    toast.error(detailError.value)
  } finally {
    loadingDetail.value = false
  }
}

function retryDetail() {
  if (selectedBlade.value) selectBlade(selectedBlade.value)
}

function handleBack() {
  currentData.value = null
  detailError.value = ''
  backToList()
}

function handlePrint() {
  try {
    printElement(document.getElementById('report-area-' + stage.value), { title: '平面度测量数据' })
  } catch (e) {
    toast.error('打印失败：' + getErrorMessage(e))
  }
}

// PDF 测量数据分页：按 A4 可用高度把数据行切分为多个同宽分节，续页自动重复标题与表头
async function prepareMeasureChunks() {
  pdfMeasureChunks.value = []
  await nextTick()
  const pageEl = document.querySelector('#flatness-pdf-page')
  const angles = currentData.value?.hole_angle || []
  const values = currentData.value?.hole_value || []
  if (!pageEl || !angles.length) return

  const { contentW, contentH } = PDF_LAYOUT
  // 1) 统计已渲染的页头 / 统计表 / 曲线图分节占用的高度（与 exportSectionsPdf 同一换算口径）
  let usedMm = 0
  for (const sec of Array.from(pageEl.querySelectorAll('.pdf-section'))) {
    if (!sec.offsetWidth) continue
    usedMm += contentW * (sec.offsetHeight / sec.offsetWidth)
    const mbPx = parseFloat(getComputedStyle(sec).marginBottom) || 0
    usedMm += (mbPx / sec.offsetWidth) * contentW
  }

  // 2) 用隐藏探针测量“标题 + 卡片 + 表头”固定高度与单行数据高度
  const probe = document.createElement('section')
  probe.className = 'pdf-section'
  probe.style.cssText = 'position:absolute; left:0; top:0; visibility:hidden; pointer-events:none;'
  probe.style.width = (pageEl.clientWidth || 1150) + 'px'
  probe.innerHTML = '<h3 class="pdf-section-title">三、测量数据（续）</h3>'
    + '<div class="chart-card"><table class="data-table">'
    + '<thead><tr><th>#</th><th>孔角度 (°)</th><th>孔测量值 (mm)</th></tr></thead>'
    + `<tbody><tr><td>1</td><td>${formatNumber(angles[0], 4)}</td><td>${formatNumber(values[0], 4)}</td></tr></tbody>`
    + '</table></div>'
  pageEl.appendChild(probe)
  const probeWidth = probe.offsetWidth || 1
  const rowHeightPx = probe.querySelector('tbody tr')?.offsetHeight || 38
  const overheadPx = Math.max(0, probe.offsetHeight - rowHeightPx)
  pageEl.removeChild(probe)

  const pxPerMm = probeWidth / contentW
  const overheadMm = overheadPx / pxPerMm
  const rowMm = rowHeightPx / pxPerMm
  const capacityRows = (availableMm) => Math.max(0, Math.floor((availableMm - overheadMm - 2) / rowMm))

  // 首页沿用曲线图后的剩余空间；放不下 3 行则不硬塞，直接另起一页
  let firstCap = capacityRows(contentH - usedMm)
  if (firstCap < 3) firstCap = 0
  const pageCap = Math.max(1, capacityRows(contentH))

  const chunks = []
  let cursor = 0
  if (firstCap > 0) {
    const n = Math.min(firstCap, angles.length)
    chunks.push({
      rows: Array.from({ length: n }, (_, j) => ({ index: j + 1, angle: angles[j], value: values[j] })),
    })
    cursor = n
  }
  // 剩余数据按页均分，避免最后一页只剩零星几行，整份 PDF 更均衡
  const rest = angles.length - cursor
  const restPages = rest > 0 ? Math.ceil(rest / pageCap) : 0
  const baseSize = restPages ? Math.floor(rest / restPages) : 0
  const extra = restPages ? rest % restPages : 0
  for (let p = 0; p < restPages; p++) {
    const n = baseSize + (p < extra ? 1 : 0)
    const start = cursor
    chunks.push({
      rows: Array.from({ length: n }, (_, j) => ({
        index: start + j + 1,
        angle: angles[start + j],
        value: values[start + j],
      })),
    })
    cursor += n
  }
  pdfMeasureChunks.value = chunks
  await nextTick()
}

async function handleExportPDF() {
  if (!currentData.value) return
  exporting.value = true
  try {
    if (hasChartData(currentData.value)) {
      await renderPdfChart()
      await nextTick()
      await nextTick()
    }
    await prepareMeasureChunks()
    await exportSectionsPdf({
      pageSelector: '#flatness-pdf-page',
      sectionsSelector: '.pdf-section',
      filename: `平面度_${selectedBlade.value?.blade_id || 'report'}_${stage.value}.pdf`,
      backgroundColor: '#ffffff',
      scale: 2,
    })
  } catch (e) {
    toast.error('PDF 导出失败：' + getErrorMessage(e))
  } finally {
    exporting.value = false
  }
}

async function handleExportExcel() {
  const item = currentData.value
  if (!item) return
  try {
    const res = await api.get('/iot/flatness/download', {
      params: {
        bladeId: selectedBlade.value?.blade_id,
        stage: stage.value,
        deviceName: selectedDevice.value?.name,
      },
      responseType: 'blob',
    })
    const stageLabel = stage.value === 'after' ? '加工后' : '加工前'
    await saveBlobResponse(res, `平面度_${item.blade_id || 'data'}_${stageLabel}.xlsx`)
  } catch (e) {
    toast.error('Excel 导出失败：' + getErrorMessage(e))
  }
}
</script>

<style scoped>
.blade-name { color: var(--text-primary); font-size: 14px; font-weight: 500; }
.blade-time { color: var(--text-secondary); font-size: 12px; width: 170px; flex-shrink: 0; text-align: right; margin-left: auto; margin-right: 40px; }
.blade-badge-wrap { width: 70px; flex-shrink: 0; display: flex; gap: 4px; justify-content: flex-end; }
.badge { font-size: 11px; padding: 1px 6px; border-radius: 4px; font-weight: 600; }
.badge.ok { background: var(--color-success-bg); color: var(--color-success-text); }
.badge.none { background: rgba(100, 116, 139, 0.15); color: var(--text-muted); }
.stage-toggle { display: flex; align-items: center; gap: 8px; }
.stage-toggle .toggle-btn {
  padding: 5px 16px; border: 1.5px solid var(--border-default); background: var(--bg-card);
  border-radius: 6px; font-size: 12px; font-weight: 500; cursor: pointer; color: var(--text-secondary);
  transition: all 0.2s;
}
.stage-toggle .toggle-btn.active { background: var(--color-primary); color: #0f172a; border-color: var(--color-primary); }
.stage-toggle .toggle-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.detail-error { color: var(--color-danger-text); margin-bottom: 12px; }
.detail-actions { display: flex; gap: 10px; justify-content: center; }
</style>
