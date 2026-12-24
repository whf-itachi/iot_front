<template>
  <div class="admin-page">
    <div class="page-header">
      <h2>用户管理</h2>
      <div class="header-btns">
        <div class="view-tabs">
          <button :class="['view-tab', { active: viewMode === 'list' }]" @click="viewMode = 'list'">用户列表</button>
          <button :class="['view-tab', { active: viewMode === 'tree' }]" @click="viewMode = 'tree'">从属关系</button>
        </div>
        <button v-if="auth.canAddUser" @click="openAdd" class="btn-success">+ 新增用户</button>
      </div>
    </div>

    <!-- 从属关系树视图 -->
    <div class="admin-card tree-card" v-if="viewMode === 'tree' && !loading && orgTreeFlat.length">
      <div class="tree-title">账号从属关系</div>
      <div class="org-tree">
        <div
          v-for="node in orgTreeFlat"
          :key="node.id"
          class="tree-row"
          :style="{ paddingLeft: (node.level * 28 + 12) + 'px' }"
        >
          <span v-if="node.level > 0" class="tree-branch">├─</span>
          <span class="tree-name">{{ node.realname || node.username }}</span>
          <span class="tree-account">({{ node.username }})</span>
          <span class="tree-role" :class="'tree-role-' + node.roleType">{{ roleLabel(node.roleType) }}</span>
          <span v-if="node.id === auth.user?.id" class="tree-me">我</span>
        </div>
      </div>
    </div>
    <div class="admin-card" v-else-if="viewMode === 'tree'">
      <div v-if="loading" class="loading-state">加载中...</div>
      <div v-else-if="error" class="error-msg">{{ error }}</div>
      <div v-else class="empty-state">暂无用户数据</div>
    </div>

    <div class="admin-card" v-else>
      <div v-if="loading" class="loading-state">加载中...</div>
      <div v-if="error" class="error-msg">{{ error }}</div>
      <table v-if="!loading && users.length" class="admin-table">
        <thead><tr><th>账号名</th><th>姓名</th><th>角色</th><th>所属租户</th><th>所属上级</th><th>设备数</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="u in users" :key="u.id">
            <td>{{ u.username }}</td><td>{{ u.realname || '-' }}</td>
            <td><span :class="roleClass(u.roleType)">{{ roleLabel(u.roleType) }}</span></td>
            <td>{{ tenantNames[u.relTenantIds] || '-' }}</td>
            <td>{{ parentName(u) }}</td>
            <td>{{ deviceCounts[u.id] || 0 }}</td>
            <td class="action-cell">
              <template v-if="canManageRow(u)">
                <button @click="manageDevices(u)" class="btn-sm">📡 设备({{ deviceCounts[u.id] || 0 }})</button>
                <button @click="editUser(u)" class="btn-sm">✏️</button>
                <button v-if="auth.isSuperAdmin" @click="openResetPwd(u)" class="btn-sm btn-warn">🔒</button>
                <button @click="confirmDelete(u)" class="btn-sm btn-danger">🗑</button>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="!loading && !users.length" class="empty-state">暂无用户数据</div>
    </div>

    <!-- 新增/编辑弹窗 -->
    <div v-if="showAdd || showEdit" class="modal-overlay" @click.self="closeModal">
      <div class="modal-card">
        <h3>{{ showEdit ? '编辑用户' : '新增用户' }}</h3>
        <form @submit.prevent="handleSave" class="admin-form">
          <div class="form-item"><label>账号名</label><input v-model="form.username" class="form-input" required :disabled="!!showEdit" /></div>
          <div class="form-item"><label>密码</label><input v-model="form.password" type="password" class="form-input" :required="!showEdit" :placeholder="showEdit ? '留空则不修改密码' : ''" /></div>
          <div class="form-item"><label>姓名</label><input v-model="form.realname" class="form-input" /></div>

          <!-- 创建时指定角色；编辑时 superadmin/operateadmin/admin 可按权限调整 -->
          <div class="form-item">
            <label>角色</label>
            <select v-if="formRoleOptions.length" v-model="form.roleType" @change="onRoleChange" class="form-input">
              <option v-for="r in formRoleOptions" :key="r.value" :value="r.value">{{ r.label }}</option>
            </select>
            <span v-else style="padding:9px 0;color:var(--text-secondary);font-size:14px;">{{ roleLabel(form.roleType) }}</span>
          </div>
          <p v-if="showEdit && editEmployeeBlockedReason" class="form-hint form-hint-warn">{{ editEmployeeBlockedReason }}</p>

          <!-- 所属租户：超管可选全部；实施管理员只能使用自己所属租户 -->
          <div class="form-item" v-if="!showEdit && auth.canManageAdmins && form.roleType !== 'employee'">
            <label>所属租户</label>
            <select v-if="auth.isSuperAdmin" v-model="form.tenantId" class="form-input">
              <option value="">-- 不分配 --</option>
              <option v-for="t in tenants" :key="t.id" :value="t.id">{{ t.name }}</option>
            </select>
            <span v-else style="padding:9px 0;color:var(--text-secondary);font-size:14px;">
              {{ ownTenantName }}
            </span>
          </div>

          <!-- 上级账号：保留上下级链，按角色限制可选范围（superadmin 无上级） -->
          <div class="form-item" v-if="form.roleType && form.roleType !== 'superadmin'">
            <label>所属上级</label>
            <select v-if="parentOptions.length" v-model="form.parentId" class="form-input" :required="form.roleType === 'employee'">
              <option value="" :disabled="form.roleType === 'employee'">请选择上级</option>
              <option v-for="p in parentOptions" :key="p.id" :value="p.id">{{ p.realname || p.username }} ({{ p.username }})</option>
            </select>
            <span v-else style="padding:9px 0;color:var(--text-secondary);font-size:14px;">
              {{ auth.user?.realname || auth.user?.username }}（自己）
            </span>
          </div>
          <p v-if="!showEdit && form.roleType === 'employee'" class="form-hint">每个管理员名下最多 5 个员工账号</p>

          <div class="modal-actions">
            <button type="button" @click="closeModal" class="btn-secondary">取消</button>
            <button type="submit" :disabled="saving" class="btn-primary">{{ saving ? '保存中...' : '保存' }}</button>
          </div>
          <p v-if="saveMsg" :class="saveOk ? 'msg-ok' : 'msg-err'">{{ saveMsg }}</p>
        </form>
      </div>
    </div>

    <!-- 删除确认 -->
    <div v-if="deleteTarget" class="modal-overlay" @click.self="deleteTarget = null">
      <div class="modal-card">
        <h3>确认删除</h3>
        <p style="margin:16px 0;color:var(--text-secondary);">确定要删除用户「{{ deleteTarget.username }}」吗？</p>
        <div class="modal-actions">
          <button @click="deleteTarget = null" class="btn-secondary">取消</button>
          <button @click="doDelete" :disabled="saving" class="btn-danger" style="padding:9px 22px;border-radius:8px;border:none;color:#fff;background:var(--color-danger);cursor:pointer;">确认删除</button>
        </div>
      </div>
    </div>

    <!-- 管理员重置密码弹窗 -->
    <div v-if="resetPwdTarget" class="modal-overlay" @click.self="resetPwdTarget = null">
      <div class="modal-card">
        <h3>🔒 重置密码 - {{ resetPwdTarget.username }}</h3>
        <form @submit.prevent="handleResetPwd" class="admin-form">
          <div class="form-item"><label>新密码</label><input v-model="resetNewPwd" type="password" class="form-input" required placeholder="请输入新密码" /></div>
          <div class="form-item"><label>确认密码</label><input v-model="resetConfirmPwd" type="password" class="form-input" required placeholder="请再次输入新密码" /></div>
          <div class="modal-actions">
            <button type="button" @click="resetPwdTarget = null" class="btn-secondary">取消</button>
            <button type="submit" :disabled="resetPwdSaving" class="btn-primary">{{ resetPwdSaving ? '重置中...' : '确认重置' }}</button>
          </div>
          <p v-if="resetPwdMsg" :class="resetPwdOk ? 'msg-ok' : 'msg-err'">{{ resetPwdMsg }}</p>
        </form>
      </div>
    </div>

    <!-- 设备绑定弹窗 -->
    <div v-if="bindUser" class="modal-overlay" @click.self="bindUser = null">
      <div class="modal-card wide-modal">
        <h3>📡 设备绑定 - {{ bindUser.realname || bindUser.username }}</h3>
        <div v-if="loadingDevices" class="loading-state" style="padding:40px;text-align:center;">加载设备列表中...</div>
        <div v-else>
          <table class="admin-table">
            <thead><tr><th style="width:40px">选择</th><th>设备名称</th><th>产品</th><th>已绑定用户</th></tr></thead>
            <tbody>
              <tr v-for="d in allDevices" :key="d.id">
                <td><input type="checkbox" v-model="selectedDeviceIds" :value="d.id" /></td>
                <td>{{ d.name }}</td>
                <td>{{ d.productName || '-' }}</td>
                <td>
                  <span v-if="d._boundUsers && d._boundUsers.length" style="font-size:12px;">
                    {{ d._boundUsers.join(', ') }}
                  </span>
                  <span v-else class="tag-fail">-</span>
                </td>
              </tr>
            </tbody>
          </table>
          <p style="margin:10px 0;color:var(--text-muted);font-size:13px;">已选择 {{ selectedDeviceIds.length }} 台设备</p>
        </div>
        <div class="modal-actions">
          <button @click="bindUser = null" class="btn-secondary">取消</button>
          <button @click="saveDeviceBinding" :disabled="savingBind" class="btn-primary">{{ savingBind ? '保存中...' : '确定保存' }}</button>
        </div>
        <p v-if="bindMsg" :class="bindOk ? 'msg-ok' : 'msg-err'" style="margin-top:10px;">{{ bindMsg }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useAuthStore } from '../stores/auth'
