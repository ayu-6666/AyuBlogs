import { viteBundler } from '@vuepress/bundler-vite'
import { defaultTheme } from '@vuepress/theme-default'
import { fileListPlugin } from 'vuepress-plugin-filelist'
import { defineUserConfig } from 'vuepress'
import fs from 'node:fs'
import path from 'node:path'

const base = process.env.DOCS_BASE || '/AyuBlogs/'

export default defineUserConfig({
  base,
  lang: 'zh-CN',
  title: '阿羽云笔记',
  description: '记录技术、生活与成长。',
  head: [
    ['link', { rel: 'icon', href: `${base}favicon.ico` }]
  ],
  bundler: viteBundler({
    // 这些包的 client 入口会以裸导入方式引用 vuepress/client（内部使用 @internal/* 虚拟模块），
    // 若在 SSR 构建中被外部化，Node 运行时无法解析 @internal/routes，导致渲染阶段报错。
    viteOptions: {
	  server: {
        proxy: {
          '/AyuBlogs/ftp/': {
            target: 'http://www.yiyangyu.top',
            changeOrigin: true,
          },
          '/AyuBlogs/images/': {
            target: 'http://www.yiyangyu.top',
            changeOrigin: true,
          },
        },
      },
	      // ===== 按截图方式通过 import.meta.env 注入登录配置 =====
      define: {
        'import.meta.env.VITE_AUTH_CONFIG': JSON.stringify({
          username: 'admin',
          password: 'ty123456',
          tokenTTL: 24 * 60 * 60 * 1000, // 1 天
          tokenKey: 'ayu_ftp_token',
          loginPath: '/login',
          ftpPath: '/UploadServer',
        }),
      },
      ssr: {
        noExternal: [
          '@vuepress/theme-helper',
        ],
      },
    },
  }),
  plugins: [
    fileListPlugin(), // 注册文件列表插件
  ],
  theme: defaultTheme({
    socialLinks: [
      {
        icon: 'github',
        link: 'https://github.com/ayu-6666',
        ariaLabel: 'AyuBlogs GitHub 仓库',
      },
	  {
        icon: 'github',
        link: 'https://github.com/yiyang1314',
        ariaLabel: '易阳 GitHub 仓库',
      },
	  {
        icon: 'gitee',
        link: 'https://gitee.com/yiyangyu1314/',
        ariaLabel: 'AyuBlogs GitHub 仓库',
      },
    ],
	outline: [1, 3],
    editLink: false,
    lastUpdated: true,
    contributors: true,
    logo: '/favicon.ico', 
    navbar: [
        { text: '首页', link: '/' },
        {
            text: 'AyuUI框架',
            items: [
                { text: 'UI控件', link: '/AyuUI/' },
                { text: '版本', link: '/AyuUI/three' },
                { text: '消息弹框', link: '/AyuUI/four' }
            ]
        },
        {
            text: 'Docker云服务',
            items: [
			  { text: 'Linux常用命令', link: '/Docker/' },
              { text: 'CentOS 8服务', link: '/Docker/docker_centos' },
              { text: 'Ubuntu 服务', link: '/Docker/docker_ubuntu' },
              { text: 'VPN服务（一）', link: '/Docker/docker_debian' },
			  { text: 'VPN服务（二）', link: '/Docker/docker_vpn' },
			  { text: 'MQTT服务', link: '/Docker/docker_mqtt' },
			  { text: '常用docker服务', link: '/Docker/docker_servers' },
			  { text: '京东云', link: 'https://www.jdcloud.com/' },
              { text: '亿佳云', link: 'https://www.ejiay.cn' },
              { text: '云悠', link: 'https://yunyoo.cc/' },
			  { text: '亿速云', link: 'https://www.yisu.com/' },
              { text: '宝贝云', link: 'https://v3ssy.xyz/' },
			  { text: '悍铭', link: 'https://www.hanming.com' },
              { text: '恒创科技', link: 'https://www.henghost.com/' },
            ]
        },
        {
          text: 'Dotnet软件开发', 
          items: [
		    { text: '雷达', link: '/WPF/' },
            { text: '视频剪辑', link: '/WPF/VIdeo' },
            { text: '微信', link: '/WPF/Weixin' },
            { text: '微信即时通讯工具', link: '/AI/' },
            { text: 'AyuUI demo', link: '/AI/two' },
            { text: '云笔记', link: 'http://117.72.44.246:8088/' },
            { text: '地盘', link: 'http://117.72.44.246:8086/' },
            { text: 'WPFDevelopers', link: 'https://gitee.com/WPFDevelopersOrg/WPFDevelopers.git' },
            { text: 'Linux运维', link: 'http://117.72.44.246/yiyangyu' },
            { text: 'Github中文', link: 'https://gitcn.org/collections' },
            { text: 'handycontrol', link: 'https://handyorg.github.io/handycontrol/' },
            { text: 'ES搜索引擎', link: 'http://117.72.44.246:8200' },
            { text: 'RabbitMQ', link: 'http://117.72.44.246:15672' },
            { text: 'GPT AI聊天', link: 'http://117.72.44.246:8804' },
            { text: 'MQTT消息中间件', link: 'https://docs.emqx.com/zh/emqx/latest/deploy/install-open-source.html' },
            { text: 'EF6框架', link: 'https://www.easy-es.cn/' },
            { text: 'SqlSugar框架', link: 'https://www.donet5.com/Home/Doc' },
          ]
        },
        {
          text: 'JAVA知识体系',
          items: [
            { text: 'java研发军团', link: 'https://www.ycbbs.vip/' },
            { text: '站内文章导航', link: 'https://www.wdbyte.com/java-notes/' },
            { text: 'Java 全栈知识体系', link: 'https://www.pdai.tech/' },
            { text: 'JeeWeiXin', link: 'https://jeeweixin.com/' },
            { text: 'JavaGuide(Java面试 + 学习指南)', link: 'https://javaguide.cn/' },
            { text: '廖雪峰的官方网站', link: 'https://www.liaoxuefeng.com/' },
            { text: 'Spring Cloud 中文索引', link: 'http://springcloud.fun/' },
            { text: '方志朋的专栏', link: 'https://www.fangzhipeng.com/' },
            { text: 'HOW2J', link: 'https://how2j.cn/' },
            { text: 'Java程序员进阶之路', link: 'https://tobebetterjavaer.com/' },
            { text: 'Java程序员必读书单', link: 'https://github.com/itwanger/JavaBooks#c-1' },
            { text: 'JustAuth', link: 'https://www.justauth.cn/guide/' },
            { text: 'Easy-Es', link: 'https://www.easy-es.cn/' },
            { text: 'Apache Dubbo', link: 'https://dubbo.apache.org/zh-cn/' },
          ]
        },
        {
          text: '机器视觉开发',
          items: [
		    { text: '工业相机二次开发', link: '/IVision/' },
		    { text: 'Qt 快速入门系列教程', link: 'http://shouce.jb51.net/qt-beginning/' },
            { text: 'QTCN', link: 'http://www.qtcn.org/bbs/i.php' },
            { text: 'Qt教程，Qt5编程入门教程', link: 'http://c.biancheng.net/view/3851.html' },
            { text: 'Qt开源社区', link: 'https://www.qter.org/' },
            { text: 'OpenCV官网', link: 'https://www.opencv.org.cn/' },
            { text: 'OpenCV 中文文档', link: 'https://www.bookstack.cn/read/opencv-doc-zh-4.0/README.md' },
            { text: '51HALCON', link: 'https://www.51halcon.com/' }
          ]
        },
        {
          text: 'AI-导航工具箱',
          items: [
            { text: 'AI导航', link: 'https://toolsdar.com/ai' },
            { text: 'AI 导航站 | 收录了国内外2000+优质AI工具', link: 'https://www.naviai.cn' },
            { text: '深度AI导航 | 国内外AI工具导航大全', link: 'https://www.deepdhai.com' },
            { text: 'AIGC导航|AI工具导航|AI人工智能导航|找AI工具', link: 'https://www.aigc.cn' },
            { text: 'AI工具导航大全 - AI工具集汇集', link: 'https://www.aigc.cn/favorites/aiwebnav' },
            { text: 'AI导航 - 优设AI导航 - 专业AIGC网站导航', link: 'https://hao.uisdc.com/ai' },
            { text: 'AI导航 | TabXX 钛波斯', link: 'https://tabxx.com' },
            { text: '幕连AI导航 - AI人工智能导航网站', link: 'https://letsview.cn/ai-tools' },
            { text: 'AI中文工具导航 -', link: 'https://www.aigc.cn/favorites/chinese-toolsnav' },
            { text: 'AINav.net - 一个属于AI人的导航网站', link: 'https://www.ainav.net' },
            { text: 'ai导航-飞猪ai导航', link: 'https://feizhuke.com/' },
            { text: 'AI - 八千网址导航', link: 'https://www.8kmm.com/type/ai' },
            { text: 'Powered by ChatGPT AI', link: 'https://b.jimmylv.cn/' },
            { text: '盒子部落', link: 'https://www.hezibuluo.com/' },
            { text: 'Reod2Coding', link: 'https://r2coding.com/#/' },
            { text: '程序员宝盒', link: 'https://www.baoboxs.com/#/' },
            { text: 'CXY521程序员', link: 'http://cxy521.com/' },        
            { text: '程序员盒子', link: 'https://www.coderutil.com/' },
            { text: '龙轩实验室', link: 'http://ilxdh.com/' },
            { text: '原创技术博客大联盟', link: 'http://techblog.pub/' },    
          ]
        },
        {
            text: 'ChatGPT服务',
            items: [
              { text: '技术黑客导航', link: 'https://www.jshkw.cn/' },
              { text: '3K-AI服务', link: 'https://kkk.mygpt.bid/' },
              { text: 'gemini服务', link: 'https://gemini.google.com/app?hl=zh-cn&pli=1' },
              { text: 'Aichatos服务', link: 'https://chat18.aichatos96.com/' },
              { text: 'Trae服务', link: 'https://www.trae.cn/agent?utm_source=trae_homepage_sem&utm_medium=solo_web_link' },
              { text: 'Scihub服务', link: 'https://www.sssam.com/tool/scihub/' },
              { text: 'Chat Bot服务', link: 'https://chat.julianwl.com/' },
              { text: '小鱼智能服务', link: 'https://ai.yiios.com/' }
            ]
          },
        {
            text: '博客中心',
            items: [
                { text: '阿羽云笔记', link: 'https://ayu-6666.github.io/' },
                { text: 'Twriter', link: 'https://www.x.com/1558yangyu' },
                { text: 'tiktok', link: 'https://www.tiktok.com/@yiyangyu666' },
                { text: 'onlyfans', link: 'https://www.onlyfans.com/yiyangyu' },
                { text: '博客园', link: 'https://www.cnblogs.com/yiyangyu/' },
                { text: 'Gitee', link: 'https://gitee.com/yiyangyu1314/ayu-blogs' },
                { text: 'Github 阿羽', link: 'https://github.com/ayu-6666' },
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
        '/Docker/',  /* /foo/one.html */
        '/AyuUI/'   /* /foo/two.html */
      ],
	  '/Docker/': [
        '', 
        'docker_centos',
        'docker_ubuntu',
		'docker_debian',
		'docker_vpn',
        'docker_servers',
		'docker_mqtt'
      ],
      '/WPF/': [
        '',      /* /bar/ */
        'VIdeo', /* /bar/three.html */
        'Weixin',   /* /bar/four.html */
		'/AI/' 
      ],
      '/IVision/': [
        '',      /* /bar/ */
        '/Docker/', /* /bar/three.html */
        '/AyuUI/'   /* /bar/four.html */
      ],
      // fallback
      '/': [
        '',        /* / */
        '/guide/'
      ]
    }
  }),
  // 加在这里：与 base / plugins / theme 同级
  async onGenerated(app) {
    const destDir = app.dir.dest()
    const notFoundPath = path.join(destDir, '404.html')
    if (!fs.existsSync(notFoundPath)) return

    const baseHtml = fs.readFileSync(notFoundPath, 'utf8')
    const targets = [
      { file: '404.html', code: 404 },
      { file: '40x.html', code: 401 },
      { file: '50x.html', code: 502 },
      { file: '30x.html', code: 302 }
    ]

    for (const { file, code } of targets) {
      const injected = baseHtml.replace(
        '</head>',
        `<script>window.__DEFAULT_ERROR_CODE__ = ${code};</script></head>`
      )
      fs.writeFileSync(path.join(destDir, file), injected, 'utf8')
    }
  }
})
