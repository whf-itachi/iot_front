<template>
  <div class="statistics-page">
    <div class="page-header">
      <h2>统计信息</h2>
      <span class="header-summary" v-if="totalCount">共 {{ totalCount }} 片叶片</span>
    </div>

    <!-- 导航栏 + 设备过滤（同一行） -->
    <div class="nav-bar">
      <div class="filter-item">
        <label class="filter-label">产品</label>
        <select
          v-model="filters.product"
          class="filter-select product-select"
          :disabled="loading"
          @change="onProductChange"
        >
          <option v-for="p in productOptions" :key="p" :value="p">{{ p }}</option>
        </select>
      </div>

      <div class="filter-item">
        <label class="filter-label">设备</label>
        <select
          v-model="filters.deviceName"
          class="filter-select"
          :disabled="loading"
          @change="applyFilter"
        >
          <option value="">全部设备</option>
          <option v-for="name in deviceOptions" :key="name" :value="name">{{ name }}</option>
        </select>
      </div>

      <div class="filter-item">
        <label class="filter-label">叶片名称</label>
        <div class="filter-blade">
          <input
            type="text"
            v-model="filters.bladeName"
            class="filter-input"
            placeholder="模糊查询，留空查全部"
            :disabled="loading"
            @keyup.enter="applyFilter"
          />
          <button class="search-btn" @click="applyFilter" :disabled="loading">查询</button>
        </div>
      </div>

      <div class="nav-pager" v-if="totalCount">
        <div class="nav-left">
          <button class="nav-btn" @click="slideLeft" :disabled="!canGoLeft">
            ◀ 之前
          </button>
        </div>
        <span class="nav-info">
          第 {{ windowStart + 1 }}–{{ windowEnd }} / 共 {{ totalCount }} 片
        </span>
        <div class="nav-right">
          <button class="nav-btn" @click="slideRight" :disabled="!canGoRight">
            之后 ▶
          </button>
        </div>
        <div class="page-size-ctl">
          <label class="filter-label">每页</label>
          <select
            v-model.number="pageSize"
            class="page-size-select"
            :disabled="loading"
            @change="onPageSizeSelect"
          >
            <option :value="10">10 片</option>
            <option :value="20">20 片</option>
            <option :value="50">50 片</option>
          </select>
        </div>
      </div>
    </div>

    <div v-if="error" class="error-banner">
      <span>{{ error }}</span>
      <button class="retry-link" type="button" @click="fetchStats">重试</button>
    </div>

    <!-- 加工前后平面度对比图 -->
    <div class="chart-card" v-if="windowData.length">
      <h3>加工前后平面度对比</h3>
      <div ref="compareChartRef" class="chart-box"></div>
    </div>

    <!-- 铣磨深度 & 总时长 -->
    <div class="chart-card" v-if="windowData.length">
      <h3>铣磨深度 & 总时长</h3>
      <div ref="depthTimeRef" class="chart-box"></div>
    </div>

    <div v-if="loading" class="empty-state">加载中...</div>
    <div v-else-if="!error && !totalCount" class="empty-state">暂无统计数据</div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch, nextTick } from 'vue'
import api from '../api'
import { useEChart } from '../composables/useEChart'
import { getChartTheme, withAlpha } from '../utils/chartTheme'
import { getErrorMessage } from '../utils/error'
import { toast } from '../utils/toast'

const stats = ref([])
const loading = ref(true)
const error = ref('')
const pageSize = ref(20)
const offsetFromNewest = ref(0)
const totalCount = ref(0)

// 过滤条件与设备名下拉选项
const productOptions = ['IMM', 'DMM', 'HRS', 'IMF', 'PGC']
const filters = ref({ product: 'IMM', deviceName: '', bladeName: '' })
const deviceOptions = ref([])

const compareChartRef = ref(null)
const depthTimeRef = ref(null)

// 后端按时间倒序分页返回当前窗口，本地按时间正序展示：左边更早，右边更晚
const sorted = computed(() =>
  [...stats.value].sort((a, b) => {
    const ta = a.process_start_time || a.event_time || 0
    const tb = b.process_start_time || b.event_time || 0
    return ta - tb
  })
)
const step = computed(() => Math.floor(pageSize.value / 2))
const maxOffset = computed(() => Math.max(0, totalCount.value - pageSize.value))
const windowEnd = computed(() => Math.max(0, totalCount.value - offsetFromNewest.value))
const windowStart = computed(() => Math.max(0, windowEnd.value - stats.value.length))
const windowData = computed(() => sorted.value)
const canGoLeft = computed(() => offsetFromNewest.value < maxOffset.value)
const canGoRight = computed(() => offsetFromNewest.value > 0)