import api from '../api'
import { passwordStrengthError } from '../utils/password'
import { getErrorMessage } from '../utils/error'
import { toast } from '../utils/toast'

const auth = useAuthStore()
const users = ref([]); const loading = ref(false); const error = ref('')
const viewMode = ref('list')

const ALL_ROLE_OPTIONS = [
  { value: 'superadmin', label: '超管' },
  { value: 'operateadmin', label: '实施管理员' },
  { value: 'admin', label: '管理员' },
  { value: 'employee', label: '员工' },
]
const ROLE_LABELS = { superadmin: '超管', operateadmin: '实施管理员', admin: '管理员', employee: '员工' }
function roleLabel(role) { return ROLE_LABELS[role] || role || '员工' }
function roleClass(role) { return role === 'employee' ? 'tag-fail' : 'tag-ok' }

const showAdd = ref(false); const showEdit = ref(null); const deleteTarget = ref(null)
const form = ref({}); const saving = ref(false); const saveMsg = ref(''); const saveOk = ref(false)
const tenants = ref([]); const tenantNames = ref({})
// 非超管只能使用自己所属的租户（租户列表已按权限过滤）
const ownTenantName = computed(() => tenants.value[0]?.name || '未分配租户')
const deviceCounts = ref({})

// 当前操作者可创建的角色范围
const addRoleOptions = computed(() => {
  if (auth.isSuperAdmin) return ALL_ROLE_OPTIONS
  if (auth.isOperateAdmin) return ALL_ROLE_OPTIONS.filter(r => ['admin', 'employee'].includes(r.value))
  if (auth.role === 'admin') return ALL_ROLE_OPTIONS.filter(r => r.value === 'employee')
  return []
})

