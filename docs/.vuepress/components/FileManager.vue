<script setup>
import { ref, computed, onMounted } from 'vue'

const props = defineProps({
  // 同源部署留空即可；跨域或指定地址可传 'http://192.168.2.201:8080'
  baseUrl: {
    type: String,
    default: ''
  }
})

// 当前分类：images 上传图片；ftp 上传文档/软件等二进制文件
const activeTab = ref('images')
const tabs = [
  { key: 'images', label: '图片资源 (/images/)', accept: 'image/*' },
  { key: 'ftp', label: '文档与软件 (/ftp/)', accept: '' }
]

const currentTab = computed(() => tabs.find(t => t.key === activeTab.value))

// 待上传队列与状态
const pendingFiles = ref([])
const isDragging = ref(false)
const uploading = ref(false)
const fileInputRef = ref(null)

// 目录文件列表
const fileList = ref([])
const loadingList = ref(false)
const errorMsg = ref('')

// 拉取目录 JSON
async function fetchList() {
  loadingList.value = true
  errorMsg.value = ''
  try {
    const url = `${props.baseUrl}/${activeTab.value}/`
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) throw new Error(`请求失败: HTTP ${res.status}`)
    const data = await res.json()
    // 过滤掉 "../" 目录项，可按需保留子目录
    fileList.value = Array.isArray(data)
      ? data.filter(item => item.name !== '../')
      : []
  } catch (e) {
    errorMsg.value = e.message || '加载目录失败'
    fileList.value = []
  } finally {
    loadingList.value = false
  }
}

// 切换分类
function switchTab(key) {
  if (uploading.value) return
  activeTab.value = key
  pendingFiles.value = []
  fetchList()
}

// 选择文件
function triggerSelect() {
  fileInputRef.value?.click()
}

function onFileChange(e) {
  addFiles(Array.from(e.target.files || []))
  e.target.value = '' // 允许重复选同一文件
}

// 拖拽
function onDragOver(e) {
  e.preventDefault()
  isDragging.value = true
}
function onDragLeave() {
  isDragging.value = false
}
function onDrop(e) {
  e.preventDefault()
  isDragging.value = false
  addFiles(Array.from(e.dataTransfer.files || []))
}

// 加入待上传列表（简单按当前 tab 过滤）
function addFiles(files) {
  const filtered = files.filter(file => {
    if (activeTab.value === 'images') {
      return file.type.startsWith('image/')
    }
    // ftp 分类允许非图片或所有二进制文件
    return true
  })

  if (filtered.length < files.length) {
    errorMsg.value = '图片分类下仅允许上传图片文件，已自动忽略非图片文件'
  } else {
    errorMsg.value = ''
  }

  const names = new Set(pendingFiles.value.map(f => f.name))
  filtered.forEach(file => {
    if (!names.has(file.name)) {
      pendingFiles.value.push(file)
      names.add(file.name)
    }
  })
}

function removePending(index) {
  pendingFiles.value.splice(index, 1)
}

// 使用 XHR 上传单个文件，支持进度回调
function putFile(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    const url = `${props.baseUrl}/${activeTab.value}/${encodeURIComponent(file.name)}`
    xhr.open('PUT', url, true)

    xhr.upload.onprogress = e => {
      if (e.lengthComputable) {
        onProgress(Math.round((e.loaded / e.total) * 100))
      }
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100)
        resolve()
      } else {
        reject(new Error(`HTTP ${xhr.status}`))
      }
    }
    xhr.onerror = () => reject(new Error('网络错误'))
    xhr.send(file)
  })
}

// 批量上传
async function startUpload() {
  if (!pendingFiles.value.length || uploading.value) return
  uploading.value = true
  errorMsg.value = ''

  const failed = []
  for (const file of pendingFiles.value) {
    file.progress = 0
    file.status = 'uploading'
    try {
      await putFile(file, p => {
        file.progress = p
      })
      file.status = 'done'
    } catch (e) {
      file.status = 'error'
      file.error = e.message
      failed.push(file.name)
    }
  }

  uploading.value = false
  // 清理成功项
  pendingFiles.value = pendingFiles.value.filter(f => f.status === 'error')

  if (failed.length) {
    errorMsg.value = `部分文件上传失败: ${failed.join(', ')}`
  }

  await fetchList()
}

