<template>
  <div class="dashboard">
    <div v-if="loadErrors" class="error-banner">
      <span>{{ loadErrors }}</span>
      <button class="retry-btn" type="button" @click="refreshAll">重试</button>
    </div>

    <div class="top-grid">
      <div class="kpi-col">
        <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">设备总数</div>
          <div class="kpi-value">{{ loading ? '-' : stats.totalDevices }}</div>
          <div class="kpi-sub device-sub">
            <span class="dot online"></span>在线 {{ loading ? '-' : stats.onlineDevices }}
            <span class="dot offline"></span>离线 {{ loading ? '-' : stats.offlineDevices }}
            <span class="rate-sep">·</span>在线率 {{ loading ? '-' : onlineRate }}%
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-dual">
            <div class="kpi-col-main">
              <div class="kpi-label">叶片合格率</div>
              <div class="kpi-value">{{ loading ? '-' : qualification.rate }}<span class="kpi-unit">%</span></div>
            </div>
            <div class="kpi-col-recheck">
              <div class="kpi-label">复检后合格率</div>
              <div class="kpi-value recheck-value">100<span class="kpi-unit">%</span></div>
            </div>
          </div>
          <div class="kpi-sub">合格 {{ loading ? '-' : qualification.pass }} / {{ loading ? '-' : qualification.total }} 片 (≤0.5mm)</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">累计加工叶片</div>
          <div class="kpi-value">{{ loading ? '-' : bladeStats.totalCount }}</div>
          <div class="kpi-sub">今日 {{ loading ? '-' : bladeStats.todayCount }} 片</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">叶片平均加工时间</div>
          <div class="kpi-value">
            {{ loading ? '-' : avgDurationText }}<span class="kpi-unit">小时</span>
          </div>
          <div class="kpi-sub">基于 {{ bladeStats.durationCount }} 条叶片记录</div>
        </div>
        </div>

        <div class="kpi-chart">
          <div class="chart-head">
            <span class="kpi-label">{{ trendTitle }}</span>
            <div class="trend-switch">
              <button :class="{ active: trendMode === 'day' }" @click="trendMode = 'day'">按天</button>
              <button :class="{ active: trendMode === 'week' }" @click="trendMode = 'week'">按周</button>
              <button :class="{ active: trendMode === 'month' }" @click="trendMode = 'month'">按月</button>
            </div>
          </div>
          <div ref="chartEl" class="chart-body"></div>
        </div>
      </div>

      <div class="alarm-panel">
        <div class="panel-head">
          <span class="kpi-label">实时告警</span>
          <span class="panel-range">近 2 天</span>
        </div>
        <div class="alarm-list">
          <div v-if="alarmsError" class="alarm-empty alarm-error">
            <span>{{ alarmsError }}</span>
            <button class="retry-btn" type="button" @click="fetchAlarms">重试</button>
          </div>
          <div v-else-if="!alarms.length" class="alarm-empty">近 2 天内暂无告警</div>
          <div v-for="alarm in alarms" :key="alarm.id" class="alarm-item">
            <span class="alarm-dot" :class="alarm.level"></span>
            <span class="alarm-content" :class="alarm.level" :title="alarm.fullText">{{ alarm.fullText }}</span>
            <span class="alarm-time">{{ alarm.timeText }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="promo-video">
      <div class="video-wrap">
        <video :src="baseUrl + 'haitch_advertise.mp4'" autoplay muted loop playsinline preload="auto"></video>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import api from '../api'
import { BASE_URL } from '../config'
import { formatShortDateTime } from '../utils/format'
import { getErrorMessage } from '../utils/error'
import { useEChart } from '../composables/useEChart'
import { getChartTheme, withAlpha } from '../utils/chartTheme'

const baseUrl = BASE_URL
const stats = ref({ totalDevices: 0, onlineDevices: 0, offlineDevices: 0 })
const bladeStats = ref({ totalCount: 0, todayCount: 0, avgDuration: 0, durationCount: 0 })
const alarms = ref([])
const deviceNameCache = ref({})
const qualificationData = ref({ pass: 0, total: 0 })
const trendBuckets = ref({ day: [], week: [], month: [] })
const trendMode = ref('day')
const chartEl = ref(null)
const loading = ref(true)
const statsError = ref('')
const trendError = ref('')
const alarmsError = ref('')

const loadErrors = computed(() => [statsError.value, trendError.value].filter(Boolean).join('；'))

const onlineRate = computed(() => {
  if (!stats.value.totalDevices) return '0.0'
  return ((stats.value.onlineDevices / stats.value.totalDevices) * 100).toFixed(1)
})

// total_duration 单位为分钟，这里换算成小时展示
const avgDurationText = computed(() => {
  const minutes = bladeStats.value.avgDuration
  if (!minutes) return '0.0'
  return (minutes / 60).toFixed(1)
})

// 合格率：基于平面度统计（后端 SQL 聚合），加工后平面度 after_flatness <= 0.5 视为合格
const qualification = computed(() => {
  const { pass, total } = qualificationData.value
  const rate = total ? ((pass / total) * 100).toFixed(1) : '0.0'
  return { rate, pass, total }
})

const trendTitle = computed(() => ({
  day: '每天加工叶片统计',
  week: '每周加工叶片统计',
  month: '每月加工叶片统计'
}[trendMode.value]))

const trendData = computed(() => trendBuckets.value[trendMode.value] || [])

// 只取分页 total，不再一次性拉取全量设备列表
async function fetchDeviceStats() {
  statsError.value = ''
  try {
    const [allRes, onlineRes] = await Promise.all([
      api.get('/iot/admin/device/list', { params: { pageNo: 1, pageSize: 1 } }),
      api.get('/iot/admin/device/list', { params: { pageNo: 1, pageSize: 1, stateValue: 'online' } }),
    ])
    if (!allRes.data?.success) throw new Error(allRes.data?.message || '设备统计查询失败')
    if (!onlineRes.data?.success) throw new Error(onlineRes.data?.message || '在线设备数查询失败')
    const total = allRes.data.result?.total ?? 0
    const online = onlineRes.data.result?.total ?? 0
    stats.value = {
      totalDevices: total,
      onlineDevices: online,
      offlineDevices: Math.max(0, total - online),
    }
  } catch (e) {
    statsError.value = '设备统计加载失败：' + getErrorMessage(e, '网络错误')
  }
}

async function fetchBladeStats() {
  trendError.value = ''
  try {
    // 计数、均值、合格数、趋势分桶全部由后端 SQL 聚合
    const res = await api.get('/iot/statistics/flatness/summary')
    if (!res.data?.success) throw new Error(res.data?.message || '加工统计查询失败')
    const data = res.data
    bladeStats.value = {
      totalCount: data.total ?? 0,
      todayCount: data.today_count || 0,
      avgDuration: data.avg_duration || 0,
      durationCount: data.duration_count || 0,
    }
    qualificationData.value = {
      pass: data.qualified_count || 0,
      total: data.judged_count || 0
    }
    trendBuckets.value = data.trend || { day: [], week: [], month: [] }
  } catch (e) {
    trendError.value = '加工统计加载失败：' + getErrorMessage(e, '网络错误')
  }
}

async function resolveDeviceNames(ids) {
  const missing = ids.filter(id => id && !deviceNameCache.value[id])
  if (!missing.length) return
  await Promise.all(missing.map(async (id) => {
    try {
      const res = await api.get(`/iot/admin/device/${encodeURIComponent(id)}`)
      if (res.data?.success && res.data.result?.name) {
        deviceNameCache.value[id] = res.data.result.name
      }
    } catch (_) {
      // 单个设备名解析失败时保留原始 ID，不影响告警列表展示
    }
  }))
}

async function fetchAlarms() {
  alarmsError.value = ''
  try {
    const now = Date.now()
    const twoDaysAgo = now - 2 * 24 * 60 * 60 * 1000
    const res = await api.get('/webhook/event/alarms', {
      params: { start_time: twoDaysAgo, end_time: now, limit: 20 }
    })
    if (!res.data?.success) throw new Error(res.data?.message || '告警查询失败')
    const rows = res.data.result || []
    const ids = [...new Set(rows.map(r => String(r.device_id || '')).filter(Boolean))]
    await resolveDeviceNames(ids)
    alarms.value = rows.map(r => {
      const name = deviceNameCache.value[String(r.device_id)] || r.device_id || '未知设备'
      const raw = r.alarm_content
      const isEmpty = !raw || !String(raw).trim()
      const content = isEmpty ? '告警恢复' : raw
      return {
        id: r.id,
        fullText: `${name} ${content}`,
        timeText: formatShortDateTime(r.alarm_time),
        level: isEmpty ? 'level-success' : 'level-active'
      }
    })
  } catch (e) {
    alarms.value = []
    alarmsError.value = '告警加载失败：' + getErrorMessage(e, '网络错误')
  }
}

function buildTrendOption(echarts) {
  const t = getChartTheme()
  const data = trendData.value
  return {
    backgroundColor: 'transparent',
    grid: { left: 38, right: 14, top: 12, bottom: 22 },
    tooltip: {
      trigger: 'axis',
      backgroundColor: t.tooltipBg,
      borderColor: t.tooltipBorder,
      textStyle: { color: t.textPrimary },
      formatter: p => `${p[0].axisValue}：${p[0].value} 片`
    },
    xAxis: {
      type: 'category',
      data: data.map(d => d.label),
      axisLabel: { color: t.axisText, fontSize: 10, interval: 1 },
      axisLine: { lineStyle: { color: t.axisLine } },
      axisTick: { show: false }
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: t.axisText, fontSize: 10 },
      splitLine: { lineStyle: { color: t.splitLine } }
    },
    series: [{
      type: 'bar',
      data: data.map(d => d.count),
      barMaxWidth: 16,
      itemStyle: {
        borderRadius: [4, 4, 0, 0],
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: t.primary },
          { offset: 1, color: withAlpha(t.primary, 0.18) }
        ])
      }
    }]
  }
}