// 是否有下级账号（含员工与下级管理员）
function hasAnyChild(userId) {
  return users.value.some(u => u.parentId === userId)
}

// 严格限制：名下有员工/下级账号的管理员不能设置为员工
function filterEmployeeIfHasChildren(options, target) {
  if (target?.roleType === 'admin' && hasAnyChild(target.id)) {
    return options.filter(r => r.value !== 'employee')
  }
  return options
}

// 编辑时可调整的角色范围（superadmin 全部；operateadmin / admin 仅 admin/employee；不能改自己）
const editRoleOptions = computed(() => {
  const target = showEdit.value
  if (!target || target.id === auth.user?.id) return []
  if (auth.isSuperAdmin) return filterEmployeeIfHasChildren(ALL_ROLE_OPTIONS, target)
  if (auth.isOperateAdmin && ['admin', 'employee'].includes(target.roleType)) {
    return filterEmployeeIfHasChildren(
      ALL_ROLE_OPTIONS.filter(r => ['admin', 'employee'].includes(r.value)),
      target,
    )
  }
  if (auth.role === 'admin') {
    if (!['employee', 'admin'].includes(target.roleType)) return []
    if (!isUnder(target, auth.user?.id)) return []
    return filterEmployeeIfHasChildren(
      ALL_ROLE_OPTIONS.filter(r => ['admin', 'employee'].includes(r.value)),
      target,
    )
  }
  return []
})

