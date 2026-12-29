<script setup>
    import { ref, onMounted, computed } from 'vue'
    import { useRouter, useRoute } from 'vuepress/client'
    import {
      authConfig,
      createAuthData,
      getValidAuth,
      saveAuth,
      clearAuth,
      verifyCredentials,
    } from '../auth.js'
    
    const router = useRouter()
    const route = useRoute()
    const username = ref('')
    const password = ref('')
    const showPassword = ref(false)
    const loading = ref(false)
    const errorMsg = ref('')
    const currentAuth = ref(null)
    
    // const isDev = import.meta.env.DEV
	const isDev = false
    const isLoggedIn = computed(() => Boolean(currentAuth.value))
    
    onMounted(() => {
      currentAuth.value = getValidAuth()
    
      if (route.query.expired === '1' && !currentAuth.value) {
        errorMsg.value = '登录已超过 1 天，请重新登录'
      }
    })
    
    async function handleLogin() {
      errorMsg.value = ''
    
      const user = username.value.trim()
      const pass = password.value
    
      if (!user) {
        errorMsg.value = '请输入用户名'
        return
      }
      if (!pass) {
        errorMsg.value = '请输入密码'
        return
      }
    
      loading.value = true
      try {
        await new Promise((r) => setTimeout(r, 300))
    
        if (!verifyCredentials(user, pass)) {
          throw new Error('用户名或密码错误')
        }
    
        const authData = createAuthData(user)
        saveAuth(authData)
        currentAuth.value = authData
    
        const redirect =
          typeof route.query.redirect === 'string' && route.query.redirect
            ? route.query.redirect
            : authConfig.ftpPath || '/UploadServer'
    
        router.replace(redirect)
      } catch (e) {
        errorMsg.value = e.message || '登录失败，请重试'
      } finally {
        loading.value = false
      }
    }
    
    function goHome() {
      router.push('/')
    }
    
    function goFtp() {
      router.push(authConfig.ftpPath || '/UploadServer')
    }
    
    function logout() {
      clearAuth()
      currentAuth.value = null
      username.value = ''
      password.value = ''
      errorMsg.value = ''
    }
    
    function formatExpire(ts) {
      if (!ts) return '-'
      return new Date(ts).toLocaleString('zh-CN', { hour12: false })
    }
</script>

<template>
  <div class="login-wrapper">
    <div class="bg-blob blob-1"></div>
    <div class="bg-blob blob-2"></div>

    <div class="login-card">
      <div class="brand">
        <div class="brand-logo">Ayu</div>
        <h1 class="brand-title">阿羽云笔记 · 文件中心</h1>
        <p class="brand-sub">登录后可访问 文件服务器中的 文档与图片资源</p>
      </div>

      <div v-if="isLoggedIn" class="logged-box">
        <p class="logged-tip">
          已登录：<strong>{{ currentAuth.username }}</strong>
        </p>
        <p class="expire-tip">
          Token 到期时间：{{ formatExpire(currentAuth.expiresAt) }}
        </p>

        <div class="btn-group">
          <button class="btn btn-primary" @click="goFtp">进入文件服务器</button>
          <button class="btn btn-ghost" @click="logout">退出登录</button>
        </div>

        <button class="btn btn-link" @click="goHome">返回主页</button>
      </div>

      <form v-else class="login-form" @submit.prevent="handleLogin">
        <div class="field">
          <label for="login-user">用户名</label>
          <div class="input-wrap">
            <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" stroke-linecap="round" stroke-linejoin="round"/>
              <circle cx="12" cy="7" r="4" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <input
              id="login-user"
              v-model="username"
              type="text"
              autocomplete="username"
              placeholder="请输入用户名"
              :disabled="loading"
            />
          </div>
        </div>

        <div class="field">
          <label for="login-pass">密码</label>
          <div class="input-wrap">
            <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M7 11V7a5 5 0 0 1 10 0v4" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <input
              id="login-pass"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              autocomplete="current-password"
              placeholder="请输入密码"
              :disabled="loading"
            />
            <button
              type="button"
              class="eye-btn"
              tabindex="-1"
              @click="showPassword = !showPassword"
            >
              {{ showPassword ? '隐藏' : '显示' }}
            </button>
          </div>
        </div>

        <transition name="fade">
          <div v-if="errorMsg" class="error-box">{{ errorMsg }}</div>
        </transition>

        <div class="actions">
          <button type="submit" class="btn btn-primary" :disabled="loading">
            {{ loading ? '登录中...' : '进入文件服务器' }}
          </button>
          <button type="button" class="btn btn-ghost" :disabled="loading" @click="goHome">
            返回主页
          </button>
        </div>

        <p v-if="isDev" class="tip">
          开发环境账号：<code>{{ authConfig.username }}</code> / 密码：
          <code>{{ authConfig.password }}</code>
          <br />
          Token 有效期：{{ Math.round(authConfig.tokenTTL / 3600000) }} 小时
        </p>
      </form>
    </div>
  </div>
</template>

