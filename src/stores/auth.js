import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api from '../api'

export const useAuthStore = defineStore('auth', () => {
  const user = ref(JSON.parse(localStorage.getItem('user') || 'null'))
  const token = ref(localStorage.getItem('token') || '')
  const role = ref(localStorage.getItem('role') || 'employee')
  const myDeviceIds = ref([])

  const isLoggedIn = computed(() => !!token.value)
  const isSuperAdmin = computed(() => role.value === 'superadmin')
  const isOperateAdmin = computed(() => role.value === 'operateadmin')
  const isAdmin = computed(() => ['admin', 'operateadmin', 'superadmin'].includes(role.value))
  const canManageTenants = computed(() => role.value === 'superadmin')
  const canManageUsers = computed(() => ['admin', 'operateadmin', 'superadmin'].includes(role.value))
  const canAddUser = computed(() => ['admin', 'operateadmin', 'superadmin'].includes(role.value))
  // 可调整账号角色（superadmin 授予全部角色，operateadmin 授予 admin/employee）
  const canManageRoles = computed(() => ['operateadmin', 'superadmin'].includes(role.value))
  const canManageAdmins = computed(() => ['operateadmin', 'superadmin'].includes(role.value))

  // 标记是否已加载完角色
  const roleLoaded = ref(false)

  // 页面刷新时自动加载角色
  async function loadRole() {
    if (!token.value || !user.value?.id) { roleLoaded.value = true; return }
    try {
      const extRes = await api.get(`/iot/admin/device/user/extension/${user.value.id}`)
      if (extRes.data.success) {
        role.value = extRes.data.result?.roleType || 'employee'
        localStorage.setItem('role', role.value)
      }
    } catch (e) { /* 保持现有角色 */ }
    roleLoaded.value = true
  }
  if (token.value) loadRole()

  async function loadMyDeviceIds() {
    if (!token.value || !user.value?.username) return
    try {
      const res = await api.get('/iot/admin/device/myDeviceIds', { params: { username: user.value.username } })
      if (res.data.success) myDeviceIds.value = res.data.result || []
    } catch (e) { myDeviceIds.value = [] }
  }

  async function login(username, password) {
    const res = await api.post('/sys/login', { username, password })
    if (res.data.success) {
      token.value = res.data.result.token
      user.value = res.data.result.userInfo || { username }
      localStorage.setItem('token', token.value)
      localStorage.setItem('refreshToken', res.data.result.refreshToken)
      localStorage.setItem('user', JSON.stringify(user.value))
      // 登录接口已返回 role，优先使用
      if (res.data.result.userInfo?.role) {
        role.value = res.data.result.userInfo.role
        localStorage.setItem('role', role.value)
      } else {
        try {
          const extRes = await api.get(`/iot/admin/device/user/extension/${user.value.id}`)
          if (extRes.data.success) {
            role.value = extRes.data.result?.roleType || 'employee'
            localStorage.setItem('role', role.value)
          }
        } catch (e) { role.value = 'employee' }
      }
      roleLoaded.value = true
      return true
    }
    throw new Error(res.data.message || '登录失败')
  }

  function logout() {
    token.value = ''
    user.value = null
    role.value = 'employee'
    localStorage.removeItem('token')
    localStorage.removeItem('refreshToken')
    localStorage.removeItem('user')
    localStorage.removeItem('role')
  }

  // 用后端返回的最新会话信息覆盖本地状态（修改账号名后保持会话一致）
  function updateSession({ token: newToken, refreshToken: newRefresh, userInfo } = {}) {
    if (newToken) {
      token.value = newToken
      localStorage.setItem('token', newToken)
    }
    if (newRefresh) {
      localStorage.setItem('refreshToken', newRefresh)
    }
    if (userInfo) {
      user.value = { ...(user.value || {}), ...userInfo }
      localStorage.setItem('user', JSON.stringify(user.value))
    }
  }

  return { user, token, role, roleLoaded, myDeviceIds, isLoggedIn, isSuperAdmin, isOperateAdmin, isAdmin, canManageTenants, canManageUsers, canAddUser, canManageRoles, canManageAdmins, loadRole, loadMyDeviceIds, login, logout, updateSession }
})