// 格式化
function formatSize(bytes) {
  if (!bytes || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  let i = 0
  let size = bytes
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024
    i++
  }
  return `${size.toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

function formatTime(str) {
  if (!str) return '-'
  const d = new Date(str)
  if (Number.isNaN(d.getTime())) return str
  return d.toLocaleString('zh-CN', { hour12: false })
}

function isImage(name) {
  return /\.(png|jpe?g|gif|webp|svg|bmp|ico)$/i.test(name)
}

function getFileUrl(name) {
  return `${props.baseUrl}/${activeTab.value}/${encodeURIComponent(name)}`
}

onMounted(fetchList)
</script>

<template>
  <div class="fm-wrap">
    <!-- 分类切换 -->
    <div class="fm-tabs">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        class="fm-tab"
        :class="{ active: activeTab === tab.key }"
        :disabled="uploading"
        @click="switchTab(tab.key)"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- 上传区域 -->
    <div
      class="fm-dropzone"
      :class="{ dragging: isDragging }"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop="onDrop"
    >
      <p class="fm-drop-title">
        {{ activeTab === 'images' ? '上传图片到 /images/' : '上传文档 / 软件到 /ftp/' }}
      </p>
      <p class="fm-drop-sub">将文件拖拽到此处，或点击下方按钮选择</p>

      <button class="fm-btn fm-btn-primary" :disabled="uploading" @click="triggerSelect">
        选择文件
      </button>

      <input
        ref="fileInputRef"
        type="file"
        multiple
        :accept="currentTab.accept"
        class="fm-hidden-input"
        @change="onFileChange"
      />
    </div>

    <!-- 待上传列表 -->
    <div v-if="pendingFiles.length" class="fm-pending">
      <div class="fm-pending-header">
        <span>待上传文件（{{ pendingFiles.length }}）</span>
        <button
          class="fm-btn fm-btn-primary"
          :disabled="uploading"
          @click="startUpload"
        >
          {{ uploading ? '上传中...' : '开始上传' }}
        </button>
      </div>

      <ul class="fm-pending-list">
        <li v-for="(file, idx) in pendingFiles" :key="file.name" class="fm-pending-item">
          <div class="fm-file-name" :title="file.name">{{ file.name }}</div>
          <div class="fm-file-size">{{ formatSize(file.size) }}</div>
          <div class="fm-file-state">
            <span v-if="file.status === 'uploading'">{{ file.progress }}%</span>
            <span v-else-if="file.status === 'error'" class="error">失败</span>
            <span v-else class="ready">待上传</span>
          </div>
          <button
            v-if="!uploading"
            class="fm-remove"
            @click="removePending(idx)"
          >
            移除
          </button>
        </li>
      </ul>
    </div>

    <p v-if="errorMsg" class="fm-error">{{ errorMsg }}</p>

    <!-- 底部资源列表 -->
    <div class="fm-table-section">
      <div class="fm-table-header">
        <h3>当前目录：/{{ activeTab }}/</h3>
        <button class="fm-btn fm-btn-secondary" :disabled="loadingList" @click="fetchList">
          {{ loadingList ? '刷新中...' : '刷新列表' }}
        </button>
      </div>

      <div class="fm-table-wrap">
        <table class="fm-table">
          <thead>
            <tr>
              <th>名称</th>
              <th style="width: 120px;">类型</th>
              <th style="width: 120px;">大小</th>
              <th style="width: 190px;">修改时间</th>
              <th style="width: 100px;">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="loadingList">
              <td colspan="5" class="fm-empty">加载中...</td>
            </tr>
            <tr v-else-if="!fileList.length">
              <td colspan="5" class="fm-empty">暂无文件</td>
            </tr>
            <tr v-for="item in fileList" :key="item.name">
              <td>
                <div class="fm-name-cell">
                  <img
                    v-if="activeTab === 'images' && isImage(item.name)"
                    :src="getFileUrl(item.name)"
                    class="fm-thumb"
                    alt=""
                  />
                  <span>{{ item.name }}</span>
                </div>
              </td>
              <td>{{ item.type === 'directory' ? '目录' : '文件' }}</td>
              <td>{{ item.type === 'directory' ? '-' : formatSize(item.size) }}</td>
              <td>{{ formatTime(item.mtime) }}</td>
              <td>
                <a
                  v-if="item.type !== 'directory'"
                  :href="getFileUrl(item.name)"
                  target="_blank"
                  rel="noopener"
                  class="fm-link"
                >
                  {{ isImage(item.name) ? '查看' : '下载' }}
                </a>
                <span v-else>-</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped>
.fm-wrap {
  margin: 24px 0;
  color: var(--c-text, #2c3e50);
}

.fm-tabs {
  display: flex;
  gap: 10px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.fm-tab {
  padding: 8px 16px;
  border-radius: 8px;
  border: 1px solid rgba(60, 60, 60, 0.15);
  background: var(--c-bg-light, #f5f7fa);
  cursor: pointer;
  font-size: 14px;
  transition: all 0.2s;
}
.fm-tab.active {
  background: #3eaf7c;
  color: #fff;
  border-color: #3eaf7c;
}

.fm-dropzone {
  border: 2px dashed rgba(62, 175, 124, 0.45);
  border-radius: 12px;
  padding: 28px 20px;
  text-align: center;
  background: rgba(62, 175, 124, 0.04);
  transition: all 0.2s;
}
.fm-dropzone.dragging {
  border-color: #3eaf7c;
  background: rgba(62, 175, 124, 0.12);
}
.fm-drop-title {
  margin: 0 0 6px;
  font-weight: 600;
  font-size: 16px;
}
.fm-drop-sub {
  margin: 0 0 16px;
  font-size: 13px;
  color: var(--c-text-lighter, #6a737d);
}

.fm-hidden-input {
  display: none;
}

.fm-btn {
  border: none;
  border-radius: 6px;
  padding: 8px 18px;
  font-size: 14px;
  cursor: pointer;
  transition: opacity 0.2s;
}
.fm-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.fm-btn-primary {
  background: #3eaf7c;
  color: #fff;
}
.fm-btn-primary:hover:not(:disabled) {
  background: #2c9f6e;
}
.fm-btn-secondary {
  background: var(--c-bg-light, #f0f2f5);
  color: var(--c-text, #2c3e50);
  border: 1px solid rgba(60, 60, 60, 0.15);
}

.fm-pending {
  margin-top: 18px;
  border: 1px solid rgba(60, 60, 60, 0.1);
  border-radius: 10px;
  overflow: hidden;
}
.fm-pending-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 14px;
  background: var(--c-bg-light, #f5f7fa);
  font-weight: 600;
}
.fm-pending-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.fm-pending-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 14px;
  border-top: 1px solid rgba(60, 60, 60, 0.06);
  font-size: 13px;
}
.fm-file-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fm-file-size {
  width: 80px;
  text-align: right;
  color: var(--c-text-lighter, #6a737d);
}
.fm-file-state {
  width: 60px;
  text-align: right;
}
.fm-file-state .error {
  color: #e74c3c;
}
.fm-file-state .ready {
  color: #3eaf7c;
}
.fm-remove {
  background: transparent;
  border: none;
  color: #e74c3c;
  cursor: pointer;
  font-size: 12px;
}

.fm-error {
  margin: 12px 0;
  color: #e74c3c;
  font-size: 13px;
}

.fm-table-section {
  margin-top: 24px;
}
.fm-table-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.fm-table-header h3 {
  margin: 0;
  font-size: 16px;
}
.fm-table-wrap {
  overflow-x: auto;
  border: 1px solid rgba(60, 60, 60, 0.1);
  border-radius: 10px;
}
.fm-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.fm-table th,
.fm-table td {
  padding: 10px 12px;
  border-bottom: 1px solid rgba(60, 60, 60, 0.08);
  text-align: left;
}
.fm-table th {
  background: var(--c-bg-light, #f5f7fa);
  font-weight: 600;
}
.fm-table tr:last-child td {
  border-bottom: none;
}
.fm-empty {
  text-align: center !important;
  color: var(--c-text-lighter, #6a737d);
  padding: 24px !important;
}
.fm-name-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
.fm-thumb {
  width: 32px;
  height: 32px;
  object-fit: cover;
  border-radius: 4px;
  border: 1px solid rgba(60, 60, 60, 0.12);
  flex-shrink: 0;
}
.fm-link {
  color: #3eaf7c;
  text-decoration: none;
}
.fm-link:hover {
  text-decoration: underline;
}

/* 暗色适配 */
html.dark .fm-tab,
html.dark .fm-btn-secondary,
html.dark .fm-pending,
html.dark .fm-table-wrap {
  border-color: rgba(255, 255, 255, 0.12);
}
html.dark .fm-pending-header,
html.dark .fm-table th {
  background: rgba(255, 255, 255, 0.05);
}
</style>