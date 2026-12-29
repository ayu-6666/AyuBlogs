<script setup>
import { reactive, watch } from 'vue'
import { useRouter, useRoute } from 'vuepress/client'
import { getHttpErrorInfo } from './httpErrors.js'

const props = defineProps({
  code: { type: Number, default: undefined },
  title: { type: String, default: '' },
  desc: { type: String, default: '' },
})

const router = useRouter()
const route = useRoute()

const errorState = reactive(getHttpErrorInfo(404))

const resolveCode = () => {
  if (props.code !== undefined) return props.code
  if (route.query?.code !== undefined) return route.query.code
  return 404
}

const updateError = (code, overrides = {}) => {
  const next = getHttpErrorInfo(code, overrides)
  Object.assign(errorState, next)
}

watch(
  [() => props.code, () => props.title, () => props.desc, () => route.query?.code],
  () => {
    const code = resolveCode()
    // 404 且未传自定义文案时，保留你原本的个性化提示
    const isDefault404 = Number(code) === 404 && !props.title && !props.desc
    updateError(code, {
      title: isDefault404 ? '页面走丢了！' : props.title,
      desc: isDefault404
        ? '如果你迷失了方向，那就相信伟大的主神，请求我们伟大的神明给我们指引新的方向！'
        : props.desc,
    })
  },
  { immediate: true }
)

// 返回首页
const goHome = () => {
  router.push('/')
}

// 返回上一页；没有历史记录时兜底回首页（加 typeof window 兼容 SSR 预渲染）
const goBack = () => {
  if (typeof window !== 'undefined' && window.history.length > 1) {
    router.back()
  } else {
    router.push('/')
  }
}

defineExpose({ updateError, errorState })
</script>

<template>
  <div class="nf-wrapper">
    <div class="nf-card">
	  <div class="nf-code">{{ errorState.code }}</div>
      <h1 class="nf-title">{{ errorState.title }}</h1>
      <p class="nf-desc">
        {{ errorState.desc }}
      </p>

      <div class="nf-actions">
        <button class="nf-btn nf-btn-primary" @click="goHome">
          <svg class="nf-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M3 10.5L12 3l9 7.5" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M5 9.5V21h14V9.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          返回首页
        </button>

        <button class="nf-btn nf-btn-secondary" @click="goBack">
          <svg class="nf-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M19 12H5" stroke-linecap="round"/>
            <path d="M12 19l-7-7 7-7" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          返回上一页
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.nf-wrapper {
  min-height: 75vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  box-sizing: border-box;
}

.nf-card {
  width: 100%;
  max-width: 560px;
  text-align: center;
  padding: 48px 32px;
  border-radius: 16px;
  background: var(--c-bg, #ffffff);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.06);
  border: 1px solid rgba(60, 60, 60, 0.08);
}

.nf-code {
  font-size: 96px;
  font-weight: 800;
  line-height: 1;
  letter-spacing: 4px;
  background: linear-gradient(135deg, #3eaf7c 0%, #2c9f6e 60%, #1f7a54 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  user-select: none;
}

.nf-title {
  margin: 18px 0 10px;
  font-size: 26px;
  font-weight: 700;
  color: var(--c-text, #2c3e50);
}

.nf-desc {
  margin: 0 auto;
  max-width: 420px;
  font-size: 15px;
  line-height: 1.7;
  color: var(--c-text-lighter, #6a737d);
}

.nf-actions {
  margin-top: 32px;
  display: flex;
  justify-content: center;
  gap: 14px;
  flex-wrap: wrap;
}

.nf-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 22px;
  font-size: 15px;
  font-weight: 500;
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.2s ease;
  border: 1px solid transparent;
  outline: none;
}

.nf-btn:active {
  transform: scale(0.97);
}

.nf-btn-primary {
  color: #fff;
  background: #3eaf7c;
  box-shadow: 0 6px 16px rgba(62, 175, 124, 0.28);
}

.nf-btn-primary:hover {
  background: #2c9f6e;
  transform: translateY(-1px);
  box-shadow: 0 8px 20px rgba(62, 175, 124, 0.36);
}

.nf-btn-secondary {
  color: var(--c-text, #2c3e50);
  background: var(--c-bg-light, #f5f7fa);
  border-color: rgba(60, 60, 60, 0.15);
}

.nf-btn-secondary:hover {
  color: #3eaf7c;
  border-color: #3eaf7c;
  background: rgba(62, 175, 124, 0.06);
  transform: translateY(-1px);
}

.nf-icon {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

/* 暗色模式适配 */
html.dark .nf-card {
  background: #1e1e20;
  border-color: rgba(255, 255, 255, 0.08);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
}

html.dark .nf-btn-secondary {
  background: rgba(255, 255, 255, 0.06);
  color: #e5e7eb;
  border-color: rgba(255, 255, 255, 0.12);
}

@media (max-width: 480px) {
  .nf-card {
    padding: 36px 20px;
  }
  .nf-code {
    font-size: 72px;
  }
  .nf-title {
    font-size: 22px;
  }
  .nf-btn {
    width: 100%;
  }
}
</style>