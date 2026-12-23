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
    empty-list-text="该设备暂无加工日志"
    @select-device="handleSelectDevice"
    @batch-download="showBatchDialog = true"
    @retry-devices="loadDevices"
    @retry-blades="fetchBlades"
    @update:current-page="onPageChange"
    @update:page-size="onPageSizeChange"
  >
    <template #blade="{ blade: b }">
      <li class="blade-item" @click="selectBlade(b)">
        <div class="blade-info">
          <span class="blade-name">{{ b.blade_id }}</span>
        </div>
        <span class="blade-time">{{ formatDateTime(b.process_start_time) }}</span>
        <span class="blade-tag-wrap">
          <span class="blade-tag" :class="b.mill_result === 'Success' ? 'ok' : 'fail'">
            {{ b.mill_result || '-' }}
          </span>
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
      <div v-else-if="!currentLog" class="empty-state">
        <p>暂无加工详情</p>
        <button class="back-btn" type="button" @click="handleBack">← 返回叶片列表</button>
      </div>
      <template v-else>
        <div class="detail-header">
          <button class="back-btn" type="button" @click="handleBack">← 返回叶片列表</button>
          <h2>叶片：{{ currentLog.blade_id || '-' }}</h2>
          <div class="detail-badge" :class="currentLog.mill_result === 'Success' ? 'ok' : 'fail'">
            {{ currentLog.mill_result || '-' }}
          </div>
          <div class="tool-group">
            <button class="tool-btn" type="button" @click="handlePrint">🖨 打印</button>
            <button class="tool-btn" type="button" @click="handleExportPDF" :disabled="exporting">📄 PDF</button>
            <button class="tool-btn" type="button" @click="handleExportExcel">📊 Excel</button>
          </div>
        </div>

        <div class="report-wrapper print-report" id="report-print-area">
          <div class="report-page">
            <div class="rp-title">螺栓孔加工结果</div>
            <div class="rp-subtitle">
              <span>叶片 ID：{{ currentLog.blade_id || '-' }}</span>
              <span>设备：{{ selectedBlade?.device_name || '-' }}</span>
              <span>上报时间：{{ formatDateTime(currentLog._timestamp) }}</span>
            </div>

            <table class="rp-table">
              <tbody>
                <tr><td colspan="3" class="rp-section">基本信息</td></tr>
                <tr><td class="rp-label">操作员</td><td class="rp-value">{{ currentLog.operator || '-' }}</td><td class="rp-unit"></td></tr>
                <tr><td class="rp-label">工厂</td><td class="rp-value">{{ currentLog.factory || '-' }}</td><td class="rp-unit"></td></tr>
                <tr><td class="rp-label">设备</td><td class="rp-value">{{ currentLog.device_type_code || currentLog._deviceName || '-' }}</td><td class="rp-unit"></td></tr>
                <tr><td class="rp-label">加工开始时间</td><td class="rp-value">{{ formatDateTime(currentLog.process_start_time) }}</td><td class="rp-unit"></td></tr>
                <tr><td class="rp-label">加工结束时间</td><td class="rp-value">{{ formatDateTime(currentLog.process_end_time) }}</td><td class="rp-unit"></td></tr>
                <tr><td class="rp-label">总时长</td><td class="rp-value">{{ formatNumber(currentLog.total_duration, 1) }}</td><td class="rp-unit">Min</td></tr>

                <tr><td colspan="3" class="rp-section">扫描结果</td></tr>
                <tr><td class="rp-label">扫描结果</td><td class="rp-value" :class="currentLog.scan_result === 'Success' ? 'c-ok' : 'c-fail'">{{ currentLog.scan_result || '-' }}</td><td class="rp-unit"></td></tr>
                <tr><td class="rp-label">螺栓孔最高点</td><td class="rp-value">{{ formatNumber(currentLog.bolt_sleeve_max, 3) }}</td><td class="rp-unit">mm</td></tr>
                <tr><td class="rp-label">螺栓孔最低点</td><td class="rp-value">{{ formatNumber(currentLog.bolt_sleeve_min, 3) }}</td><td class="rp-unit">mm</td></tr>
                <tr><td class="rp-label">Pitch 角度</td><td class="rp-value">{{ formatNumber(currentLog.pitch_angle, 3) }}</td><td class="rp-unit">°</td></tr>
                <tr><td class="rp-label">Yaw 角度</td><td class="rp-value">{{ formatNumber(currentLog.yaw_angle, 3) }}</td><td class="rp-unit">°</td></tr>
                <tr><td class="rp-label">BCD 预估直径</td><td class="rp-value">{{ formatNumber(currentLog.bcd_estimate, 3) }}</td><td class="rp-unit">mm</td></tr>
                <tr><td class="rp-label">加工前平面度</td><td class="rp-value">{{ formatNumber(currentLog.before_flatness, 3) }}</td><td class="rp-unit">mm</td></tr>

                <tr><td colspan="3" class="rp-section">铣磨结果</td></tr>
                <tr><td class="rp-label">铣磨深度</td><td class="rp-value">{{ formatNumber(currentLog.mill_depth, 1) }}</td><td class="rp-unit">mm</td></tr>
                <tr><td class="rp-label">铣磨圈数</td><td class="rp-value">{{ currentLog.mill_cycles != null ? currentLog.mill_cycles : '-' }}</td><td class="rp-unit"></td></tr>
                <tr><td class="rp-label">最终结果</td><td class="rp-value" :class="currentLog.mill_result === 'Success' ? 'c-ok' : 'c-fail'">{{ currentLog.mill_result || '-' }}</td><td class="rp-unit"></td></tr>
                <tr><td class="rp-label">加工后平面度</td><td class="rp-value">{{ formatNumber(currentLog.after_flatness, 3) }}</td><td class="rp-unit">mm</td></tr>

                <tr><td colspan="3" class="rp-section">Process Time</td></tr>
                <tr><td class="rp-label">调平和支撑耗时</td><td class="rp-value">{{ formatNumber(currentLog.adjust_leg_time, 0) }}</td><td class="rp-unit">s</td></tr>
                <tr><td class="rp-label">激光调整耗时</td><td class="rp-value">{{ formatNumber(currentLog.laser_adjust_time, 0) }}</td><td class="rp-unit">s</td></tr>
                <tr><td class="rp-label">粗扫耗时</td><td class="rp-value">{{ formatNumber(currentLog.rough_scan_time, 0) }}</td><td class="rp-unit">s</td></tr>
                <tr><td class="rp-label">精扫耗时</td><td class="rp-value">{{ formatNumber(currentLog.fine_scan_time, 0) }}</td><td class="rp-unit">s</td></tr>
                <tr><td class="rp-label">铣磨耗时</td><td class="rp-value">{{ formatNumber(currentLog.mill_time, 1) }}</td><td class="rp-unit">Min</td></tr>
                <tr><td class="rp-label">扫描报告耗时</td><td class="rp-value">{{ formatNumber(currentLog.scan_report_time, 0) }}</td><td class="rp-unit">s</td></tr>

                <tr><td colspan="3" class="rp-section">铣磨功率</td></tr>
                <tr><td class="rp-label">上部单元平均功率</td><td class="rp-value">{{ formatNumber(currentLog.upper_avg_power, 2) }}</td><td class="rp-unit">%</td></tr>
                <tr><td class="rp-label">上部单元最大功率</td><td class="rp-value">{{ formatNumber(currentLog.upper_max_power, 2) }}</td><td class="rp-unit">%</td></tr>
                <tr><td class="rp-label">下部单元平均功率</td><td class="rp-value">{{ formatNumber(currentLog.lower_avg_power, 2) }}</td><td class="rp-unit">%</td></tr>
                <tr><td class="rp-label">下部单元最大功率</td><td class="rp-value">{{ formatNumber(currentLog.lower_max_power, 2) }}</td><td class="rp-unit">%</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- 离屏 PDF 导出区：白色浅色主题，样式与报表中心 PDF 保持一致 -->
        <div class="report-wrapper pdf-light pdf-offscreen" aria-hidden="true">
          <div class="report-page" id="process-log-pdf-page">
            <section class="pdf-section">
              <div class="pdf-doc-title">叶片加工日志</div>
              <div class="pdf-doc-sub">叶片 ID：{{ currentLog.blade_id || '-' }} ｜ 设备：{{ selectedBlade?.device_name || '-' }} ｜ 上报时间：{{ formatDateTime(currentLog._timestamp) }}</div>
            </section>

            <section class="pdf-section">
              <h3 class="pdf-section-title">一、基本信息</h3>
              <div class="chart-card">
                <table class="data-table pdf-kv-table">
                  <tbody>
                    <tr><td>操作员</td><td>{{ currentLog.operator || '-' }}</td><td class="pdf-kv-unit"></td></tr>
                    <tr><td>工厂</td><td>{{ currentLog.factory || '-' }}</td><td class="pdf-kv-unit"></td></tr>
                    <tr><td>设备</td><td>{{ currentLog.device_type_code || currentLog._deviceName || '-' }}</td><td class="pdf-kv-unit"></td></tr>
                    <tr><td>加工开始时间</td><td>{{ formatDateTime(currentLog.process_start_time) }}</td><td class="pdf-kv-unit"></td></tr>
                    <tr><td>加工结束时间</td><td>{{ formatDateTime(currentLog.process_end_time) }}</td><td class="pdf-kv-unit"></td></tr>
                    <tr><td>总时长</td><td>{{ formatNumber(currentLog.total_duration, 1) }}</td><td class="pdf-kv-unit">Min</td></tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section class="pdf-section">
              <h3 class="pdf-section-title">二、扫描结果</h3>
              <div class="chart-card">
                <table class="data-table pdf-kv-table">
                  <tbody>
                    <tr><td>扫描结果</td><td :class="currentLog.scan_result === 'Success' ? 'c-ok' : 'c-fail'">{{ currentLog.scan_result || '-' }}</td><td class="pdf-kv-unit"></td></tr>
                    <tr><td>螺栓孔最高点</td><td>{{ formatNumber(currentLog.bolt_sleeve_max, 3) }}</td><td class="pdf-kv-unit">mm</td></tr>
                    <tr><td>螺栓孔最低点</td><td>{{ formatNumber(currentLog.bolt_sleeve_min, 3) }}</td><td class="pdf-kv-unit">mm</td></tr>
                    <tr><td>Pitch 角度</td><td>{{ formatNumber(currentLog.pitch_angle, 3) }}</td><td class="pdf-kv-unit">°</td></tr>
                    <tr><td>Yaw 角度</td><td>{{ formatNumber(currentLog.yaw_angle, 3) }}</td><td class="pdf-kv-unit">°</td></tr>
                    <tr><td>BCD 预估直径</td><td>{{ formatNumber(currentLog.bcd_estimate, 3) }}</td><td class="pdf-kv-unit">mm</td></tr>
                    <tr><td>加工前平面度</td><td>{{ formatNumber(currentLog.before_flatness, 3) }}</td><td class="pdf-kv-unit">mm</td></tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section class="pdf-section">
              <h3 class="pdf-section-title">三、铣磨结果</h3>
              <div class="chart-card">
                <table class="data-table pdf-kv-table">
                  <tbody>
                    <tr><td>铣磨深度</td><td>{{ formatNumber(currentLog.mill_depth, 1) }}</td><td class="pdf-kv-unit">mm</td></tr>
                    <tr><td>铣磨圈数</td><td>{{ currentLog.mill_cycles != null ? currentLog.mill_cycles : '-' }}</td><td class="pdf-kv-unit"></td></tr>
                    <tr><td>最终结果</td><td :class="currentLog.mill_result === 'Success' ? 'c-ok' : 'c-fail'">{{ currentLog.mill_result || '-' }}</td><td class="pdf-kv-unit"></td></tr>
                    <tr><td>加工后平面度</td><td>{{ formatNumber(currentLog.after_flatness, 3) }}</td><td class="pdf-kv-unit">mm</td></tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section class="pdf-section">
              <h3 class="pdf-section-title">四、Process Time</h3>
              <div class="chart-card">
                <table class="data-table pdf-kv-table">
                  <tbody>
                    <tr><td>调平和支撑耗时</td><td>{{ formatNumber(currentLog.adjust_leg_time, 0) }}</td><td class="pdf-kv-unit">s</td></tr>
                    <tr><td>激光调整耗时</td><td>{{ formatNumber(currentLog.laser_adjust_time, 0) }}</td><td class="pdf-kv-unit">s</td></tr>
                    <tr><td>粗扫耗时</td><td>{{ formatNumber(currentLog.rough_scan_time, 0) }}</td><td class="pdf-kv-unit">s</td></tr>
                    <tr><td>精扫耗时</td><td>{{ formatNumber(currentLog.fine_scan_time, 0) }}</td><td class="pdf-kv-unit">s</td></tr>
                    <tr><td>铣磨耗时</td><td>{{ formatNumber(currentLog.mill_time, 1) }}</td><td class="pdf-kv-unit">Min</td></tr>
                    <tr><td>扫描报告耗时</td><td>{{ formatNumber(currentLog.scan_report_time, 0) }}</td><td class="pdf-kv-unit">s</td></tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section class="pdf-section">
              <h3 class="pdf-section-title">五、铣磨功率</h3>
              <div class="chart-card">
                <table class="data-table pdf-kv-table">
                  <tbody>
                    <tr><td>上部单元平均功率</td><td>{{ formatNumber(currentLog.upper_avg_power, 2) }}</td><td class="pdf-kv-unit">%</td></tr>
                    <tr><td>上部单元最大功率</td><td>{{ formatNumber(currentLog.upper_max_power, 2) }}</td><td class="pdf-kv-unit">%</td></tr>
                    <tr><td>下部单元平均功率</td><td>{{ formatNumber(currentLog.lower_avg_power, 2) }}</td><td class="pdf-kv-unit">%</td></tr>
                    <tr><td>下部单元最大功率</td><td>{{ formatNumber(currentLog.lower_max_power, 2) }}</td><td class="pdf-kv-unit">%</td></tr>
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      </template>
    </template>
  </BladeExplorer>

  <BatchDownloadDialog
    v-model="showBatchDialog"
    title="批量下载 — 叶片加工日志"
    endpoint="/iot/process-log/batch-download"
    filename-prefix="加工日志"
    :device-name="selectedDevice?.name || ''"
    :total="total"
    :current-count="blades.length"
    note=""
    hint="默认筛选最近一周的加工叶片，可按叶片名称模糊过滤，每个叶片单独一个 Excel 文件，打包为 ZIP 下载"
  />