function slideLeft() {
  const next = Math.min(maxOffset.value, offsetFromNewest.value + step.value)
  if (next === offsetFromNewest.value) return
  offsetFromNewest.value = next
  fetchStats()
}
function slideRight() {
  const next = Math.max(0, offsetFromNewest.value - step.value)
  if (next === offsetFromNewest.value) return
  offsetFromNewest.value = next
  fetchStats()
}
function onPageSizeSelect() {
  // 保持窗口右边界不变，并确保 offset 不超出新的最大偏移
  const curEnd = windowEnd.value
  offsetFromNewest.value = Math.max(0, totalCount.value - curEnd)
  offsetFromNewest.value = Math.min(offsetFromNewest.value, Math.max(0, totalCount.value - pageSize.value))
  fetchStats()
}

onMounted(async () => {
  await fetchDeviceNames()
  await fetchStats()
})

// 拉取当前用户可访问的去重设备名称，填充下拉框（按产品筛选）
async function fetchDeviceNames() {
  try {
    const params = {}
    if (filters.value.product) params.product = filters.value.product
    const res = await api.get('/iot/statistics/device-names', { params })
    if (!res.data?.success) throw new Error(res.data?.message || '设备筛选列表加载失败')
    deviceOptions.value = res.data.device_names || []
  } catch (e) {
    deviceOptions.value = []
    toast.warning('设备筛选列表加载失败：' + getErrorMessage(e, '网络错误'))
  }
}

// 切换产品：重置设备为「全部设备」，重新拉取设备列表并刷新统计
function onProductChange() {
  filters.value.deviceName = ''
  offsetFromNewest.value = 0
  fetchDeviceNames()
  fetchStats()
}

// 按当前过滤条件拉取统计结果（服务端分页，只取当前窗口）
async function fetchStats() {
  loading.value = true
  error.value = ''
  try {
    const params = { offset: offsetFromNewest.value, limit: pageSize.value }
    if (filters.value.product) params.product = filters.value.product
    if (filters.value.deviceName) params.device_name = filters.value.deviceName
    const bladeName = filters.value.bladeName?.trim()
    if (bladeName) params.blade_name = bladeName
    const res = await api.get('/iot/statistics/flatness', { params })
    if (!res.data?.success) throw new Error(res.data?.message || '统计数据查询失败')
    stats.value = res.data.results || []
    totalCount.value = res.data.total || 0
  } catch (e) {
    stats.value = []
    totalCount.value = 0
    error.value = '统计数据加载失败：' + getErrorMessage(e, '网络错误')
  } finally {
    loading.value = false
  }
}

// 应用过滤条件（设备下拉变更时触发）
function applyFilter() {
  offsetFromNewest.value = 0
  fetchStats()
}

function buildCompareOption(echarts) {
  const data = windowData.value
  if (!data.length) return null
  const t = getChartTheme()
  const labels = data.map(s => s.blade_id || '-')
  const befores = data.map(s => s.before_flatness)
  const afters = data.map(s => s.after_flatness)
  return {
    backgroundColor: 'transparent',
    graphic: [
      {
        type: 'group', right: 120, top: 6,
        children: [
          { type: 'line', shape: { x1: 0, y1: 7, x2: 22, y2: 7 }, style: { stroke: t.warning, lineWidth: 1.5, lineDash: [4, 3] } },
          { type: 'text', left: 28, top: 0, style: { text: '合格线 0.5 mm', fill: t.warning, fontSize: 11 } },
        ],
      },
    ],
    tooltip: {
      trigger: 'axis',
      backgroundColor: t.tooltipBg,
      borderColor: t.tooltipBorder,
      textStyle: { color: t.textPrimary },
      formatter(p) {
        return p.map(i => `${i.seriesName}：${i.value?.toFixed(4) ?? '-'} mm`).join('<br/>')
      }
    },
    legend: {
      data: ['加工前', '加工后'],
      textStyle: { color: t.textSecondary },
      top: 0,
    },
    grid: { left: 60, right: 20, top: 40, bottom: 80 },
    xAxis: {
      type: 'category', data: labels,
      axisLabel: { color: t.axisText, rotate: 45, fontSize: 10 },
      axisLine: { lineStyle: { color: t.axisLine } },
    },
    yAxis: {
      type: 'value', name: '平面度 (mm)',
      nameTextStyle: { color: t.axisText },
      axisLabel: { color: t.axisText },
      splitLine: { lineStyle: { color: t.splitLine } },
    },
    series: [
      {
        name: '加工前', type: 'line', data: befores,
        smooth: true, symbol: 'circle', symbolSize: 4,
        lineStyle: { color: t.primary, width: 2 },
        itemStyle: { color: t.primary },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: withAlpha(t.primary, 0.15) },
            { offset: 1, color: withAlpha(t.primary, 0.01) },
          ]),
        },
        markLine: {
          silent: true,
          symbol: 'none',
          lineStyle: { color: withAlpha(t.warning, 0.45), type: 'dashed', width: 1.5 },
          label: { show: false },
          data: [{ yAxis: 0.5 }],
        },
      },
      {
        name: '加工后', type: 'line', data: afters,
        smooth: true, symbol: 'diamond', symbolSize: 4,
        lineStyle: { color: t.successBright, width: 2 },
        itemStyle: { color: t.successBright },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: withAlpha(t.successBright, 0.15) },
            { offset: 1, color: withAlpha(t.successBright, 0.01) },
          ]),
        },
      },
    ],
  }
}

