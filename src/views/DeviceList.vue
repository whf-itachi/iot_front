<template>
  <div class="device-list-page">
    <div class="page-header">
      <h2>设备列表</h2>
      <div class="header-stats">
        <span>共 <strong>{{ total }}</strong> 台设备</span>
      </div>
    </div>

    <!-- 过滤栏 -->
    <div class="filter-bar">
      <div class="filter-group">
        <label>状态筛选：</label>
        <button
          v-for="opt in stateOptions"
          :key="opt.value"
          :class="['filter-btn', { active: currentFilter === opt.value }]"
          @click="setFilter(opt.value)"
        >
          {{ opt.label }}
        </button>
      </div>
      <div class="filter-group">
        <input
          v-model="keyword"
          type="text"
          placeholder="搜索设备名称..."
          @input="debounceSearch"
        />
      </div>
    </div>

    <div v-if="error" class="error-banner">
      <span>{{ error }}</span>
      <button class="retry-link" type="button" @click="fetchDevices">重试</button>
    </div>

    <div v-if="loading" class="loading-state">加载中...</div>
    <div v-else class="table-wrap">
      <table v-if="devices.length" class="data-table">
        <thead>
          <tr>
            <th>设备名称</th>
            <th>所属产品</th>
            <th>状态</th>
            <th>描述</th>
            <th>注册时间</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="d in devices" :key="d.id">
            <td class="device-name">
              <span class="device-link" @click="goDetail(d)" :title="`查看 ${d.name} 的加工详情`">{{ d.name }}</span>
            </td>
            <td>{{ d.productName }}</td>
            <td>
              <span :class="['status-tag', statusClass(d.stateValue)]">
                {{ d.state }}
              </span>
            </td>
            <td>{{ d.describe || '-' }}</td>
            <td>{{ formatDateTime(d.registryTime) }}</td>
          </tr>
        </tbody>
      </table>
      <div v-else class="empty-state">暂无设备数据</div>
    </div>

    <Pagination
      v-if="!loading"
      :total="total"
      :model-value="page"
      :page-size="pageSize"
      @update:model-value="goPage"
      @update:page-size="onPageSizeChange"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../api'
import Pagination from '../components/Pagination.vue'
import { DEFAULT_PAGE_SIZE } from '../config'
import { formatDateTime } from '../utils/format'
import { getErrorMessage } from '../utils/error'

const route = useRoute()
const router = useRouter()

const devices = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(DEFAULT_PAGE_SIZE)
const keyword = ref('')
const currentFilter = ref('')
const loading = ref(false)
const error = ref('')

const SEARCH_DEBOUNCE_MS = 300

const stateOptions = [
  { label: '全部', value: '' },
  { label: '在线', value: 'online' },
  { label: '离线', value: 'offline' },
]

let searchTimer = null

function statusClass(state) { return state === 'online' ? 'online' : state === 'disabled' ? 'disabled' : 'offline' }

async function fetchDevices() {
  error.value = ''
  loading.value = true
  try {
    const apiParams = { pageNo: page.value, pageSize: pageSize.value }
    // 设备可见范围由后端按 Token 身份过滤并分页
    if (currentFilter.value === 'online') apiParams.stateValue = 'online'
    else if (currentFilter.value === 'offline') apiParams.stateValue = 'offline'
    if (keyword.value.trim()) apiParams.name = keyword.value.trim()
    const res = await api.get('/iot/admin/device/list', { params: apiParams })
    if (!res.data?.success) throw new Error(res.data?.message || '加载设备失败')
    const records = res.data.result?.records || []
    total.value = res.data.result?.total || 0
    devices.value = records.map(d => ({ ...d, state: d.stateText, describe: d.description, registryTime: d.registryTime || d.createTimeJetlinks }))
  } catch (e) {
    devices.value = []
    total.value = 0
    error.value = '加载失败：' + getErrorMessage(e, '网络错误')
  } finally {
    loading.value = false
  }
}

function setFilter(val) {
  currentFilter.value = val
  page.value = 1
  fetchDevices()
}

function debounceSearch() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    page.value = 1
    fetchDevices()
  }, SEARCH_DEBOUNCE_MS)
}

function goPage(p) {
  page.value = p
  fetchDevices()
}

function onPageSizeChange(size) {
  pageSize.value = size
  page.value = 1
  fetchDevices()
}

function goDetail(d) {
  router.push({ path: `/devices/${d.id}`, query: d.name ? { name: d.name } : {} })
}

onMounted(() => {
  const status = route.query.status
  if (status && stateOptions.some(o => o.value === status)) currentFilter.value = status
  fetchDevices()
})
</script>

<style scoped>
.filter-btn {
  padding: 5px 14px; border: 1px solid var(--border-default); border-radius: 6px;
  background: var(--bg-card); color: var(--text-muted); cursor: pointer; font-size: 13px;
  transition: all 0.2s;
}
.filter-btn.active { background: var(--color-info-bg); border-color: var(--color-primary); color: var(--color-primary); }
.filter-btn:hover { border-color: var(--border-focus); color: var(--color-primary); }

.device-name { font-weight: 500; }
.device-link {
  color: var(--text-primary); text-decoration: underline; cursor: pointer;
  padding: 2px 4px; border-radius: 4px; transition: background 0.15s;
}
.device-link:hover { background: var(--color-success-bg); }
.status-tag { padding: 2px 10px; border-radius: 10px; font-size: 12px; }
.status-tag.online { background: var(--color-success-bg); color: var(--color-success-text); }
.status-tag.offline { background: var(--color-danger-bg); color: var(--color-danger-text); }
.status-tag.disabled { background: rgba(100,116,139,0.15); color: var(--text-muted); }
</style>
