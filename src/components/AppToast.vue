<template>
  <Teleport to="body">
    <div class="toast-container" aria-live="polite">
      <div
        v-for="item in state.items"
        :key="item.id"
        class="toast-item"
        :class="'toast-' + item.type"
        role="alert"
      >
        <span class="toast-icon">{{ icons[item.type] }}</span>
        <span class="toast-text">{{ item.message }}</span>
        <button class="toast-close" type="button" aria-label="关闭提示" @click="toast.remove(item.id)">×</button>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { toast, useToastState } from '../utils/toast'

const state = useToastState()
const icons = { success: '✓', error: '✕', warning: '!', info: 'i' }
</script>

<style scoped>
.toast-container {
  position: fixed; top: 20px; right: 24px; z-index: 10000;
  display: flex; flex-direction: column; gap: 10px;
  max-width: min(420px, calc(100vw - 48px));
  pointer-events: none;
}
.toast-item {
  display: flex; align-items: flex-start; gap: 10px;
  padding: 11px 14px; border-radius: 10px;
  background: var(--bg-card); color: var(--text-primary);
  border: 1px solid var(--border-default);
  box-shadow: var(--shadow-lg);
  font-size: 13px; line-height: 1.5;
  pointer-events: auto;
}
.toast-icon {
  flex-shrink: 0; width: 18px; height: 18px; margin-top: 1px;
  border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  font-size: 11px; font-weight: 700;
}
.toast-success { border-color: rgba(34, 197, 94, 0.35); }
.toast-success .toast-icon { background: var(--color-success-bg); color: var(--color-success-text); }
.toast-error { border-color: rgba(248, 113, 113, 0.35); }
.toast-error .toast-icon { background: var(--color-danger-bg); color: var(--color-danger-text); }
.toast-warning { border-color: rgba(251, 191, 36, 0.35); }
.toast-warning .toast-icon { background: var(--color-warning-bg); color: var(--color-warning-text); }
.toast-info .toast-icon { background: var(--color-info-bg); color: var(--color-primary); }
.toast-text { flex: 1; word-break: break-word; }
.toast-close {
  flex-shrink: 0; border: none; background: transparent; color: var(--text-muted);
  cursor: pointer; font-size: 16px; line-height: 1; padding: 0 2px;
}
.toast-close:hover { color: var(--text-primary); }
</style>