function buildDepthTimeOption(echarts) {
  const data = windowData.value
  if (!data.length) return null
  const t = getChartTheme()
  const labels = data.map(s => s.blade_id || '-')
  const depths = data.map(s => s.mill_depth)
  const durations = data.map(s => s.total_duration != null ? s.total_duration.toFixed(1) : null)
  return {
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'axis',
      backgroundColor: t.tooltipBg,
      borderColor: t.tooltipBorder,
      textStyle: { color: t.textPrimary },
    },
    legend: {
      data: ['铣磨深度', '总时长'],
      textStyle: { color: t.textSecondary },
      top: 0,
    },
    grid: { left: 60, right: 60, top: 40, bottom: 80 },
    xAxis: {
      type: 'category', data: labels,
      axisLabel: { color: t.axisText, rotate: 45, fontSize: 10 },
      axisLine: { lineStyle: { color: t.axisLine } },
    },
    yAxis: [
      {
        type: 'value', name: '铣磨深度 (mm)',
        nameTextStyle: { color: t.primary },
        axisLabel: { color: t.primary },
        splitLine: { lineStyle: { color: t.splitLine } },
      },
      {
        type: 'value', name: '总时长 (Min)',
        nameTextStyle: { color: t.warning },
        axisLabel: { color: t.warning },
        splitLine: { show: false },
      },
    ],
    series: [
      {
        name: '铣磨深度', type: 'bar', data: depths, yAxisIndex: 0,
        itemStyle: {
          borderRadius: [4, 4, 0, 0],
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: t.barStops[0] },
            { offset: 0.4, color: t.barStops[1] },
            { offset: 0.7, color: t.barStops[2] },
            { offset: 1, color: t.barStops[3] },
          ]),
        },
        barMaxWidth: Math.max(10, 36 - data.length * 1.5),
      },
      {
        name: '总时长', type: 'line', data: durations, yAxisIndex: 1,
        smooth: true, symbol: 'circle', symbolSize: 6,
        lineStyle: { color: t.warning, width: 2 },
        itemStyle: { color: t.warning },
      },
    ],
  }
}

const { render: renderCompare } = useEChart(compareChartRef, echarts => buildCompareOption(echarts))
const { render: renderDepthTime } = useEChart(depthTimeRef, echarts => buildDepthTimeOption(echarts))

async function renderCharts() {
  await nextTick()
  await Promise.all([renderCompare(), renderDepthTime()])
}

watch(windowData, renderCharts)
</script>

<style scoped>
.page-header { justify-content: flex-start; align-items: baseline; gap: 16px; margin-bottom: 16px; }
.product-select { min-width: 84px; width: 84px; }
.filter-blade { display: flex; gap: 6px; align-items: center; }
.filter-blade .filter-input { width: 200px; }

.nav-bar {
  display: flex; align-items: center; justify-content: flex-start; flex-wrap: nowrap; gap: 10px;
  margin-bottom: 20px; padding: 8px 14px;
  background: var(--bg-card); border: 1px solid var(--border-default);
  border-radius: 10px; box-shadow: var(--shadow-card);
  overflow-x: auto;
}
.nav-pager {
  display: flex; align-items: center; gap: 10px; flex-wrap: nowrap; flex-shrink: 0;
  margin-left: auto;
}
.nav-btn {
  padding: 6px 12px; background: var(--bg-hover); border: 1px solid var(--border-default);
  color: var(--text-secondary); border-radius: 6px; font-size: 13px; cursor: pointer;
  transition: all 0.2s; white-space: nowrap;
}
.nav-btn:hover:not(:disabled) { border-color: var(--border-focus); color: var(--color-primary); }
.nav-btn:disabled { opacity: 0.35; cursor: not-allowed; }
.nav-info { color: var(--text-secondary); font-size: 12px; white-space: nowrap; }
.page-size-ctl {
  display: flex; align-items: center; gap: 6px; margin-left: 6px;
  padding-left: 10px; border-left: 1px solid var(--border-default); flex-shrink: 0;
}
.page-size-select {
  height: 34px; min-width: 84px; padding: 0 10px;
  background: var(--bg-hover); border: 1px solid var(--border-default);
  border-radius: 6px; color: var(--text-primary); font-size: 13px; outline: none;
  transition: border-color 0.2s;
}
.page-size-select:focus { border-color: var(--border-focus); }
.page-size-select:disabled { opacity: 0.6; cursor: not-allowed; }

.chart-card { margin-bottom: 20px; }
.chart-box { height: 420px; }
</style>
