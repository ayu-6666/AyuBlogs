<template>
  <section class="ai-chat-shell" aria-label="AI 聊天助手">
    <!-- 顶部栏 -->
    <header class="ai-chat-header">
      <div class="brand">
        <span class="brand-icon">AI</span>
        <span class="brand-title">AI 助手</span>
        <span class="model-badge">{{ config.modelName }}</span>
      </div>
      <div class="actions">
        <button type="button" class="btn-ghost" @click="drawerOpen = true">
          环境变量配置
        </button>
        <button type="button" class="btn-ghost" @click="clearMessages">
          清空对话
        </button>
      </div>
    </header>

    <!-- 消息列表 -->
    <main ref="messageListRef" class="ai-chat-messages">
      <div
        v-for="msg in messages"
        :key="msg.id"
        class="msg-row"
        :class="msg.role"
      >
        <div class="avatar">{{ msg.role === 'user' ? '我' : 'AI' }}</div>

        <div class="msg-column">
          <div class="bubble">
            <div v-if="msg.thinking && !msg.content && !msg.images?.length" class="thinking-row">
              <span>思考中...</span>
              <span class="cursor" />
            </div>

            <template v-else-if="msg.role === 'user' && editingId === msg.id">
              <textarea
                v-model="editingDraft"
                class="edit-textarea"
                rows="3"
                @keydown="handleEditKeydown($event, msg)"
              />
              <div class="edit-actions">
                <button
                  type="button"
                  class="btn-primary btn-sm"
                  :disabled="!canSubmitEdit(msg)"
                  @click="submitEdit(msg)"
                >
                  保存并重发
                </button>
                <button type="button" class="btn-ghost btn-sm" @click="cancelEdit">
                  取消
                </button>
              </div>
            </template>

            <template v-else>
              <div v-if="msg.images && msg.images.length" class="msg-images">
                <img
                  v-for="(img, idx) in msg.images"
                  :key="`${msg.id}-img-${idx}`"
                  :src="img"
                  alt="已发送图片"
                  class="msg-image-item"
                />
              </div>
              <div v-if="msg.content" class="md-body typing-shell" v-html="renderMarkdown(msg.content)" />
              <span v-if="msg.typing" class="cursor inline-cursor" />
            </template>

            <div v-if="msg.error" class="msg-error">{{ msg.error }}</div>
          </div>

          <!-- AI 回复：底部最右侧复制按钮 -->
          <div
            v-if="msg.role === 'assistant' && msg.id !== 'welcome' && msg.content"
            class="msg-toolbar ai-toolbar"
          >
            <button
              type="button"
              class="icon-btn"
              :title="copiedId === msg.id ? '已复制' : '复制内容'"
              @click="copyText(msg.content, msg.id)"
            >
              <svg v-if="copiedId !== msg.id" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8">
                <rect x="9" y="9" width="11" height="11" rx="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              <svg v-else viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M20 6 9 17l-5-5" />
              </svg>
              <span v-if="copiedId === msg.id" class="copied-text">已复制</span>
            </button>
          </div>

          <!-- 用户提问：底部复制 + 编辑图标 -->
          <div v-if="msg.role === 'user'" class="msg-toolbar user-toolbar">
            <button
              type="button"
              class="icon-btn"
              :title="copiedId === msg.id ? '已复制' : '复制提问'"
              :disabled="!msg.content"
              @click="copyText(msg.content, msg.id)"
            >
              <svg v-if="copiedId !== msg.id" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8">
                <rect x="9" y="9" width="11" height="11" rx="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              <svg v-else viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M20 6 9 17l-5-5" />
              </svg>
              <span v-if="copiedId === msg.id" class="copied-text">已复制</span>
            </button>

            <button
              type="button"
              class="icon-btn"
              title="编辑提问"
              :disabled="busy"
              @click="startEdit(msg)"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </main>

    <!-- 底部输入区 -->
    <footer class="ai-chat-footer">
      <div class="composer-card">
        <!-- 待发送图片预览区（独立于 textarea，避免遮挡 placeholder） -->
        <div v-if="pendingImages.length" class="attachment-strip">
          <div
            v-for="(img, idx) in pendingImages"
            :key="img.id"
            class="attachment-item"
          >
            <img :src="img.url" :alt="img.name || `图片 ${idx + 1}`" />
            <button
              type="button"
              class="attachment-remove"
              title="移除图片"
              aria-label="移除图片"
              @click="removePendingImage(idx)"
            >
              ×
            </button>
          </div>
        </div>

        <div class="input-box">
          <input
            ref="fileInputRef"
            type="file"
            accept="image/*"
            multiple
            class="hidden-file-input"
            @change="handleFileSelect"
          />

          <button
            type="button"
            class="upload-plus-btn"
            :disabled="busy || pendingImages.length >= props.maxImages"
            :title="
              pendingImages.length >= props.maxImages
                ? `最多上传 ${props.maxImages} 张图片`
                : `上传图片（最多 ${props.maxImages} 张）`
            "
            aria-label="上传图片"
            @click="triggerFileUpload"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>

          <textarea
            v-model="draft"
            rows="2"
            :disabled="busy"
            placeholder="输入问题，按 Enter 发送，Shift+Enter 换行；支持点击左侧 + 上传或 Ctrl/Cmd+V 粘贴图片..."
            @keydown="handleKeydown"
            @paste="handlePaste"
          />

          <button
            v-if="!busy"
            type="button"
            class="btn-primary"
            :disabled="!canSend"
            @click="sendMessage"
          >
            发送
          </button>
          <button
            v-else
            type="button"
            class="btn-danger"
            @click="stopGeneration"
          >
            停止
          </button>
        </div>
      </div>

      <div v-if="uploadNotice" class="upload-notice">{{ uploadNotice }}</div>
    </footer>

    <!-- 右侧配置抽屉 -->
    <div v-if="drawerOpen" class="drawer-mask" @click.self="drawerOpen = false">
      <aside class="drawer-panel">
        <div class="drawer-head">
          <h3>环境变量配置（本地存储）</h3>
          <button type="button" class="icon-close" @click="drawerOpen = false">×</button>
        </div>

        <label class="field">
          <span>API_KEY</span>
          <div class="secret-row">
            <input
              v-model.trim="draftConfig.apiKey"
              :type="showKey ? 'text' : 'password'"
              placeholder="sk-... 或你的接口密钥"
            />
            <button type="button" class="btn-mini" @click="showKey = !showKey">
              {{ showKey ? '隐藏' : '显示' }}
            </button>
          </div>
        </label>

        <label class="field">
          <span>API_URL（OpenAI 兼容 Chat Completions）</span>
          <input
            v-model.trim="draftConfig.apiUrl"
            type="url"
            placeholder="https://api.openai.com/v1/chat/completions"
          />
        </label>

        <label class="field">
          <span>MODEL_NAME</span>
          <input
            v-model.trim="draftConfig.modelName"
            type="text"
            placeholder="gpt-4o-mini / gemini-2.5-flash / grok-3"
          />
        </label>

        <p class="hint">
          优先级：<code>localStorage</code> &gt; <code>window.__ENV__</code> &gt; 组件默认值。
        </p>

        <div class="drawer-actions">
          <button type="button" class="btn-primary" @click="saveConfig">保存配置</button>
          <button type="button" class="btn-ghost" @click="resetConfig">恢复默认</button>
        </div>
      </aside>
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import MarkdownIt from 'markdown-it'

