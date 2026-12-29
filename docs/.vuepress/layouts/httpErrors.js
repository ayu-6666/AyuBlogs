import httpErrors from './httpErrors.json'

/**
 * 规范化 HTTP 状态码；无效值回退到 defaultCode（默认 404）
 */
export function normalizeStatusCode(code, defaultCode = 404) {
  const num = Number(code)
  if (Number.isInteger(num) && num >= 100 && num <= 599) {
    return num
  }
  return defaultCode
}

/**
 * 根据状态码获取完整错误信息（精确匹配 -> 号段兜底 -> 默认兜底）
 */
export function getHttpErrorInfo(code, overrides = {}) {
  const status = normalizeStatusCode(code)
  const key = String(status)

  let base = httpErrors[key]
  if (!base) {
    if (status >= 500) base = httpErrors.fallback['5xx']
    else if (status >= 400) base = httpErrors.fallback['4xx']
    else base = httpErrors.fallback.default
  }

  return {
    code: status,
    category: base.category,
    title: overrides.title || base.title,
    desc: overrides.desc || base.desc,
    action: overrides.action || base.action,
  }
}

/**
 * 生成可复用的响应式错误状态对象（适合传给组件或 store）
 */
export function createErrorState(code = 404, overrides = {}) {
  return getHttpErrorInfo(code, overrides)
}