const { render: renderTrendChart } = useEChart(chartEl, echarts => buildTrendOption(echarts))

watch(trendMode, () => renderTrendChart())
watch(trendData, () => renderTrendChart())

async function loadAll() {
  loading.value = true
  await Promise.allSettled([fetchDeviceStats(), fetchBladeStats(), fetchAlarms()])
  loading.value = false
  await renderTrendChart()
}

async function refreshAll() {
  await loadAll()
}

onMounted(loadAll)
</script>

<style scoped>
.kpi-col {
  flex: 2 1 480px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 18px;
  align-content: start;
  flex-shrink: 0;
}
.kpi-chart {
  flex: 1;
  min-height: 200px;
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 14px;
  padding: 14px 16px 8px;
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
}
.chart-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}
.trend-switch {
  display: inline-flex;
  background: var(--bg-hover);
  border: 1px solid var(--border-default);
  border-radius: 10px;
  padding: 2px;
  gap: 2px;
}
.trend-switch button {
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 12px;
  padding: 3px 10px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}
.trend-switch button:hover { color: var(--text-primary); }
.trend-switch button.active {
  background: var(--color-primary);
  color: #0f172a;
  font-weight: 600;
}
.chart-body {
  flex: 1;
  min-height: 0;
  width: 100%;
}

