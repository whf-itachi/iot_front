<template>
  <div class="alarms-page">
    <div class="page-header">
      <div class="title-block">
        <h2>告警信息</h2>
      </div>
    </div>

    <!-- 查询条件 -->
    <div class="filter-bar alarms-filter">
      <div class="filter-group">
        <label>开始</label>
        <input v-model="startDate" type="date" title="留空表示不限开始（含全部历史）" />
      </div>
      <div class="filter-group">
        <label>结束</label>
        <input v-model="endDate" type="date" title="留空表示不限结束；传入时含当天" />
      </div>
      <div class="filter-group">
        <label>设备名称</label>
        <input v-model="deviceName" type="text" placeholder="模糊查询" />
      </div>
      <div class="filter-group">
        <label>内容查询</label>
        <input v-model="alarmKeyword" type="text" class="keyword-input" placeholder="如：铣磨 / 支腿未下落" />
      </div>
      <div class="filter-group">
        <label>叶片名称</label>
        <input v-model="bladeName" type="text" placeholder="完整叶片编号" title="按叶片编号精确查询，需输入完整编号（如 108c161）" />
      </div>
      <div class="filter-actions">
        <button class="search-btn" @click="onSearch" :disabled="loading">查询</button>
        <button class="reset-btn" @click="onReset" :disabled="loading">重置</button>
      </div>
    </div>

    <div v-if="error" class="error-banner">
      <span>{{ error }}</span>
      <button class="retry-link" type="button" @click="onSearch">重试</button>
    </div>

    <!-- 当前告警时间范围提示 -->
    <div class="range-banner time-range-banner">
      当前查询范围：<b>{{ timeRangeLabel }}</b> ｜ 共 <b>{{ total }}</b> 条告警
      <span v-if="!startDate && !endDate">（日期留空表示查全部历史）</span>
    </div>

    <!-- 叶片加工时间范围（按叶片查询时回显） -->
    <div v-if="bladeRange" class="range-banner">
      叶片「<b>{{ bladeRange.blade_name }}</b>」加工时间范围：
      <b>{{ formatDateTime(bladeRange.start_time) }}</b> ~
      <b>{{ formatDateTime(bladeRange.end_time) }}</b>
      （已按此时段筛选告警信息）
    </div>

    <!-- 告警列表 -->
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>设备名</th>
            <th>告警内容</th>
            <th>告警时间</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(a, i) in alarms" :key="i">
            <td>{{ a.device_name }}</td>
            <td class="alarm-content-cell" :title="a.alarm_content">{{ a.alarm_content }}</td>
            <td>{{ formatDateTime(a.alarm_time) }}</td>
          </tr>
          <tr v-if="!loading && alarms.length === 0">
            <td colspan="3" class="empty">暂无告警数据</td>
          </tr>
        </tbody>
      </table>
      <div v-if="loading" class="loading-state">加载中...</div>
    </div>

    <Pagination
      v-if="!loading && total > 0"
      :total="total"
      :model-value="pageNo"
      :page-size="pageSize"
      @update:model-value="goPage"
      @update:page-size="onPageSizeChange"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import api from '../api'
import Pagination from '../components/Pagination.vue'
import { DEFAULT_PAGE_SIZE } from '../config'
import { formatDateTime, monthStartStr, todayStr } from '../utils/format'
import { getErrorMessage } from '../utils/error'

const startDate = ref('')
const endDate = ref('')
const deviceName = ref('')
const alarmKeyword = ref('')
const bladeName = ref('')
const loading = ref(false)
const error = ref('')
const alarms = ref([])
const bladeRange = ref(null)

const pageNo = ref(1)
const pageSize = ref(DEFAULT_PAGE_SIZE)
const total = ref(0)

const timeRangeLabel = computed(() => {
  if (startDate.value && endDate.value) return `${startDate.value} ~ ${endDate.value}`
  if (startDate.value) return `${startDate.value} 起至最新`
  if (endDate.value) return `最早至 ${endDate.value}`
  return '全部历史'
})

async function fetchAlarms(page) {
  loading.value = true
  error.value = ''
  pageNo.value = page
  try {
    const params = {
      start_date: startDate.value || '',
      end_date: endDate.value || '',
      device_name: deviceName.value || '',
      alarm_keyword: alarmKeyword.value || '',
      blade_name: bladeName.value || '',
      page: page,
      page_size: pageSize.value,
    }
    const res = await api.get('/iot/alarms', { params })
    if (res.data?.success) {
      alarms.value = res.data.alarms || []
      bladeRange.value = res.data.blade_range || null
      // 后端在叶片不存在等情况会通过 error 字段提示
      error.value = res.data.error || ''
      total.value = res.data.total || 0
    } else {
      alarms.value = []
      bladeRange.value = null
      total.value = 0
      error.value = res.data?.error || res.data?.message || '查询失败'
    }
  } catch (e) {
    alarms.value = []
    bladeRange.value = null
    total.value = 0
    error.value = getErrorMessage(e, '查询失败，请稍后重试')
  } finally {
    loading.value = false
  }
}

function onSearch() {
  bladeRange.value = null
  fetchAlarms(1)
}

function onReset() {
  setThisMonth()
  deviceName.value = ''
  alarmKeyword.value = ''
  bladeName.value = ''
  bladeRange.value = null
  pageSize.value = DEFAULT_PAGE_SIZE
  fetchAlarms(1)
}

function onPageSizeChange(size) {
  pageSize.value = size
  fetchAlarms(1)
}

function goPage(p) {
  fetchAlarms(p)
}

function setThisMonth() {
  startDate.value = monthStartStr()
  endDate.value = todayStr()
}

onMounted(() => {
  setThisMonth()
  fetchAlarms(1)
})
</script>

<style scoped>
.alarms-filter { flex-wrap: wrap; gap: 8px 10px; }
.alarms-filter .filter-group { gap: 4px; }
.alarms-filter .filter-group label { font-size: 12px; }
.alarms-filter .filter-group input[type="text"] { width: 150px; }
.alarms-filter .filter-group input[type="date"] { width: 125px; }
.alarms-filter .filter-group input.keyword-input { width: 170px; }
.alarms-filter .filter-actions { display: flex; align-items: center; gap: 8px; margin-left: auto; }

.range-banner { background: var(--color-info-bg); border: 1px solid var(--border-default); color: var(--text-primary); padding: 12px 16px; border-radius: 4px; margin-bottom: 16px; font-size: 13px; }
.range-banner b { color: var(--color-primary); }
.time-range-banner { border-left: 3px solid var(--color-primary); }
.alarm-content-cell { max-width: 420px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
