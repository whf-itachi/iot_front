<template>
  <Teleport to="body">
    <div v-if="modelValue" class="dialog-overlay" @click.self="close">
      <div class="dialog-box">
        <div class="dialog-title">{{ title }}</div>
        <div class="dialog-body">
          <div class="dialog-desc">
            设备：<strong>{{ deviceName || '-' }}</strong>，共 <strong>{{ total }}</strong> 条{{ recordLabel }}（当前页 {{ currentCount }} 条）
          </div>
          <div v-if="note" class="dialog-note">{{ note }}</div>
          <div class="dialog-field">
            <label>开始日期</label>
            <input type="date" v-model="startDate" class="dialog-input" />
          </div>
          <div class="dialog-field">
            <label>结束日期</label>
            <input type="date" v-model="endDate" class="dialog-input" />
          </div>
          <div class="dialog-field">
            <label>叶片名称</label>
            <input type="text" v-model="bladeName" class="dialog-input" placeholder="模糊查询，留空下载全部" />
          </div>
          <div class="dialog-hint">{{ hint }}</div>
        </div>
        <div class="dialog-footer">
          <button class="dialog-btn cancel" type="button" @click="close">取消</button>
          <button class="dialog-btn confirm" type="button" @click="doDownload" :disabled="downloading">
            {{ downloading ? '下载中...' : '确认下载' }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, watch } from 'vue'
import api from '../api'
import { batchZipName, saveBlobResponse } from '../utils/download'
import { getErrorMessage } from '../utils/error'
import { daysAgoStr, todayStr } from '../utils/format'
import { toast } from '../utils/toast'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  title: { type: String, default: '批量下载' },
  endpoint: { type: String, required: true },
  deviceName: { type: String, default: '' },
  total: { type: Number, default: 0 },
  currentCount: { type: Number, default: 0 },
  filenamePrefix: { type: String, required: true },
  recordLabel: { type: String, default: '叶片记录' },
  note: { type: String, default: '' },
  hint: { type: String, default: '' },
})
const emit = defineEmits(['update:modelValue'])

const startDate = ref('')
const endDate = ref('')
const bladeName = ref('')
const downloading = ref(false)

function close() {
  if (downloading.value) return
  emit('update:modelValue', false)
}

function initDates() {
  startDate.value = daysAgoStr(7)
  endDate.value = todayStr()
}

watch(() => props.modelValue, (visible) => {
  if (visible) initDates()
})

async function doDownload() {
  if (!props.deviceName) return
  downloading.value = true
  try {
    const res = await api.post(props.endpoint, {
      deviceNames: [props.deviceName],
      startTime: startDate.value || undefined,
      endTime: endDate.value || undefined,
      bladeName: bladeName.value.trim() || undefined,
    }, { responseType: 'blob' })
    await saveBlobResponse(res, batchZipName(props.filenamePrefix))
    emit('update:modelValue', false)
  } catch (e) {
    toast.error('批量下载失败：' + getErrorMessage(e, '未知错误'))
  } finally {
    downloading.value = false
  }
}
</script>

<style scoped>
.dialog-overlay {
  position: fixed; inset: 0; background: rgba(0, 0, 0, 0.55); z-index: 9999;
  display: flex; justify-content: center; align-items: center;
}
.dialog-box {
  background: var(--bg-card); border: 1px solid var(--border-default);
  border-radius: 12px; box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
  width: 420px; max-width: 90vw;
}
.dialog-title {
  padding: 16px 20px; font-size: 15px; font-weight: 700;
  color: var(--text-primary); border-bottom: 1px solid var(--border-light);
}
.dialog-body { padding: 20px; display: flex; flex-direction: column; gap: 14px; }
.dialog-desc { font-size: 13px; color: var(--text-secondary); }
.dialog-desc strong { color: var(--text-primary); }
.dialog-note {
  font-size: 12px; color: var(--color-primary); padding: 6px 10px;
  background: rgba(96, 199, 243, 0.08); border-radius: 6px;
  border-left: 3px solid var(--color-primary);
}
.dialog-field { display: flex; align-items: center; gap: 12px; }
.dialog-field label { width: 70px; font-size: 13px; color: var(--text-muted); flex-shrink: 0; }
.dialog-input {
  flex: 1; padding: 7px 10px; background: var(--bg-page);
  border: 1px solid var(--border-default); border-radius: 6px;
  color: var(--text-primary); font-size: 13px; outline: none;
  transition: border-color 0.2s; min-width: 0;
}
.dialog-input:focus { border-color: var(--border-focus); }
.dialog-hint { font-size: 11px; color: var(--text-muted); margin-top: 4px; line-height: 1.6; }
.dialog-footer { padding: 14px 20px; display: flex; justify-content: flex-end; gap: 10px; border-top: 1px solid var(--border-light); }
.dialog-btn {
  padding: 7px 20px; border-radius: 6px; font-size: 13px; font-weight: 500; cursor: pointer;
  transition: all 0.2s; border: 1px solid var(--border-default);
}
.dialog-btn.cancel { background: var(--bg-card); color: var(--text-secondary); }
.dialog-btn.cancel:hover { border-color: var(--text-muted); color: var(--text-primary); }
.dialog-btn.confirm {
  background: var(--color-primary); color: #0f172a; border-color: var(--color-primary);
  font-weight: 600;
}
.dialog-btn.confirm:hover { opacity: 0.9; }
.dialog-btn.confirm:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