const props = defineProps({
  storageKey: {
    type: String,
    default: 'vp_ai_chat_config_v1',
  },
  defaultApiUrl: {
    type: String,
    default: 'https://modelservice.jdcloud.com/v1/chat/completions',
  },
  defaultModelName: {
    type: String,
    default: 'DeepSeek-V4-Flash-0731',
  },
  systemPrompt: {
    type: String,
    default: '你是一个严谨、简洁的技术文档助手，请使用 Markdown 输出。',
  },
  typeIntervalMs: {
    type: Number,
    default: 18,
  },
  maxImages: {
    type: Number,
    default: 6,
  },
  maxImageSizeMb: {
    type: Number,
    default: 5,
  },
})

const md = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
})

const drawerOpen = ref(false)
const showKey = ref(false)
const draft = ref('')
const pendingImages = ref([])
const uploadNotice = ref('')
const fileInputRef = ref(null)
const requesting = ref(false)
const typingActive = ref(false)
const messageListRef = ref(null)

const copiedId = ref('')
let copyTimer = null
let noticeTimer = null

const editingId = ref('')
const editingDraft = ref('')

const busy = computed(() => requesting.value || typingActive.value)
const canSend = computed(
  () => !busy.value && (draft.value.trim().length > 0 || pendingImages.value.length > 0)
)

