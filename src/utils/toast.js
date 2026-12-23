import { reactive } from 'vue'

const state = reactive({ items: [] })
let seq = 0

function remove(id) {
  const idx = state.items.findIndex(item => item.id === id)
  if (idx >= 0) state.items.splice(idx, 1)
}

function push(type, message, duration = 3200) {
  if (!message) return
  const text = String(message)
  // 相同内容连续提示时只保留最新一条
  const duplicate = state.items.find(item => item.message === text && item.type === type)
  if (duplicate) remove(duplicate.id)
  const id = ++seq
  state.items.push({ id, type, message: text })
  if (state.items.length > 4) remove(state.items[0].id)
  setTimeout(() => remove(id), duration)
}

export const toast = {
  success: (message, duration) => push('success', message, duration),
  error: (message, duration) => push('error', message, duration),
  warning: (message, duration) => push('warning', message, duration),
  info: (message, duration) => push('info', message, duration),
  remove,
}

export function useToastState() {
  return state
}
