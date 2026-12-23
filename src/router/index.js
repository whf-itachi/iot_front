import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/Login.vue'),
    meta: { noAuth: true }
  },
  {
    path: '/',
    component: () => import('../views/Layout.vue'),
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('../views/Dashboard.vue'),
        meta: { title: '首页' }
      },
      {
        path: 'statistics',
        name: 'Statistics',
        component: () => import('../views/Statistics.vue'),
        meta: { title: '统计信息' }
      },
      {
        path: 'reports',
        name: 'Reports',
        component: () => import('../views/Reports.vue'),
        meta: { title: '报表中心' }
      },
      {
        path: 'process-logs',
        name: 'ProcessLogs',
        component: () => import('../views/BladeProcessLog.vue'),
        meta: { title: '叶片加工日志' }
      },
      {
        path: 'flatness',
        name: 'Flatness',
        component: () => import('../views/FlatnessData.vue'),
        meta: { title: '平面度测量数据' }
      },
      {
        path: 'devices',
        name: 'DeviceList',
        component: () => import('../views/DeviceList.vue'),
        meta: { title: '设备列表' }
      },
      {
        path: 'devices/:id',
        name: 'DeviceDetail',
        component: () => import('../views/DeviceDetail.vue'),
        meta: { title: '设备加工详情' }
      },
      {
        path: 'alarms',
        name: 'Alarms',
        component: () => import('../views/Alarms.vue'),
        meta: { title: '告警信息' }
      },
      {
        path: 'admin/users',
        name: 'UserManagement',
        component: () => import('../views/UserManagement.vue'),
        meta: { title: '用户管理', requireAdmin: true }
      },
      {
        path: 'admin/tenants',
        name: 'TenantManagement',
        component: () => import('../views/TenantManagement.vue'),
        meta: { title: '租户管理', requireAdmin: true }
      },
      {
        path: 'admin/logs',
        name: 'OperationLogs',
        component: () => import('../views/OperationLogs.vue'),
        meta: { title: '操作日志', requireAdmin: true }
      }
    ]
  }
]

const router = createRouter({
  // 与 Vite base 保持一致：开发 /，生产 /iot/
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  // 等待角色初始化（当前为解析本地会话，避免管理员本地缓存缺失时被误判为无权限）
  await auth.ready
  if (!to.meta.noAuth && !auth.token) {
    return '/login'
  }
  if (to.meta.requireAdmin && !auth.isAdmin) {
    return '/dashboard'
  }
  return true
})

export default router