let abortController = null
const typingQueues = new Map()
const finishedIds = new Set()
let rafId = null
let lastTickTime = 0

const getWindowEnv = () => {
  if (typeof window === 'undefined') return {}
  const env = window.__ENV__ || {}
  return {
    apiKey: env.JD_API_KEY || env.OPENAI_API_KEY || '',
    apiUrl: env.JD_API_URL || env.OPENAI_API_URL || '',
    modelName: env.JD_MODEL_NAME || env.OPENAI_MODEL_NAME || '',
  }
}

const buildDefaultConfig = () => {
  const winEnv = getWindowEnv()
  return {
    apiKey: winEnv.apiKey || '',
    apiUrl: winEnv.apiUrl || props.defaultApiUrl,
    modelName: winEnv.modelName || props.defaultModelName,
  }
}

const config = reactive(buildDefaultConfig())
const draftConfig = reactive({ ...config })

const welcomeMessage = () => ({
  id: 'welcome',
  role: 'assistant',
  content:
    '你好！我是你的 AI 助手，支持 **Gpt**，**Deepseek**，**Gemini**,**京东云**等模型接口接入 实现AI聊天功能，渲染、逐字打字机输出与图文提问。请先在右上角「环境变量配置」中填写接口、模型与API_KEY。',
  images: [],
  thinking: false,
  typing: false,
  error: '',
})

const messages = ref([welcomeMessage()])

const setUploadNotice = (text) => {
  uploadNotice.value = text
  if (noticeTimer) clearTimeout(noticeTimer)
  if (text) {
    noticeTimer = setTimeout(() => {
      uploadNotice.value = ''
    }, 3000)
  }
}

const readFileAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('读取图片失败'))
    reader.readAsDataURL(file)
  })

const appendImageFiles = async (imageFiles) => {
  if (!imageFiles.length) return

  const remaining = props.maxImages - pendingImages.value.length
  if (remaining <= 0) {
    setUploadNotice(`最多可同时附加 ${props.maxImages} 张图片`)
    return
  }

  const maxBytes = props.maxImageSizeMb * 1024 * 1024
  let added = 0

  for (const file of imageFiles.slice(0, remaining)) {
    if (!file.type || !file.type.startsWith('image/')) {
      setUploadNotice('仅支持上传图片格式文件')
      continue
    }
    if (file.size > maxBytes) {
      setUploadNotice(`单张图片不能超过 ${props.maxImageSizeMb}MB`)
      continue
    }
    try {
      const url = await readFileAsDataUrl(file)
      pendingImages.value.push({
        id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name || 'image',
        url,
      })
      added += 1
    } catch {
      setUploadNotice('图片解析失败，请重试')
    }
  }

  if (imageFiles.length > remaining && added > 0) {
    setUploadNotice(`已超出上限，仅保留前 ${props.maxImages} 张图片`)
  }
}

const triggerFileUpload = () => {
  if (busy.value) return
  if (pendingImages.value.length >= props.maxImages) {
    setUploadNotice(`最多可同时附加 ${props.maxImages} 张图片`)
    return
  }
  fileInputRef.value?.click()
}