<style scoped>
    .login-wrapper {
      position: relative;
      min-height: 75vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 32px 16px;
      overflow: hidden;
    }
    
    .bg-blob {
      position: absolute;
      border-radius: 50%;
      filter: blur(72px);
      opacity: 0.35;
      pointer-events: none;
      z-index: 0;
    }
    .blob-1 {
      width: 280px;
      height: 280px;
      background: #3eaf7c;
      top: -60px;
      left: -40px;
    }
    .blob-2 {
      width: 260px;
      height: 260px;
      background: #4f9cf9;
      bottom: -60px;
      right: -30px;
    }
    
    .login-card {
      position: relative;
      z-index: 1;
      width: 100%;
      max-width: 420px;
      padding: 36px 32px 30px;
      border-radius: 18px;
      background: var(--c-bg, #ffffff);
      border: 1px solid rgba(60, 60, 60, 0.08);
      box-shadow: 0 18px 48px rgba(0, 0, 0, 0.08);
    }
    
    .brand {
      text-align: center;
      margin-bottom: 26px;
    }
    .brand-logo {
      width: 54px;
      height: 54px;
      margin: 0 auto 12px;
      border-radius: 14px;
      background: linear-gradient(135deg, #3eaf7c, #2c8f65);
      color: #fff;
      font-weight: 800;
      font-size: 18px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 8px 20px rgba(62, 175, 124, 0.35);
    }
    .brand-title {
      margin: 0;
      font-size: 20px;
      font-weight: 700;
      color: var(--c-text, #2c3e50);
    }
    .brand-sub {
      margin: 6px 0 0;
      font-size: 13px;
      color: var(--c-text-lighter, #6a737d);
    }
    
    .field {
      margin-bottom: 16px;
    }
    .field label {
      display: block;
      margin-bottom: 6px;
      font-size: 13px;
      font-weight: 600;
      color: var(--c-text, #2c3e50);
    }
    .input-wrap {
      position: relative;
      display: flex;
      align-items: center;
    }
    .input-icon {
      position: absolute;
      left: 12px;
      width: 18px;
      height: 18px;
      color: #8b949e;
      pointer-events: none;
    }
    .input-wrap input {
      width: 100%;
      height: 42px;
      padding: 0 70px 0 38px;
      border-radius: 10px;
      border: 1px solid rgba(60, 60, 60, 0.16);
      background: var(--c-bg-light, #f7f8fa);
      color: var(--c-text, #2c3e50);
      font-size: 14px;
      outline: none;
      transition: border-color 0.2s, box-shadow 0.2s, background 0.2s;
      box-sizing: border-box;
    }
    .input-wrap input:focus {
      border-color: #3eaf7c;
      background: var(--c-bg, #fff);
      box-shadow: 0 0 0 3px rgba(62, 175, 124, 0.15);
    }
    .eye-btn {
      position: absolute;
      right: 8px;
      border: none;
      background: transparent;
      color: #6a737d;
      font-size: 12px;
      cursor: pointer;
      padding: 4px 8px;
      border-radius: 6px;
    }
    .eye-btn:hover {
      color: #3eaf7c;
    }
    
    .error-box {
      margin-bottom: 14px;
      padding: 9px 12px;
      border-radius: 8px;
      font-size: 13px;
      color: #c0392b;
      background: rgba(231, 76, 60, 0.1);
      border: 1px solid rgba(231, 76, 60, 0.22);
    }
    
    .actions {
      display: flex;
      gap: 12px;
      margin-top: 8px;
    }
    .btn {
      height: 42px;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      border: none;
      transition: all 0.2s;
      flex: 1;
    }
    .btn:disabled {
      opacity: 0.65;
      cursor: not-allowed;
    }
    .btn-primary {
      color: #fff;
      background: linear-gradient(135deg, #3eaf7c, #2c9f6e);
      box-shadow: 0 6px 16px rgba(62, 175, 124, 0.28);
    }
    .btn-primary:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 8px 20px rgba(62, 175, 124, 0.36);
    }
    .btn-ghost {
      background: var(--c-bg-light, #f5f7fa);
      color: var(--c-text, #2c3e50);
      border: 1px solid rgba(60, 60, 60, 0.15);
    }
    .btn-ghost:hover:not(:disabled) {
      color: #3eaf7c;
      border-color: #3eaf7c;
    }
    
    .tip {
      margin: 16px 0 0;
      text-align: center;
      font-size: 12px;
      line-height: 1.7;
      color: var(--c-text-lighter, #6a737d);
    }
    .tip code {
      background: rgba(62, 175, 124, 0.1);
      color: #2c9f6e;
      padding: 1px 5px;
      border-radius: 4px;
    }
    
    .logged-box {
      text-align: center;
      color: var(--c-text, #2c3e50);
    }
    .logged-tip {
      margin: 0 0 6px;
      font-size: 15px;
    }
    .expire-tip {
      margin: 0 0 16px;
      font-size: 12px;
      color: var(--c-text-lighter, #6a737d);
    }
    .btn-group {
      display: flex;
      gap: 12px;
      margin: 16px 0 10px;
    }
    .btn-link {
      width: 100%;
      height: 36px;
      background: transparent;
      color: var(--c-text-lighter, #6a737d);
      font-size: 13px;
    }
    .btn-link:hover {
      color: #3eaf7c;
    }
    
    .fade-enter-active,
    .fade-leave-active {
      transition: opacity 0.18s ease;
    }
    .fade-enter-from,
    .fade-leave-to {
      opacity: 0;
    }
    
    html.dark .login-card {
      background: #1e1e20;
      border-color: rgba(255, 255, 255, 0.08);
      box-shadow: 0 18px 48px rgba(0, 0, 0, 0.45);
    }
    html.dark .input-wrap input {
      background: rgba(255, 255, 255, 0.05);
      border-color: rgba(255, 255, 255, 0.12);
      color: #e5e7eb;
    }
    html.dark .btn-ghost {
      background: rgba(255, 255, 255, 0.06);
      color: #e5e7eb;
      border-color: rgba(255, 255, 255, 0.14);
    }
</style>