</template>

<script setup>
import { ref, onMounted } from 'vue'
import api from '../api'
import BladeExplorer from '../components/BladeExplorer.vue'
import BatchDownloadDialog from '../components/BatchDownloadDialog.vue'
import { useDeviceBlades } from '../composables/useDeviceBlades'
import { formatDateTime, formatNumber } from '../utils/format'
import { saveBlobResponse } from '../utils/download'
import { printElement, exportSectionsPdf } from '../utils/reportExport'
import { getErrorMessage } from '../utils/error'
import { toast } from '../utils/toast'

const {
  devices, selectedDevice, loadingDevices, devicesError,
  blades, selectedBlade, viewingBlade, loadingBlades, bladesError,
  currentPage, pageSize, total,
  loadDevices, fetchBlades, selectDevice, onPageChange, onPageSizeChange, backToList,
} = useDeviceBlades({ dataType: 'processLog', bladesEndpoint: '/iot/process-log/blades' })

const currentLog = ref(null)
const loadingDetail = ref(false)
const detailError = ref('')
const showBatchDialog = ref(false)
const exporting = ref(false)

onMounted(loadDevices)

async function handleSelectDevice(device) {
  currentLog.value = null
  detailError.value = ''
  await selectDevice(device)
}

async function selectBlade(blade) {
  selectedBlade.value = blade
  currentLog.value = null
  detailError.value = ''
  loadingDetail.value = true
  viewingBlade.value = true
  try {
    const res = await api.get(`/iot/process-log/detail/${blade.id}`)
    if (!res.data?.success) throw new Error(res.data?.message || '加载详情失败')
    currentLog.value = res.data.data || null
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
  currentLog.value = null
  detailError.value = ''
  backToList()
}

function handlePrint() {
  try {
    printElement(document.getElementById('report-print-area'), { title: '叶片加工日志' })
  } catch (e) {
    toast.error('打印失败：' + getErrorMessage(e))
  }
}

async function handleExportPDF() {
  exporting.value = true
  try {
    await exportSectionsPdf({
      pageSelector: '#process-log-pdf-page',
      sectionsSelector: '.pdf-section',
      filename: `加工日志_${selectedBlade.value?.blade_id || 'report'}.pdf`,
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
  const log = currentLog.value
  if (!log) return
  try {
    const res = await api.get('/iot/process-log/download', {
      params: { bladeId: log.blade_id, deviceName: selectedDevice.value?.name },
      responseType: 'blob',
    })
    await saveBlobResponse(res, `加工日志_${log.blade_id || 'report'}.xlsx`)
  } catch (e) {
    toast.error('Excel 导出失败：' + getErrorMessage(e))
  }
}
</script>

<style scoped>
.blade-info { display: flex; align-items: center; }
.blade-name { color: var(--text-primary); font-size: 14px; font-weight: 500; }
.blade-time { color: var(--text-secondary); font-size: 12px; width: 170px; flex-shrink: 0; text-align: right; margin-left: auto; margin-right: 40px; }
.blade-tag-wrap { width: 90px; flex-shrink: 0; display: flex; justify-content: flex-end; }
.blade-tag { font-size: 11px; padding: 2px 10px; border-radius: 10px; font-weight: 600; }
.blade-tag.ok { background: var(--color-success-bg); color: var(--color-success-text); }
.blade-tag.fail { background: var(--color-danger-bg); color: var(--color-danger-text); }
.detail-error { color: var(--color-danger-text); margin-bottom: 12px; }
.detail-actions { display: flex; gap: 10px; justify-content: center; }
</style>