const handleFileSelect = async (e) => {
  const files = Array.from(e.target.files || [])
  e.target.value = ''
  if (!files.length) return
  await appendImageFiles(files)
}

const handlePaste = async (e) => {
  if (busy.value) return
  const items = e.clipboardData?.items
  if (!items || !items.length) return

  const imageFiles = []
  for (const item of items) {
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      const file = item.getAsFile()
      if (file) imageFiles.push(file)
    }
  }

  if (!imageFiles.length) return
  e.preventDefault()
  await appendImageFiles(imageFiles)
}

const removePendingImage = (index) => {
  pendingImages.value.splice(index, 1)
}

const stopRaf = () => {
  if (rafId !== null) {
    cancelAnimationFrame(rafId)
    rafId = null
  }
}

const findMessage = (id) => messages.value.find((m) => m.id === id)

const renderMarkdown = (text) => md.render(text || '')

const scrollToBottom = async () => {
  await nextTick()
  if (messageListRef.value) {
    messageListRef.value.scrollTop = messageListRef.value.scrollHeight
  }
}

const pumpTypewriter = (now) => {
  if (now - lastTickTime >= props.typeIntervalMs) {
    lastTickTime = now

    for (const [id, queue] of typingQueues.entries()) {
      const msg = findMessage(id)
      if (!msg) {
        typingQueues.delete(id)
        finishedIds.delete(id)
        continue
      }

      if (queue.length > 0) {
        msg.thinking = false
        msg.typing = true
        const count = queue.length > 160 ? 4 : queue.length > 60 ? 2 : 1
        msg.content += queue.splice(0, count).join('')
        void scrollToBottom()
      } else if (finishedIds.has(id)) {
        msg.thinking = false
        msg.typing = false
        typingQueues.delete(id)
        finishedIds.delete(id)
      }
    }

    typingActive.value = typingQueues.size > 0
    if (!typingActive.value) {
      stopRaf()
      return
    }
  }

  rafId = requestAnimationFrame(pumpTypewriter)
}

const ensureRaf = () => {
  if (rafId === null) {
    lastTickTime = performance.now()
    rafId = requestAnimationFrame(pumpTypewriter)
  }
}

const enqueueForMessage = (id, text) => {
  if (!text) return
  const queue = typingQueues.get(id) || []
  queue.push(...Array.from(text))
  typingQueues.set(id, queue)
  typingActive.value = true
  ensureRaf()
}

const finishMessageQueue = (id) => {
  finishedIds.add(id)
  if (!typingQueues.has(id)) {
    typingQueues.set(id, [])
  }
  typingActive.value = true
  ensureRaf()
}

const copyText = async (text, id) => {
  if (!text) return
  let ok = false
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      ok = true
    }
  } catch {
    ok = false
  }

  if (!ok && typeof document !== 'undefined') {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    ok = document.execCommand('copy')
    document.body.removeChild(ta)
  }

  if (ok) {
    copiedId.value = id
    if (copyTimer) clearTimeout(copyTimer)
    copyTimer = setTimeout(() => {
      copiedId.value = ''
    }, 1600)
  }
}

const startEdit = (msg) => {
  if (busy.value) return
  editingId.value = msg.id
  editingDraft.value = msg.content || ''
}

const cancelEdit = () => {
  editingId.value = ''
  editingDraft.value = ''
}

const canSubmitEdit = (msg) => {
  const hasImages = Array.isArray(msg.images) && msg.images.length > 0
  return !busy.value && (editingDraft.value.trim().length > 0 || hasImages)
}

const handleEditKeydown = (e, msg) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    submitEdit(msg)
  } else if (e.key === 'Escape') {
    cancelEdit()
  }
}