// 名下有员工/下级账号的管理员降为员工时的提示
const editEmployeeBlockedReason = computed(() => {
  const target = showEdit.value
  if (!target || target.roleType !== 'admin') return ''
  const children = users.value.filter(u => u.parentId === target.id)
  if (children.some(u => u.roleType === 'employee')) return '该管理员名下仍有员工账号，不能设置为员工'
  if (children.length) return '该管理员名下仍有下级账号，不能设置为员工'
  return ''
})

const formRoleOptions = computed(() => showEdit.value ? editRoleOptions.value : addRoleOptions.value)

// 判断用户是否位于某账号的下级链中
function isUnder(u, ancestorId) {
  const seen = new Set()
  let cur = u
  while (cur && cur.parentId && !seen.has(cur.parentId)) {
    if (cur.parentId === ancestorId) return true
    seen.add(cur.parentId)
    cur = users.value.find(x => x.id === cur.parentId)
  }
  return false
}

// 账号链上的 admin 数量（含本人）
function adminChainCount(u) {
  let count = 0
  const seen = new Set()
  let cur = u
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id)
    if (cur.roleType === 'admin') count++
    cur = cur.parentId ? users.value.find(x => x.id === cur.parentId) : null
  }
  return count
}

// 名下是否存在 admin 账号（直接或间接）
function hasAdminDescendant(userId) {
  return users.value.some(u => u.id !== userId && u.roleType === 'admin' && isUnder(u, userId))
}

// 账号从属关系树（扁平化输出，含层级缩进）
const orgTreeFlat = computed(() => {
  const map = new Map()
  for (const u of users.value) {
    map.set(u.id, { ...u, children: [] })
  }
  // 非超管仅能拿到「自己 + 下级」，若自己不在结果里则补上作为树根
  if (auth.user?.id && !map.has(auth.user.id)) {
    map.set(auth.user.id, {
      id: auth.user.id,
      username: auth.user.username,
      realname: auth.user.realname || '',
      roleType: auth.role || 'employee',
      parentId: null,
      children: [],
    })
  }
  // 上级不在可见列表时补占位节点，保证树连通（当前登录账号的上级不可见时不补占位，直接作为树根）
  for (const node of [...map.values()]) {
    if (
      node.parentId &&
      !map.has(node.parentId) &&
      node.parentId !== node.id &&
      node.id !== auth.user?.id
    ) {
      map.set(node.parentId, {
        id: node.parentId,
        username: node.parentId,
        realname: '',
        roleType: '',
        parentId: null,
        placeholder: true,
        children: [],
      })
    }
  }
  const roots = []
  for (const node of map.values()) {
    if (node.parentId && node.parentId !== node.id && map.has(node.parentId)) {
      map.get(node.parentId).children.push(node)
    } else {
      roots.push(node)
    }
  }
  // 角色高到低、同角色按账号名排序
  const rank = { superadmin: 4, operateadmin: 3, admin: 2, employee: 1 }
  const sortNodes = (arr) => {
    arr.sort((a, b) => (rank[b.roleType] || 0) - (rank[a.roleType] || 0) || String(a.username).localeCompare(String(b.username)))
    arr.forEach(n => sortNodes(n.children))
  }
  sortNodes(roots)

  const flat = []
  const visited = new Set()
  const walk = (node, level) => {
    if (visited.has(node.id)) return
    visited.add(node.id)
    flat.push({ ...node, level })
    for (const c of node.children || []) walk(c, level + 1)
  }
  roots.forEach(r => walk(r, 0))
  // 异常数据（成环等）兜底输出
  for (const node of map.values()) {
    if (!visited.has(node.id)) walk(node, 0)
  }
  return flat
})