.alarm-panel {
  flex: 1 1 340px;
  min-width: 320px;
  min-height: 240px;
  max-height: 460px;
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 14px;
  padding: 20px 22px;
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.top-grid {
  display: flex;
  gap: 18px;
  align-items: stretch;
  flex-wrap: wrap;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}
.panel-range {
  font-size: 12px;
  color: var(--text-muted);
  background: var(--bg-hover);
  border: 1px solid var(--border-default);
  padding: 2px 10px;
  border-radius: 10px;
}

.alarm-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-right: 4px;
}

.alarm-item {
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.alarm-dot {
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  margin-top: 5px;
  background: var(--text-muted);
}
.alarm-dot.level-active { background: var(--color-info); }
.alarm-dot.level-success { background: var(--color-success); }
.alarm-content.level-success { color: var(--color-success); }

.alarm-content {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.alarm-time {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--text-muted);
}
.alarm-empty {
  font-size: 13px;
  color: var(--text-muted);
  padding: 8px 0;
}
.alarm-error {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  color: var(--color-danger-text);
}

.kpi-card {
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  border-radius: 14px;
  padding: 4px 22px;
  box-shadow: var(--shadow-card);
  transition: all 0.25s;
}
.kpi-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-hover);
  border-color: rgba(96,199,243,0.2);
}

.kpi-label {
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 2px;
}

.kpi-value {
  font-size: 32px;
  font-weight: 500;
  color: var(--text-primary);
  line-height: 1;
}
.kpi-unit {
  font-size: 14px;
  font-weight: 500;
  margin-left: 4px;
  color: var(--text-muted);
}

.kpi-dual {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}
.kpi-col-main {
  flex: 1;
  min-width: 0;
}
.kpi-col-recheck {
  flex-shrink: 0;
  padding-left: 12px;
  border-left: 1px solid var(--border-default);
  text-align: right;
}
.recheck-value {
  color: var(--color-success-text);
}

.device-sub {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.device-sub .dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  margin-right: 2px;
}
.device-sub .dot.online { background: var(--color-success); }
.device-sub .dot.offline { background: var(--color-danger); }
.device-sub .rate-sep { color: var(--text-muted); }

.kpi-sub {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-muted);
}

.promo-video { margin-top: 32px; }
.video-wrap {
  width: 100%;
  height: clamp(360px, 60vh, 680px);
  border-radius: 14px;
  overflow: hidden;
  background: var(--bg-card);
  border: 1px solid var(--border-default);
  box-shadow: var(--shadow-card);
}
.video-wrap video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
</style>