const submitEdit = async (msg) => {
  if (!canSubmitEdit(msg)) return

  const idx = messages.value.findIndex((m) => m.id === msg.id)
  if (idx === -1) return

  messages.value[idx].content = editingDraft.value.trim()
  messages.value = messages.value.slice(0, idx + 1)
  cancelEdit()
  await requestAssistantReply()
}

onMounted(() => {
  try {
    const raw = localStorage.getItem(props.storageKey)
    if (raw) {
      const parsed = JSON.parse(raw)
      Object.assign(config, buildDefaultConfig(), parsed)
      Object.assign(draftConfig, config)
    }
  } catch {
    // 忽略损坏的本地存储
  }
})

onBeforeUnmount(() => {
  abortController?.abort()
  stopRaf()
  if (copyTimer) clearTimeout(copyTimer)
  if (noticeTimer) clearTimeout(noticeTimer)
})

const saveConfig = () => {
  Object.assign(config, draftConfig)
  try {
    localStorage.setItem(props.storageKey, JSON.stringify(config))
  } catch {
    // 忽略存储配额异常
  }
  drawerOpen.value = false
}

const resetConfig = () => {
  const defaults = buildDefaultConfig()
  defaults.apiKey = ''
  Object.assign(draftConfig, defaults)
}

const stopGeneration = () => {
  abortController?.abort()
  abortController = null
  requesting.value = false
  stopRaf()

  for (const id of typingQueues.keys()) {
    const msg = findMessage(id)
    if (msg) {
      msg.thinking = false
      msg.typing = false
    }
  }
  typingQueues.clear()
  finishedIds.clear()
  typingActive.value = false
}

const clearMessages = () => {
  stopGeneration()
  cancelEdit()
  pendingImages.value = []
  uploadNotice.value = ''
  messages.value = [welcomeMessage()]
}

const handleKeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    sendMessage()
  }
}

const buildPayloadMessages = (assistantId) => {
  const history = messages.value
    .filter((m) => m.id !== 'welcome' && m.id !== assistantId)
    .map((m) => {
      if (m.role === 'user' && Array.isArray(m.images) && m.images.length > 0) {
        const parts = []
        if (m.content) {
          parts.push({ type: 'text', text: m.content })
        }
        for (const url of m.images) {
          parts.push({
            type: 'image_url',
            image_url: { url },
          })
        }
        return { role: 'user', content: parts }
      }
      return { role: m.role, content: m.content || '' }
    })

  return [{ role: 'system', content: props.systemPrompt }, ...history]
}

const requestAssistantReply = async () => {
  if (!config.apiKey || !config.apiUrl || !config.modelName) {
    drawerOpen.value = true
    return
  }

  const assistantId = `a-${Date.now() + 1}`
  const assistantMsg = {
    id: assistantId,
    role: 'assistant',
    content: '',
    images: [],
    thinking: true,
    typing: true,
    error: '',
  }
  messages.value.push(assistantMsg)
  typingQueues.set(assistantId, [])
  finishedIds.delete(assistantId)
  typingActive.value = true
  requesting.value = true
  ensureRaf()
  await scrollToBottom()

  abortController = new AbortController()

  try {
    const payloadMessages = buildPayloadMessages(assistantId)

    const res = await fetch(config.apiUrl, {
      method: 'POST',
      signal: abortController.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.modelName,
        messages: payloadMessages,
        stream: true,
      }),
    })

    if (!res.ok) {
      const errText = await res.text()
      throw new Error(`HTTP ${res.status}: ${errText || res.statusText}`)
    }

    if (!res.body) {
      const data = await res.json()
      const fullText = data?.choices?.[0]?.message?.content || ''
      enqueueForMessage(assistantId, fullText)
      return
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder('utf-8')
    let buffer = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed.startsWith('data:')) continue
        const dataStr = trimmed.slice(5).trim()
        if (dataStr === '[DONE]') break

        try {
          const json = JSON.parse(dataStr)
          const delta = json?.choices?.[0]?.delta?.content || ''
          if (delta) {
            enqueueForMessage(assistantId, delta)
          }
        } catch {
          // 忽略非标准分片行
        }
      }
    }
  } catch (err) {
    if (err?.name !== 'AbortError') {
      assistantMsg.error = err?.message || '请求失败'
    }
    typingQueues.set(assistantId, [])
  } finally {
    requesting.value = false
    abortController = null
    finishMessageQueue(assistantId)
    await scrollToBottom()
  }
}

