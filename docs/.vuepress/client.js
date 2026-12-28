import { defineClientConfig } from 'vuepress/client'
import NotFound from './layouts/NotFound.vue'
import FileManager from './components/FileManager.vue'
import './styles/index.scss'

export default defineClientConfig({
  layouts: {
    NotFound,
  },
  enhance({ app, router, siteData }) {
	  app.component('FileManager', FileManager)
  },
  setup() {},
})