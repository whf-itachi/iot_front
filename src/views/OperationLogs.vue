<template>
  <div class="admin-page">
    <div class="page-header">
      <h2>操作日志</h2>
    </div>

    <!-- 查询条件 -->
    <div class="admin-card">
      <div class="filter-row">
        <div class="filter-item">
          <label>操作账号</label>
          <input v-model="filterAccount" class="form-input" placeholder="输入账号名搜索" @keyup.enter="search" />
        </div>
        <div class="filter-item">
          <label>操作类型</label>
          <input v-model="filterType" class="form-input" placeholder="输入操作类型搜索" @keyup.enter="search" />
        </div>
        <div class="filter-item">
          <label>开始时间</label>
          <input v-model="filterStartTime" type="date" class="form-input" />
        </div>
        <div class="filter-item">
          <label>结束时间</label>
          <input v-model="filterEndTime" type="date" class="form-input" />
        </div>
        <div class="filter-item filter-btns">
          <button @click="search" class="btn-primary">🔍 查询</button>
          <button @click="resetFilters" class="btn-secondary">重置</button>
        </div>
      </div>
    </div>

    <!-- 日志列表 -->
    <div class="admin-card logs-card">
      <div v-if="loading" class="loading-state">加载中...</div>
      <div v-if="error" class="error-msg">
        <span>{{ error }}</span>
        <button class="retry-link" type="button" @click="fetchLogs">重试</button>
      </div>

      <table v-if="!loading && logs.length" class="admin-table">
        <thead>
          <tr>
            <th style="width:155px">操作时间</th>
            <th style="width:95px">操作账号</th>
            <th style="width:150px">操作类型</th>
            <th>操作详情</th>
            <th style="width:120px">IP 地址</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="log in logs" :key="log.id">
            <td>{{ formatDateTime(log.operateTime) }}</td>
            <td>{{ log.account }}</td>
            <td>
              <span :class="typeClass(log.operationType)">{{ log.operationType }}</span>
            </td>
            <td>{{ log.detail }}</td>
            <td>{{ log.ipAddress || '-' }}</td>
          </tr>
        </tbody>
      </table>

      <div v-if="!loading && !error && !logs.length" class="empty-state">暂无操作日志</div>

      <Pagination
        v-if="!loading && total > 0"
        :total="total"
        :model-value="pageNo"
        :page-size="pageSize"
        @update:model-value="goPage"
        @update:page-size="onPageSizeChange"
      />
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import api from '../api'
import Pagination from '../components/Pagination.vue'
import { daysAgoStr, formatDateTime, todayStr } from '../utils/format'
import { getErrorMessage } from '../utils/error'

const logs = ref([])
const loading = ref(false)
const error = ref('')
const pageNo = ref(1)
const pageSize = ref(10)
const total = ref(0)

const filterAccount = ref('')
const filterType = ref('')
const filterStartTime = ref('')
const filterEndTime = ref('')

function typeClass(type) {
  if (!type) return ''
  if (type.includes('删除')) return 'tag-fail'
  if (type.includes('新增') || type.includes('绑定')) return 'tag-ok'
  if (type.includes('密码') || type.includes('重置')) return 'tag-locked'
  return ''
}

async function fetchLogs() {
  loading.value = true
  error.value = ''
  try {
    // 默认时间范围：最近一周（开始/结束为空时由前端补全，避免拉取全量历史）
    const startTime = filterStartTime.value || daysAgoStr(7)
    const endTime = filterEndTime.value || todayStr()
    const params = { pageNo: pageNo.value, pageSize: pageSize.value, startTime, endTime }
    if (filterAccount.value.trim()) params.account = filterAccount.value.trim()
    if (filterType.value.trim()) params.operationType = filterType.value.trim()

    const res = await api.get('/sys/operationLog/list', { params })
    if (res.data.success) {
      logs.value = res.data.result?.records || []
      total.value = res.data.result?.total || 0
    } else {
      logs.value = []
      total.value = 0
      error.value = res.data.message || '查询失败'
    }
  } catch (e) {
    logs.value = []
    total.value = 0
    error.value = '加载失败：' + getErrorMessage(e, '网络错误')
  } finally {
    loading.value = false
  }
}

function onPageSizeChange(size) {
  pageSize.value = size
  pageNo.value = 1
  fetchLogs()
}

function search() {
  pageNo.value = 1
  fetchLogs()
}

function resetFilters() {
  filterAccount.value = ''
  filterType.value = ''
  filterStartTime.value = daysAgoStr(7)
  filterEndTime.value = todayStr()
  pageNo.value = 1
  fetchLogs()
}

function goPage(p) {
  pageNo.value = p
  fetchLogs()
}

onMounted(() => {
  filterStartTime.value = daysAgoStr(7)
  filterEndTime.value = todayStr()
  fetchLogs()
})
</script>

<style scoped>
.filter-row { gap: 16px; align-items: flex-end; }
.filter-item { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
.filter-item .form-input { min-width: 160px; }
.filter-item input[type="date"]::-webkit-calendar-picker-indicator {
  filter: invert(1);
  cursor: pointer;
}
.filter-btns { flex-direction: row; gap: 8px; align-items: center; padding-top: 20px; }
.logs-card :deep(.pagination) { margin-top: 16px; padding: 10px 0; border-top: 1px solid var(--border-light); background: transparent; }
</style>
