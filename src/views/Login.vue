<template>
  <div class="login-page">
    <!-- 左侧图片区 -->
    <div class="login-banner" :style="bannerStyle">
      <div class="banner-overlay">
        <h2 class="banner-title">智能制造 · 实时监控</h2>
        <p class="banner-sub">IoT 监控平台</p>
      </div>
    </div>

    <!-- 右侧登录面板 -->
    <div class="login-side">
      <div class="login-body">
        <div class="login-card">
          <h1>用户登录</h1>

          <form @submit.prevent="handleLogin">
            <div class="form-item">
              <label>账号</label>
              <input v-model="username" type="text" placeholder="请输入账号" />
            </div>
            <div class="form-item">
              <label>密码</label>
              <input v-model="password" type="password" placeholder="请输入密码" />
            </div>
            <button type="submit" :disabled="loading">
              {{ loading ? '登录中...' : '登 录' }}
            </button>
            <p v-if="error" class="error">{{ error }}</p>
          </form>
        </div>
      </div>

      <footer class="login-footer">
        <p>Copyright © 2026 IoT 监控平台 版权所有</p>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { BASE_URL } from '../config'

const router = useRouter()
const auth = useAuthStore()
const bannerStyle = { backgroundImage: `url(${BASE_URL}login.jpg)` }
const username = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')

async function handleLogin() {
  loading.value = true
  error.value = ''
  try {
    await auth.login(username.value, password.value)
    router.push('/dashboard')
  } catch (e) {
    error.value = e.message || '登录失败，请检查账号密码'
  }
  loading.value = false
}
</script>
