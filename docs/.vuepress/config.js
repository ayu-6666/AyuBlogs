import { viteBundler } from '@vuepress/bundler-vite'
import { defaultTheme } from '@vuepress/theme-default'
import { defineUserConfig } from 'vuepress'

export default defineUserConfig({
  base: process.env.DOCS_BASE || '/AyuBlogs/',
  lang: 'zh-CN',
  title: '阿羽云笔记',
  head: [
	['link', { rel: 'icon', href: '/AyuBlogs/favicon.ico' }]
  ],
  description: '记录技术、生活与成长。',
  bundler: viteBundler(),
  theme: defaultTheme({
    repo: 'https://github.com/ayu-6666/AyuBlogs',
    docsDir: 'docs',
    editLink: false,
    lastUpdated: true,
    contributors: false,
	logo: '/favicon.ico', 
    navbar: [
		{ text: '首页', link: '/' },
		{ text: 'WPF上位机', link: '/guide/' },
		{
			text: 'AyuUI框架',
			items: [
				{ text: 'UI控件', link: '/AyuUI/' },
				{ text: '版本', link: '/AyuUI/three' },
				{ text: '消息弹框', link: '/AyuUI/four' }
			]
		},
		{
			text: 'WPF工具',
			items: [
			  { text: '雷达', link: '/WPF/' },
			  { text: '视频剪辑', link: '/WPF/VIdeo' },
			  { text: '微信', link: '/WPF/Weixin' }
			]
		},
		{
			text: '半导体',
			items: [
			  { text: 'MSI文档', link: '/AI/' },
			  { text: 'EXE文档', link: '/AI/one' },
			  { text: 'Version文档', link: '/AI/two' }
			]
		},
		{
			text: 'JAVA学习之路',
			items: [
			  { text: 'MSI文档', link: '/AI/' },
			  { text: 'EXE文档', link: '/AI/one' },
			  { text: 'Version文档', link: '/AI/two' }
			]
		},
		{
			text: 'QT成长之路',
			items: [
			  { text: 'MSI文档', link: '/AI/' },
			  { text: 'EXE文档', link: '/AI/one' },
			  { text: 'Version文档', link: '/AI/two' }
			]
		},
		{ text: '视觉检测', link: '/guide/' },
		{
			text: 'AI',
			items: [
			  { text: 'MSI文档', link: '/AI/' },
			  { text: 'EXE文档', link: '/AI/one' },
			  { text: 'Version文档', link: '/AI/two' }
			]
		},
		{
			text: '博客中心',
			items: [
				{ text: '阿羽云笔记', link: 'https://ayu-6666.github.io/' },
				{ text: 'Twriter', link: 'https://www.x.com/yiyangyu' },
				{ text: 'tiktok', link: 'https://www.tiktok.com/@yiyangyu666' },
				{ text: 'onlyfans', link: 'https://www.onlyfans.com/yiyangyu' },
				{ text: '博客园', link: 'https://www.cnblogs.com/yiyangyu/' },
				{ text: 'Gitee', link: 'https://gitee.com/yiyangyu1314/ayu-blogs' },
				{ text: 'Github 阿羽', link: 'https://github.com/ayu-6666/AyuBlogs' },
				{ text: 'Github 易阳', link: 'https://github.com/yiyang1314' }
			]
		}
    ],
    sidebar: {
      '/AyuUI/': [
        '',     /* /foo/ */
        'three',  /* /foo/one.html */
        'four'   /* /foo/two.html */
      ],
      '/AI/': [
        '',     /* /foo/ */
        'one',  /* /foo/one.html */
        'two'   /* /foo/two.html */
      ],
      '/WPF/': [
        '',      /* /bar/ */
        'VIdeo', /* /bar/three.html */
        'Weixin'   /* /bar/four.html */
      ],

      // fallback
      '/': [
        '',        /* / */
        '/guide/'
      ]
    }
  })
})
