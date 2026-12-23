import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import api, { registerAuthHandlers } from '../api'

// JWT payload 中的角色（仅作为本地缓存缺失时的兜底，不作为权限校验依据）
function roleFromToken(jwt) {
  try {
    const payload = jwt?.split('.')?.[1]
    if (!payload) return ''
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
    const decoded = JSON.parse(atob(normalized))
    return decoded?.role || ''
  } catch (_) {
    return ''
  }
}

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null')
  } catch (_) {
    return null
  }
}

export const useAuthStore = defineStore('auth', () => {
  const initialUser = readStoredUser()
  const initialToken = localStorage.getItem('token') || ''
  const user = ref(initialUser)
  const token = ref(initialToken)
  // 角色优先取登录/刷新接口返回的 userInfo.role，其次 JWT/本地缓存兜底
  const role = ref(
    initialUser?.role ||
    roleFromToken(initialToken) ||
    localStorage.getItem('role') ||
    'employee'
  )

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

  function setRole(nextRole, { persist = true } = {}) {
    role.value = nextRole || 'employee'
    if (persist) localStorage.setItem('role', role.value)
  }

  function setUser(nextUser) {
    user.value = nextUser
    if (nextUser) localStorage.setItem('user', JSON.stringify(nextUser))
    else localStorage.removeItem('user')
  }

  function applySession({ token: newToken, refreshToken: newRefresh, userInfo } = {}) {
    if (newToken) {
      token.value = newToken
      localStorage.setItem('token', newToken)
    }
    if (newRefresh) localStorage.setItem('refreshToken', newRefresh)
    if (userInfo) {
      const mergedUser = { ...(user.value || {}), ...userInfo }
      setUser(mergedUser)
      if (mergedUser.role) setRole(mergedUser.role)
    }
  }

  async function loadRole() {
    // 登录 / 刷新接口均已返回角色，启动时无需再绕管理端扩展接口
    if (!role.value) setRole(user.value?.role || roleFromToken(token.value) || 'employee')
    localStorage.setItem('role', role.value)
    return role.value
  }

  // 供路由守卫 / 页面等待角色初始化完成
  const ready = loadRole()

  // 401 刷新成功 / 登出时同步 Pinia 状态
  registerAuthHandlers({
    onSessionRefreshed: payload => applySession(payload),
    onSessionCleared: () => {
      token.value = ''
      user.value = null
      role.value = 'employee'
    },
  })

  async function login(username, password) {
    const res = await api.post('/sys/login', { username, password })
    if (res.data.success) {
      const result = res.data.result || {}
      const userInfo = result.userInfo || { username }
      token.value = result.token
      user.value = userInfo
      localStorage.setItem('token', token.value)
      localStorage.setItem('refreshToken', result.refreshToken || '')
      setUser(userInfo)
      setRole(userInfo.role || result.role || 'employee')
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
  function updateSession(payload = {}) {
    applySession(payload)
  }

  return {
    user, token, role, ready,
    isLoggedIn, isSuperAdmin, isOperateAdmin, isAdmin,
    canManageTenants, canManageUsers, canAddUser, canManageRoles, canManageAdmins,
    loadRole, login, logout, updateSession,
  }
})