// 按待选角色列出合法上级账号
const parentOptions = computed(() => {
  const role = form.value.roleType
  const selfId = auth.user?.id
  const targetId = showEdit.value?.id
  const parentRolesMap = {
    employee: ['admin'],
    admin: ['admin', 'operateadmin', 'superadmin'],
    operateadmin: ['operateadmin', 'superadmin'],
  }
  const parentRoles = parentRolesMap[role]
  if (!parentRoles) return []

  // 管理员在自己名下链内调整上级：候选范围为自己 + 自己名下的管理员账号（员工不能作为上级）
  if (auth.role === 'admin') {
    let list = users.value.filter(u =>
      parentRoles.includes(u.roleType) &&
      u.id !== targetId &&
      (u.id === selfId || isUnder(u, selfId))
    )
    // 编辑时不能把账号挂到自己或自己的下级下（防环）
    if (targetId) list = list.filter(u => !isUnder(u, targetId))
    if (role === 'admin') {
      const targetHasAdminDescendant = targetId ? hasAdminDescendant(targetId) : false
      list = list.filter(p => {
        if (p.roleType !== 'admin') return true
        const below = targetHasAdminDescendant ? 1 : 0
        return adminChainCount(p) + 1 + below <= 2
      })
    }
    if (selfId && !list.some(u => u.id === selfId) && parentRoles.includes(auth.role)) {
      const self = users.value.find(u => u.id === selfId) || {
        id: selfId, username: auth.user?.username, realname: auth.user?.realname, roleType: auth.role,
      }
      list = [self, ...list]
    }
    // 编辑时保留当前上级，避免下拉无值
    const curId = showEdit.value?.parentId
    if (curId && !list.some(u => u.id === curId)) {
      const p = users.value.find(u => u.id === curId)
      if (p && p.id !== targetId && (p.id === selfId || isUnder(p, selfId))) list.push(p)
    }
    return list
  }

  let list = users.value.filter(u => parentRoles.includes(u.roleType) && u.id !== targetId)
  // 编辑时不能把账号挂到自己或自己的下级下（防环）
  if (targetId) list = list.filter(u => !isUnder(u, targetId))
  if (role === 'admin') {
    // 账号链中最多两个 admin：上级链已有 admin 数 + 当前账号 + 名下已有 admin 层级 <= 2
    const targetHasAdminDescendant = targetId ? hasAdminDescendant(targetId) : false
    list = list.filter(p => {
      if (p.roleType !== 'admin') return true
      const below = targetHasAdminDescendant ? 1 : 0
      return adminChainCount(p) + 1 + below <= 2
    })
  }
  if (auth.isOperateAdmin && !auth.isSuperAdmin) {
    // 实施管理员只能选择自己或自己链内的账号作为上级
    list = list.filter(u => u.id === selfId || isUnder(u, selfId))
  }
  // 补上当前操作者自己（如超管账号不在列表或无上级）
  if (selfId && !list.some(u => u.id === selfId) && parentRoles.includes(auth.role)) {
    list = [{ id: selfId, username: auth.user?.username, realname: auth.user?.realname, roleType: auth.role }, ...list]
  }
  // 编辑时保留当前上级，避免下拉无值
  const curId = showEdit.value?.parentId
  if (curId && !list.some(u => u.id === curId)) {
    const p = users.value.find(u => u.id === curId)
    if (p) list.push(p)
  }
  return list
})

function onRoleChange() {
  const role = form.value.roleType
  if (role === 'superadmin') {
    form.value.parentId = ''
    return
  }
  const opts = parentOptions.value
  if (!opts.some(p => p.id === form.value.parentId)) {
    const mine = opts.find(p => p.id === auth.user?.id)
    form.value.parentId = mine ? mine.id : (opts[0]?.id || '')
  }
}

function canManageRow(u) {
  if (u.id === auth.user?.id) return false
  if (auth.isSuperAdmin) return true
  if (auth.isOperateAdmin) return ['admin', 'employee'].includes(u.roleType)
  if (auth.role === 'admin') return ['employee', 'admin'].includes(u.roleType) && isUnder(u, auth.user?.id)
  return false
}

