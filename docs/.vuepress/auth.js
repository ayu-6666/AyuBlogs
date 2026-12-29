// docs/.vuepress/auth.js

const DEFAULT_AUTH_CONFIG = {
  username: 'admin',
  password: 'ty123456',
  tokenTTL: 24 * 60 * 60 * 1000,
  tokenKey: 'ayu_ftp_token',
  loginPath: '/login',
  ftpPath: '/UploadServer',
}

function resolveAuthConfig() {
  let injected = import.meta.env.VITE_AUTH_CONFIG

  // 兼容被序列化成字符串的情况
  if (typeof injected === 'string') {
    try {
      injected = JSON.parse(injected)
    } catch {
      injected = null
    }
  }

  if (
    injected &&
    typeof injected === 'object' &&
    injected.username &&
    injected.password
  ) {
    return { ...DEFAULT_AUTH_CONFIG, ...injected }
  }

  return { ...DEFAULT_AUTH_CONFIG }
}

export const authConfig = resolveAuthConfig()

export function getTokenKey() {
  return authConfig.tokenKey || 'ayu_ftp_token'
}

export function createAuthData(username) {
  const now = Date.now()
  return {
    username,
    token: `ayu-${now}-${Math.random().toString(36).slice(2)}`,
    issuedAt: now,
    expiresAt: now + authConfig.tokenTTL,
  }
}

export function getValidAuth() {
  if (typeof window === 'undefined') return null

  const key = getTokenKey()
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null

    const data = JSON.parse(raw)
    if (!data || !data.token || !data.expiresAt) {
      localStorage.removeItem(key)
      return null
    }

    // 超过 1 天自动失效
    if (Date.now() >= data.expiresAt) {
      localStorage.removeItem(key)
      return null
    }

    return data
  } catch {
    localStorage.removeItem(key)
    return null
  }
}

export function isAuthenticated() {
  return Boolean(getValidAuth())
}

export function saveAuth(authData) {
  if (typeof window === 'undefined') return
  localStorage.setItem(getTokenKey(), JSON.stringify(authData))
}

export function clearAuth() {
  if (typeof window === 'undefined') return
  localStorage.removeItem(getTokenKey())
}

export function verifyCredentials(username, password) {
  return (
    username === authConfig.username &&
    password === authConfig.password
  )
}