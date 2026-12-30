import { defineClientConfig } from 'vuepress/client'
import NotFound from './layouts/NotFound.vue'
import FileManager from './components/FileManager.vue'
import LoginPage from './components/LoginPage.vue'
import AiChatPanel from './components/AiChatPanel.vue'
import { authConfig, isAuthenticated } from './auth.js'
import './styles/index.scss'

export default defineClientConfig({
  layouts: {
    NotFound
  },
  enhance({ app, router, siteData }) {
	app.component('FileManager', FileManager);
	app.component('LoginPage', LoginPage);
	app.component('AiChatPanel', AiChatPanel);
	if (typeof window === 'undefined') return

	// 路由守卫：拦截未登录/过期访问 /ftp/
	router.beforeEach((to, from, next) => {
	  const isFtpPath =
		to.path === '/UploadServer' ||
		to.path.startsWith('/UploadServer/') ||
		to.path.includes('/UploadServer')

	  if (isFtpPath && !isAuthenticated()) {
		next({
		  path: authConfig.loginPath || '/login',
		  query: {
			redirect: to.fullPath,
			expired: '1',
		  },
		})
		return
	  }

	  next()
	})
  },
  setup() {},
})