const sendMessage = async () => {
  const text = draft.value.trim()
  const images = pendingImages.value.map((item) => item.url)
  if ((!text && !images.length) || busy.value) return

  if (!config.apiKey || !config.apiUrl || !config.modelName) {
    drawerOpen.value = true
    return
  }

  draft.value = ''
  pendingImages.value = []
  uploadNotice.value = ''

  messages.value.push({
    id: `u-${Date.now()}`,
    role: 'user',
    content: text,
    images,
  })

  await requestAssistantReply()
}
</script>

<style scoped>
.ai-chat-shell {
  display: flex;
  flex-direction: column;
  height: 76vh;
  min-height: 520px;
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  border-radius: 12px;
  overflow: hidden;
  background: var(--vp-c-bg, #fff);
}

.ai-chat-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--vp-c-divider, #e2e8f0);
}

.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
}

.brand-icon {
  display: inline-grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: #2563eb;
  color: #fff;
  font-size: 12px;
}

.model-badge {
  font-size: 12px;
  font-weight: 500;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--vp-c-bg-soft, #f1f5f9);
}

.actions {
  display: flex;
  gap: 8px;
}

.ai-chat-messages {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  background: var(--vp-c-bg-soft, #f8fafc);
}

.msg-row {
  display: flex;
  gap: 10px;
  align-items: flex-start;
}

.msg-row.user {
  flex-direction: row-reverse;
}

.avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: #2563eb;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
}

.msg-row.user .avatar {
  background: #0f172a;
}

.msg-column {
  display: flex;
  flex-direction: column;
  max-width: 78%;
  min-width: 0;
}

.msg-row.user .msg-column {
  align-items: flex-end;
}

.msg-row.assistant .msg-column {
  align-items: flex-start;
  width: 100%;
}