const resetPwdTarget = ref(null)
const resetNewPwd = ref(''); const resetConfirmPwd = ref('')
const resetPwdSaving = ref(false); const resetPwdMsg = ref(''); const resetPwdOk = ref(false)

const bindUser = ref(null)
const allDevices = ref([]); const selectedDeviceIds = ref([])
const loadingDevices = ref(false); const savingBind = ref(false)
const bindMsg = ref(''); const bindOk = ref(false)

async function fetchUsers() {
  loading.value = true; error.value = ''
  try {
    const [userRes, tenantRes] = await Promise.all([
      api.get('/sys/user/list?pageNo=1&pageSize=500'),
      api.get('/sys/tenant/list?pageNo=1&pageSize=500'),
    ])
    users.value = userRes.data.result?.records || []

    if (tenantRes.data.success || tenantRes.data.code === 0) {
      tenants.value = tenantRes.data.result?.records || []
      const map = {}
      tenants.value.forEach(t => { map[t.id] = t.name })
      tenantNames.value = map
    }

    // 统计设备数（并行请求）
    const counts = {}
    let countFailures = 0
    await Promise.all(users.value.map(async u => {
      try {
        const r = await api.get(`/iot/admin/device/userDeviceIds/${u.id}`)
        counts[u.id] = (r.data.result || []).length
      } catch (e) {
        counts[u.id] = 0
        countFailures++
      }
    }))
    deviceCounts.value = counts
    if (countFailures) toast.warning(`有 ${countFailures} 个用户的设备数加载失败，已暂按 0 显示`)
  } catch (e) {
    users.value = []
    error.value = '加载失败：' + getErrorMessage(e, '网络错误')
  }
  loading.value = false
}

function openAdd() {
  const defaultRole = addRoleOptions.value.some(r => r.value === 'employee') ? 'employee' : (addRoleOptions.value[0]?.value || 'employee')
  const selfId = auth.user?.id || ''
  form.value = {
    username: '',
    password: '',
    realname: '',
    roleType: defaultRole,
    parentId: defaultRole === 'superadmin' ? '' : (defaultRole === 'employee' && auth.canManageAdmins ? '' : selfId),
    tenantId: auth.isSuperAdmin ? '' : (tenants.value[0]?.id || ''),
  }
  showAdd.value = true; showEdit.value = null; saveMsg.value = ''; saveOk.value = false
}

function confirmDelete(u) { deleteTarget.value = u }

function openResetPwd(u) {
  resetPwdTarget.value = u
  resetNewPwd.value = ''
  resetConfirmPwd.value = ''
  resetPwdMsg.value = ''
  resetPwdOk.value = false
}

async function handleResetPwd() {
  resetPwdMsg.value = ''
  if (!resetNewPwd.value) { resetPwdMsg.value = '请输入新密码'; return }
  if (resetNewPwd.value !== resetConfirmPwd.value) { resetPwdMsg.value = '两次密码不一致'; return }
  const pwdErr = passwordStrengthError(resetNewPwd.value)
  if (pwdErr) { resetPwdMsg.value = pwdErr; return }
  resetPwdSaving.value = true
  try {
    const res = await api.put('/sys/user/edit', { password: resetNewPwd.value }, { params: { id: resetPwdTarget.value.id } })
    if (res.data.success || res.data.code === 0) {
      resetPwdMsg.value = '密码重置成功'
      resetPwdOk.value = true
      setTimeout(() => { resetPwdTarget.value = null; resetPwdMsg.value = '' }, 1000)
    } else {
      resetPwdMsg.value = res.data.message || '重置失败'
    }
  } catch (e) {
    resetPwdMsg.value = getErrorMessage(e, '重置失败')
  }
  resetPwdSaving.value = false
}

