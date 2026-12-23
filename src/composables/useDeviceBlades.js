import { ref } from 'vue'
import api from '../api'
import { DEFAULT_PAGE_SIZE } from '../config'
import { getErrorMessage } from '../utils/error'

// 叶片加工日志 / 平面度测量数据共用的设备-叶片列表逻辑
export function useDeviceBlades({ dataType, bladesEndpoint }) {
  const devices = ref([])
  const selectedDevice = ref(null)
  const loadingDevices = ref(false)
  const devicesError = ref('')

  const blades = ref([])
  const selectedBlade = ref(null)
  const viewingBlade = ref(false)
  const loadingBlades = ref(false)
  const bladesError = ref('')

  const currentPage = ref(1)
  const pageSize = ref(DEFAULT_PAGE_SIZE)
  const total = ref(0)

  async function fetchBlades() {
    if (!selectedDevice.value) return
    loadingBlades.value = true
    bladesError.value = ''
    try {
      const res = await api.get(bladesEndpoint, {
        params: {
          deviceName: selectedDevice.value.name,
          page: currentPage.value,
          pageSize: pageSize.value,
        },
      })
      if (!res.data?.success) throw new Error(res.data?.message || '加载叶片列表失败')
      blades.value = res.data.results || []
      total.value = res.data.total || 0
    } catch (e) {
      blades.value = []
      total.value = 0
      bladesError.value = getErrorMessage(e, '加载叶片列表失败')
    } finally {
      loadingBlades.value = false
    }
  }

  async function selectDevice(device) {
    selectedDevice.value = device
    selectedBlade.value = null
    viewingBlade.value = false
    currentPage.value = 1
    await fetchBlades()
  }

  async function loadDevices() {
    loadingDevices.value = true
    devicesError.value = ''
    try {
      const res = await api.get('/iot/admin/device/withBladeData', { params: { dataType } })
      if (!res.data?.success) throw new Error(res.data?.message || '加载设备失败')
      devices.value = res.data.result || []
      if (devices.value.length) {
        await selectDevice(devices.value[0])
      } else {
        selectedDevice.value = null
        blades.value = []
        total.value = 0
        currentPage.value = 1
      }
    } catch (e) {
      devicesError.value = getErrorMessage(e, '加载设备失败')
      devices.value = []
      selectedDevice.value = null
      blades.value = []
      total.value = 0
    } finally {
      loadingDevices.value = false
    }
  }

  function onPageChange(page) {
    currentPage.value = page
    fetchBlades()
  }

  function onPageSizeChange(size) {
    pageSize.value = size
    currentPage.value = 1
    fetchBlades()
  }

  function backToList() {
    viewingBlade.value = false
    selectedBlade.value = null
  }

  return {
    devices,
    selectedDevice,
    loadingDevices,
    devicesError,
    blades,
    selectedBlade,
    viewingBlade,
    loadingBlades,
    bladesError,
    currentPage,
    pageSize,
    total,
    loadDevices,
    fetchBlades,
    selectDevice,
    onPageChange,
    onPageSizeChange,
    backToList,
  }
}