.bubble {
  max-width: 100%;
  min-width: 0;
  padding: 10px 14px;
  border-radius: 12px;
  background: var(--vp-c-bg, #fff);
  border: 1px solid var(--vp-c-divider, #e2e8f0);
  overflow-wrap: anywhere;
}

.msg-row.user .bubble {
  background: #eef3ff;
  border-color: transparent;
}

.msg-images {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}

.msg-images:last-child {
  margin-bottom: 0;
}

.msg-image-item {
  max-width: 240px;
  max-height: 180px;
  border-radius: 8px;
  object-fit: cover;
  border: 1px solid rgba(15, 23, 42, 0.12);
}

.msg-toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  padding: 0 2px;
}

.ai-toolbar {
  width: 100%;
  justify-content: flex-end;
}

.user-toolbar {
  justify-content: flex-end;
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 6px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #64748b;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.icon-btn:hover:not(:disabled) {
  background: var(--vp-c-bg-elv, #e2e8f0);
  color: #0f172a;
}

.icon-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.copied-text {
  font-size: 12px;
  color: #16a34a;
}

.edit-textarea {
  width: 340px;
  max-width: 100%;
  min-height: 76px;
  resize: vertical;
  border: 1px solid #93c5fd;
  border-radius: 8px;
  padding: 8px 10px;
  font: inherit;
  background: #fff;
  color: #0f172a;
}

.edit-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 8px;
}

.btn-sm {
  padding: 4px 10px;
  font-size: 12px;
}

.typing-shell :deep(p:last-child),
.typing-shell :deep(li:last-child),
.typing-shell :deep(code:last-child) {
  animation: charFadeIn 0.16s ease-out;
}

@keyframes charFadeIn {
  from {
    opacity: 0.35;
    transform: translateY(1px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.md-body :deep(pre) {
  max-width: 100%;
  overflow-x: auto;
  padding: 10px 12px;
  border-radius: 8px;
  background: #0f172a;
  color: #e2e8f0;
}

.thinking-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--vp-c-text-2, #64748b);
  font-size: 14px;
}

.cursor {
  display: inline-block;
  width: 2px;
  height: 1em;
  background: currentColor;
  vertical-align: -0.15em;
  animation: blink 0.9s steps(1, end) infinite;
}

.inline-cursor {
  margin-left: 2px;
}

@keyframes blink {
  0%, 50% { opacity: 1; }
  51%, 100% { opacity: 0; }
}

.msg-error {
  margin-top: 6px;
  color: #dc2626;
  font-size: 12px;
}

.ai-chat-footer {
  padding: 12px 16px;
  border-top: 1px solid var(--vp-c-divider, #e2e8f0);
  background: var(--vp-c-bg, #fff);
}

.composer-card {
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  border-radius: 12px;
  padding: 10px 12px;
  background: var(--vp-c-bg, #fff);
}

.attachment-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  padding-bottom: 10px;
  margin-bottom: 8px;
  border-bottom: 1px dashed var(--vp-c-divider, #e2e8f0);
}

.attachment-item {
  position: relative;
  width: 72px;
  height: 72px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--vp-c-divider, #cbd5e1);
}

.attachment-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.attachment-remove {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  border: none;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.78);
  color: #fff;
  font-size: 13px;
  line-height: 1;
  display: grid;
  place-items: center;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.15s ease, background-color 0.15s ease;
}

.attachment-item:hover .attachment-remove,
.attachment-item:focus-within .attachment-remove {
  opacity: 1;
}

.attachment-remove:hover {
  background: #dc2626;
}

.input-box {
  display: flex;
  gap: 10px;
  align-items: flex-end;
}

.hidden-file-input {
  display: none;
}

.upload-plus-btn {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: 50%;
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  background: var(--vp-c-bg-soft, #f8fafc);
  color: var(--vp-c-text-1, #334155);
  display: grid;
  place-items: center;
  cursor: pointer;
  margin-bottom: 2px;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.upload-plus-btn:hover:not(:disabled) {
  background: #eff6ff;
  border-color: #93c5fd;
  color: #2563eb;
}

.upload-plus-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

textarea {
  flex: 1;
  resize: none;
  border: none;
  outline: none;
  padding: 2px 0;
  font: inherit;
  background: transparent;
  color: inherit;
}

.upload-notice {
  margin-top: 6px;
  font-size: 12px;
  color: #d97706;
}

.btn-primary,
.btn-ghost,
.btn-danger,
.btn-mini {
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  padding: 7px 12px;
  border: 1px solid transparent;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  background: #2563eb;
  color: #fff;
}

.btn-danger {
  background: #dc2626;
  color: #fff;
}

.btn-ghost,
.btn-mini {
  background: var(--vp-c-bg, #fff);
  border-color: var(--vp-c-divider, #cbd5e1);
  color: inherit;
}

.drawer-mask {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(15, 23, 42, 0.35);
  display: flex;
  justify-content: flex-end;
}

.drawer-panel {
  width: min(420px, 92vw);
  height: 100%;
  background: var(--vp-c-bg, #fff);
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: -8px 0 24px rgba(0, 0, 0, 0.12);
}

.drawer-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.icon-close {
  border: none;
  background: transparent;
  font-size: 22px;
  cursor: pointer;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
}

.field input {
  padding: 8px 10px;
  border: 1px solid var(--vp-c-divider, #cbd5e1);
  border-radius: 8px;
  font: inherit;
}

.secret-row {
  display: flex;
  gap: 8px;
}

.secret-row input {
  flex: 1;
}

.hint {
  font-size: 12px;
  color: var(--vp-c-text-2, #64748b);
  margin: 0;
}

.drawer-actions {
  display: flex;
  gap: 10px;
  margin-top: 6px;
}
</style>