async function doDelete() {
  saving.value = true
  try {
    const uid = deleteTarget.value.id
    const res = await api.delete('/sys/user/delete', { params: { id: uid } })
    if (res.data.success || res.data.code === 0) {
      try {
        await api.post(`/iot/admin/device/cleanUserBindings/${uid}`)
      } catch (e) {
        toast.warning('用户已删除，但设备绑定清理失败：' + getErrorMessage(e))
      }
      deleteTarget.value = null
      await fetchUsers()
      toast.success('用户已删除')
    } else {
      toast.error(res.data.message || '删除失败')
    }
  } catch (e) {
    toast.error('删除失败：' + getErrorMessage(e, '网络错误'))
  }
  saving.value = false
}

function isOk(res) { return res.data.success || res.data.code === 0 || res.data.code === 200 }

async function handleSave() {
  saving.value = true; saveMsg.value = ''; saveOk.value = false
  try {
    if (showEdit.value) {
      const target = showEdit.value
      const id = target.id
      const editPayload = {}
      if (form.value.realname !== (target.realname || '')) editPayload.realname = form.value.realname
      if (form.value.password) {
        const pwdErr = passwordStrengthError(form.value.password)
        if (pwdErr) { saveMsg.value = pwdErr; saving.value = false; return }
        editPayload.password = form.value.password
      }
      if (Object.keys(editPayload).length) {
        const res = await api.put('/sys/user/edit', editPayload, { params: { id } })
        if (!isOk(res)) { saveMsg.value = res.data.message || '保存失败'; saving.value = false; return }
      }
      // 角色/上级调整（仅 superadmin / operateadmin）
      if (editRoleOptions.value.length) {
        const newRole = form.value.roleType
        const newParent = newRole === 'superadmin'
          ? null
          : (form.value.parentId || (target.parentId || null))
        const roleChanged = newRole !== target.roleType || (newParent || null) !== (target.parentId || null)
        if (roleChanged) {
          if (newRole === 'employee' && !newParent) {
            saveMsg.value = '请选择上级'; saving.value = false; return
          }
          const r2 = await api.post('/iot/admin/device/user/extension', {
            userId: id, roleType: newRole, parentId: newParent,
          })
          if (!isOk(r2)) { saveMsg.value = r2.data.message || '角色保存失败'; saving.value = false; return }
        }
      }
      saveMsg.value = '保存成功'; saveOk.value = true
      setTimeout(() => { closeModal(); fetchUsers() }, 500)
    } else {
      // 新增：一次性提交角色与上级
      const roleType = form.value.roleType
      const pwdErr = passwordStrengthError(form.value.password)
      if (pwdErr) { saveMsg.value = pwdErr; saving.value = false; return }
      let parentId = null
      if (roleType === 'employee') {
        parentId = auth.canManageAdmins ? form.value.parentId : auth.user?.id
        if (!parentId) { saveMsg.value = '请选择上级'; saving.value = false; return }
      } else if (roleType !== 'superadmin') {
        parentId = form.value.parentId || auth.user?.id || null
      }
      const payload = {
        username: form.value.username,
        password: form.value.password,
        realname: form.value.realname || '',
        roleType,
        parentId,
        tenantId: roleType === 'employee' ? null : (form.value.tenantId ? Number(form.value.tenantId) : null),
      }
      const res = await api.post('/sys/user/add', payload)
      if (!isOk(res)) { saveMsg.value = res.data.message || '保存失败'; saving.value = false; return }
      saveMsg.value = '保存成功'; saveOk.value = true
      setTimeout(() => { closeModal(); fetchUsers() }, 500)
    }
  } catch (e) {
    saveMsg.value = getErrorMessage(e, '网络错误')
  }
  saving.value = false
}

function editUser(u) {
  form.value = {
    id: u.id,
    username: u.username,
    realname: u.realname || '',
    password: '',
    roleType: u.roleType,
    parentId: u.parentId || '',
    tenantId: u.relTenantIds ? Number(u.relTenantIds) : '',
  }
  showEdit.value = u; showAdd.value = false; saveMsg.value = ''; saveOk.value = false
}

function closeModal() { showAdd.value = false; showEdit.value = null; form.value = {}; saveMsg.value = '' }
function parentName(u) {
  if (!u.parentId) return '-'
  if (u.parentId === auth.user?.id) return auth.user?.realname || auth.user?.username
  const p = users.value.find(x => x.id === u.parentId)
  return p ? (p.realname || p.username) : '-'
}

