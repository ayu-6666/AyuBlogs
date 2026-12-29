<!-- docs/.vuepress/layouts/ErrorPage.vue -->
<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vuepress/client'

const props = defineProps<{
  code?: number
  title?: string
  desc?: string
}>()

const route = useRoute()

const statusCode = computed(() => {
  if (props.code) return props.code
  const q = Number(route.query.code)
  return Number.isFinite(q) && q > 0 ? q : 404
})

const heading = computed(() => {
  if (props.title) return props.title
  if (statusCode.value >= 500) return '服务暂时不可用'
  if (statusCode.value === 403) return '没有访问权限'
  return '页面不存在'
})

const description = computed(() => {
  if (props.desc) return props.desc
  if (statusCode.value >= 500) return '上游网关或后端服务异常，请稍后再试。'
  if (statusCode.value === 403) return '当前请求被拒绝，请检查权限或登录状态。'
  return '你访问的链接可能已失效或移动。'
})
</script>

<template>
  <main class="vp-error-page">
    <p class="code">{{ statusCode }}</p>
    <h1>{{ heading }}</h1>
    <p class="desc">{{ description }}</p>
    <div class="actions">
      <a href="/AyuBlogs/">返回首页</a>
      <button type="button" @click="history.back()">返回上一页</button>
    </div>
  </main>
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