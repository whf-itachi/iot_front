<template>
  <div class="admin-page">
    <div class="page-header">
      <h2>个人中心</h2>
      <button @click="showPwdModal = true" class="btn-secondary">🔒 修改密码</button>
    </div>

    <div class="admin-card">
      <h3>基本信息</h3>
      <div class="info-grid">
        <div class="info-item"><label>账号名</label><span>{{ auth.user?.username || '-' }}</span></div>
        <div class="info-item"><label>姓名</label><span>{{ auth.user?.realname || '-' }}</span></div>
        <div class="info-item"><label>角色</label><span class="role-badge" :class="'role-' + (auth.role || 'employee')">{{ roleText }}</span></div>
      </div>
    </div>

    <div v-if="showPwdModal" class="modal-overlay" @click.self="showPwdModal = false">
      <div class="modal-card">
        <h3>修改密码</h3>
        <form @submit.prevent="handleChangePwd" class="admin-form">
          <div class="form-item"><label>原密码</label><input v-model="oldPwd" type="password" class="form-input" required /></div>
          <div class="form-item"><label>新密码</label><input v-model="newPwd" type="password" class="form-input" required /></div>
          <div class="form-item"><label>确认密码</label><input v-model="confirmPwd" type="password" class="form-input" required /></div>
          <div class="modal-actions">
            <button type="button" @click="showPwdModal = false" class="btn-secondary">取消</button>
            <button type="submit" :disabled="pwdLoading" class="btn-primary">{{ pwdLoading ? '提交中...' : '确认修改' }}</button>
          </div>
          <p v-if="pwdMsg" :class="pwdOk ? 'msg-ok' : 'msg-err'">{{ pwdMsg }}</p>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useAuthStore } from '../stores/auth'
import api from '../api'

const auth = useAuthStore()
const showPwdModal = ref(false)
const oldPwd = ref(''); const newPwd = ref(''); const confirmPwd = ref('')
const pwdLoading = ref(false); const pwdMsg = ref(''); const pwdOk = ref(false)
const ROLE_LABELS = { superadmin: '超管', operateadmin: '实施管理员', admin: '管理员', employee: '员工' }
const roleText = computed(() => ROLE_LABELS[auth.role] || '员工')

async function handleChangePwd() {
  pwdMsg.value = ''
  if (newPwd.value !== confirmPwd.value) { pwdMsg.value = '两次密码不一致'; return }
  pwdLoading.value = true
  try {
    const res = await api.put('/sys/user/changePassword', { username: auth.user?.username, password: oldPwd.value, newpassword: newPwd.value })
    if (res.data.success) { pwdMsg.value = '密码修改成功'; pwdOk.value = true; setTimeout(() => { showPwdModal.value = false; pwdMsg.value = '' }, 1000) }
    else { pwdMsg.value = res.data.message || '修改失败' }
  } catch (e) { pwdMsg.value = '修改失败，请检查原密码' }
  pwdLoading.value = false
}
</script>

<style scoped>
.role-badge { padding: 3px 12px; border-radius: 12px; font-size: 12px; font-weight: 500; }
.role-superadmin { background: var(--color-warning-bg); color: var(--color-warning-text); }
.role-operateadmin { background: var(--color-warning-bg); color: var(--color-warning-text); }
.role-admin { background: var(--color-info-bg); color: var(--color-primary); }
.role-employee { background: rgba(100,116,139,0.15); color: var(--text-muted); }
</style>