// ========== 设备绑定 ==========
async function manageDevices(u) {
  bindUser.value = u; loadingDevices.value = true; bindMsg.value = ''; selectedDeviceIds.value = []
  try {
    // 设备列表已由后端按当前登录用户可见范围过滤，无需前端再按 myDeviceIds 过滤
    const [targetIdsRes, listRes, bindingsRes] = await Promise.all([
      api.get(`/iot/admin/device/userDeviceIds/${u.id}`),
      api.get('/iot/admin/device/list?pageNo=1&pageSize=500'),
      api.get('/iot/admin/device/allBindings')
    ])
    const targetBound = new Set(targetIdsRes.data.result || [])
    const all = listRes.data.result?.records || []
    const bindingMap = {}
    ;(bindingsRes.data.result || []).forEach(b => {
      const did = b.device_id || b.deviceId
      if (!bindingMap[did]) bindingMap[did] = []
      bindingMap[did].push(b.realname || b.username)
    })
    allDevices.value = all.map(d => ({ ...d, _bound: targetBound.has(d.id), _boundUsers: bindingMap[d.id] || [] }))
    selectedDeviceIds.value = all.filter(d => targetBound.has(d.id)).map(d => d.id)
  } catch (e) { bindMsg.value = '加载失败：' + getErrorMessage(e, '网络错误') }
  loadingDevices.value = false
}

async function saveDeviceBinding() {
  savingBind.value = true; bindMsg.value = ''; bindOk.value = false
  try {
    const bRes = await api.get('/iot/admin/device/allBindings')
    const uid = bindUser.value.id
    const currentBound = new Set((bRes.data.result || []).filter(b => (b.user_id || b.userId) === uid).map(b => b.device_id || b.deviceId))
    const selected = new Set(selectedDeviceIds.value)

    const toUnbind = [...currentBound].filter(id => !selected.has(id))
    const toBind = [...selected].filter(id => !currentBound.has(id))

    for (const deviceId of toUnbind) {
      await api.post('/iot/admin/device/unbindUser', { deviceId, userId: uid })
    }
    for (const deviceId of toBind) {
      await api.post('/iot/admin/device/bindUser', { deviceId, userId: uid })
    }

    // 保存成功：关闭弹窗并刷新用户列表与设备数
    bindUser.value = null
    bindMsg.value = ''
    await fetchUsers()
  } catch (e) {
    bindMsg.value = '保存失败：' + getErrorMessage(e, '网络错误')
    bindOk.value = false
  }
  savingBind.value = false
}

onMounted(fetchUsers)
</script>

<style scoped>
.header-btns { display: flex; gap: 12px; align-items: center; }
.view-tabs { display: inline-flex; padding: 3px; border-radius: 8px; background: var(--bg-hover); }
.view-tab { padding: 6px 14px; border: none; border-radius: 6px; background: transparent; color: var(--text-secondary); font-size: 13px; cursor: pointer; }
.view-tab.active { background: var(--bg-card, #fff); color: var(--text-primary); font-weight: 600; box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
.form-hint { margin: -4px 0 6px; font-size: 12px; color: var(--text-muted); }
.form-hint-warn { color: var(--color-warning-text, #b45309); }
.tree-card { margin-bottom: 16px; }
.tree-title { font-size: 15px; font-weight: 600; color: var(--text-primary); margin-bottom: 10px; }
.org-tree { padding: 4px 0; }
.tree-row { display: flex; align-items: center; gap: 6px; padding: 6px 0; font-size: 14px; }
.tree-branch { color: var(--text-muted); font-family: monospace; }
.tree-name { font-weight: 600; color: var(--text-primary); }
.tree-account { color: var(--text-muted); font-size: 12px; }
.tree-role { font-size: 11px; padding: 2px 8px; border-radius: 8px; background: var(--bg-hover); color: var(--text-secondary); }
.tree-role-superadmin { background: var(--color-warning-bg); color: var(--color-warning-text); }
.tree-role-operateadmin { background: rgba(139,92,246,0.14); color: #7c3aed; }
.tree-role-admin { background: var(--color-info-bg); color: var(--color-primary); }
.tree-me { font-size: 10px; color: var(--color-primary); }
</style>
