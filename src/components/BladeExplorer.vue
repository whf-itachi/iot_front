<template>
  <div class="blade-explorer">
    <!-- ===== 左侧：设备列表 ===== -->
    <aside class="device-panel">
      <div class="panel-title">设备列表</div>
      <div v-if="loadingDevices" class="panel-loading">加载中...</div>
      <div v-else-if="devicesError" class="panel-empty panel-error">
        <span>{{ devicesError }}</span>
        <button class="mini-btn" type="button" @click="$emit('retry-devices')">重试</button>
      </div>
      <div v-else-if="!devices.length" class="panel-empty">{{ emptyDevicesText }}</div>
      <ul v-else class="panel-list">
        <li
          v-for="d in devices"
          :key="d.id"
          class="panel-item"
          :class="{ active: selectedDevice?.id === d.id }"
          @click="$emit('select-device', d)"
        >
          <span class="item-name">{{ d.name }}</span>
          <span :class="['item-tag', d.stateValue === 'online' ? 'ok' : 'fail']">{{ d.stateText || d.stateValue }}</span>
        </li>
      </ul>
    </aside>

    <!-- ===== 右侧：叶片列表 / 详情 ===== -->
    <main class="main-panel">
      <div v-if="!selectedDevice" class="empty-state">
        <div class="empty-icon">📡</div>
        <p>{{ emptySelectionText }}</p>
      </div>

      <template v-else-if="!viewing">
        <div class="panel-title-row">
          <span class="panel-title">{{ listTitle }} · {{ selectedDevice.name }}</span>
          <button class="batch-download-btn" type="button" @click="$emit('batch-download')" :disabled="!blades.length">📥 批量下载</button>
        </div>
        <div v-if="loadingBlades" class="panel-loading">加载中...</div>
        <div v-else-if="bladesError" class="panel-empty panel-error">
          <span>{{ bladesError }}</span>
          <button class="mini-btn" type="button" @click="$emit('retry-blades')">重试</button>
        </div>
        <div v-else-if="!blades.length" class="panel-empty">{{ emptyListText }}</div>
        <template v-else>
          <ul class="blade-list">
            <template v-for="b in blades" :key="b.blade_id">
              <slot name="blade" :blade="b"></slot>
            </template>
          </ul>
          <Pagination
            :total="total"
            :model-value="currentPage"
            :page-size="pageSize"
            @update:model-value="$emit('update:currentPage', $event)"
            @update:page-size="$emit('update:pageSize', $event)"
          />
        </template>
      </template>

      <slot v-else name="detail"></slot>
    </main>
  </div>
</template>

<script setup>
import Pagination from './Pagination.vue'

defineProps({
  devices: { type: Array, default: () => [] },
  loadingDevices: { type: Boolean, default: false },
  devicesError: { type: String, default: '' },
  invalidDeviceError: { type: String, default: '' },
  selectedDevice: { type: Object, default: null },
  blades: { type: Array, default: () => [] },
  loadingBlades: { type: Boolean, default: false },
  bladesError: { type: String, default: '' },
  total: { type: Number, default: 0 },
  currentPage: { type: Number, default: 1 },
  pageSize: { type: Number, default: 20 },
  viewing: { type: Boolean, default: false },
  listTitle: { type: String, default: '叶片列表' },
  emptyDevicesText: { type: String, default: '暂无设备' },
  emptySelectionText: { type: String, default: '请从左侧选择设备' },
  emptyListText: { type: String, default: '暂无数据' },
})

defineEmits([
  'select-device',
  'batch-download',
  'retry-devices',
  'retry-blades',
  'update:currentPage',
  'update:pageSize',
])
</script>

<style scoped>
.blade-explorer {
  display: flex; gap: 0; min-height: calc(100vh - 120px);
  border-radius: 12px; overflow: hidden; border: 1px solid var(--border-default);
  background: var(--bg-card); box-shadow: var(--shadow-card);
}

/* ===== Left Device Panel ===== */
.device-panel {
  width: 220px; flex-shrink: 0; border-right: 1px solid var(--border-default);
  display: flex; flex-direction: column; background: var(--bg-sidebar);
}
.panel-title {
  padding: 14px 16px; font-size: 13px; font-weight: 600;
  color: var(--text-primary); border-bottom: 1px solid var(--border-light);
}
.panel-loading, .panel-empty {
  padding: 24px 16px; text-align: center; color: var(--text-muted); font-size: 13px;
}
.panel-error { display: flex; flex-direction: column; align-items: center; gap: 10px; color: var(--color-danger-text); }
.mini-btn {
  padding: 3px 10px; font-size: 12px; color: var(--color-primary);
  background: var(--color-info-bg); border: 1px solid rgba(96, 199, 243, 0.25);
  border-radius: 6px; cursor: pointer;
}
.mini-btn:hover { background: rgba(96, 199, 243, 0.16); }
.panel-list { flex: 1; overflow-y: auto; list-style: none; padding: 0; margin: 0; }
.panel-item {
  display: flex; justify-content: space-between; align-items: center;
  padding: 10px 14px; cursor: pointer; border-bottom: 1px solid var(--border-light);
  transition: background 0.15s; gap: 8px;
}
.panel-item:hover { background: var(--bg-hover); }
.panel-item.active {
  background: linear-gradient(135deg, rgba(96, 199, 243, 0.08), rgba(56, 189, 248, 0.04));
  border-left: 3px solid var(--color-primary);
}
.item-name { color: var(--text-primary); font-size: 13px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.item-tag { font-size: 11px; padding: 2px 8px; border-radius: 10px; font-weight: 600; white-space: nowrap; }
.item-tag.ok { background: var(--color-success-bg); color: var(--color-success-text); }
.item-tag.fail { background: var(--color-danger-bg); color: var(--color-danger-text); }

/* ===== Right Main Panel ===== */
.main-panel { flex: 1; min-width: 0; overflow-y: auto; display: flex; flex-direction: column; }
.empty-state { text-align: center; padding: 100px 24px; }
.empty-icon { font-size: 48px; margin-bottom: 16px; opacity: 0.6; }
.empty-state p { color: var(--text-muted); font-size: 14px; }

.blade-list { flex: 1; overflow-y: auto; list-style: none; padding: 0; margin: 0; }

.panel-title-row {
  display: flex; justify-content: space-between; align-items: center;
  padding: 10px 16px; border-bottom: 1px solid var(--border-light);
}
.panel-title-row .panel-title { padding: 0; border-bottom: none; font-size: 14px; }
.batch-download-btn {
  padding: 5px 14px; background: linear-gradient(135deg, rgba(96, 199, 243, 0.15), rgba(56, 189, 248, 0.08));
  border: 1px solid rgba(96, 199, 243, 0.3); border-radius: 6px;
  color: var(--color-primary); font-size: 12px; font-weight: 600; cursor: pointer;
  transition: all 0.2s; white-space: nowrap;
}
.batch-download-btn:hover:not(:disabled) { background: linear-gradient(135deg, rgba(96, 199, 243, 0.25), rgba(56, 189, 248, 0.15)); border-color: var(--color-primary); }
.batch-download-btn:disabled { opacity: 0.4; cursor: not-allowed; }
</style>
