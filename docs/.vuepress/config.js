import { viteBundler } from '@vuepress/bundler-vite'
import { defaultTheme } from '@vuepress/theme-default'
import { defineUserConfig } from 'vuepress'

const base = process.env.DOCS_BASE || '/AyuBlogs/'

export default defineUserConfig({
  base,
  lang: 'zh-CN',
  title: '阿羽云笔记',
  description: '记录技术、生活与成长。',
  head: [
    ['link', { rel: 'icon', href: `${base}favicon.ico` }],
  ],
  bundler: viteBundler({
    // 这些包的 client 入口会以裸导入方式引用 vuepress/client（内部使用 @internal/* 虚拟模块），
    // 若在 SSR 构建中被外部化，Node 运行时无法解析 @internal/routes，导致渲染阶段报错。
    viteOptions: {
      ssr: {
        noExternal: [
          '@vuepress/theme-helper',
        ],
      },
    },
  }),
  theme: defaultTheme({
    socialLinks: [
      {
        icon: 'github',
        link: 'https://github.com/ayu-6666/AyuBlogs',
        ariaLabel: 'AyuBlogs GitHub 仓库',
      },
    ],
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
        {text: 'Dotnet软件开发', 
          items: [
            { text: '上位机开发', link: '/plc/' },
            { text: 'donet文章', link: '/donet/' },
            { text: 'Java 全栈知识体系', link: 'https://www.pdai.tech/' },
            { text: 'mysql服务管理器', link: 'http://www.yiyangyu.top:8089' },
            { text: 'Gitea代码托管服务', link: 'http://www.yiyangyu.top:3000' },
            { text: '文件f分享服务', link: 'http://www.yiyangyu.top:40157' },
            { text: 'FileBrower文件服务', link: 'http://www.yiyangyu.top:40071' },
            { text: 'Linux运维面板', link: 'http://www.yiyangyu.top:22513/index' },
            { text: 'RabbitMQ服务', link: 'http://www.yiyangyu.top:15672' },
            { text: 'jenkins服务', link: 'http://www.yiyangyu.top:8080' },
            { text: 'ES搜索引擎', link: 'http://www.yiyangyu.top:9200' },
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
            { text: 'OpenCV官网', link: 'https://www.opencv.org.cn/' },
            { text: 'OpenCV 中文文档', link: 'https://www.bookstack.cn/read/opencv-doc-zh-4.0/README.md' },
            { text: '51HALCON', link: 'https://www.51halcon.com/' }
          ]
        },
        {
          text: 'Cplus开发',
          items: [
            { text: 'Qt 快速入门系列教程', link: 'http://shouce.jb51.net/qt-beginning/' },
            { text: 'QTCN', link: 'http://www.qtcn.org/bbs/i.php' },
            { text: 'Qt教程，Qt5编程入门教程', link: 'http://c.biancheng.net/view/3851.html' },
            { text: 'Qt开源社区', link: 'https://www.qter.org/' }
          ]
        },
        {
          text: 'AI-导航工具箱',
          items: [
            { text: '技术导航', link: '/navs/' },
            { text: 'AI导航', link: 'https://toolsdar.com/ai' },
            { text: 'AI 导航站 | 收录了国内外2000+优质AI工具', link: 'https://www.naviai.cn' },
            { text: '深度AI导航 | 国内外AI工具导航大全', link: 'https://www.deepdhai.com' },
            { text: 'AIGC导航|AI工具导航|AI人工智能导航|找AI工具', link: 'https://www.aigc.cn' },
            { text: 'AI工具导航大全 - AI工具集汇集', link: 'https://www.aigc.cn/favorites/aiwebnav' },
            { text: 'AI导航 | 500+ AI工具导航大全', link: 'https://justdoai.cn' },
            { text: 'AI导航 - 优设AI导航 - 专业AIGC网站导航', link: 'https://hao.uisdc.com/ai' },
            { text: 'AI导航 | TabXX 钛波斯', link: 'https://tabxx.com' },
            { text: '幕连AI导航 - AI人工智能导航网站', link: 'https://letsview.cn/ai-tools' },
            { text: 'AI中文工具导航 -', link: 'https://www.aigc.cn/favorites/chinese-toolsnav' },
            { text: 'AINav.net - 一个属于AI人的导航网站', link: 'https://www.ainav.net' },
            { text: 'AI之家 | AI工具导航_专业AI人工智能网站导航', link: 'https://www.aizj.cc' },
            { text: 'ai导航-飞猪ai导航', link: 'https://feizhuke.com/' },
            { text: 'AI集合网 - 人工智能领域资源集合网站', link: 'https://www.ai-collection.cn/' },
            { text: 'AI - 八千网址导航', link: 'https://www.8kmm.com/type/ai' },
            { text: 'Powered by ChatGPT AI', link: 'https://b.jimmylv.cn/' },
            { text: 'AI导航猫', link: 'https://www.h1z1tmc.com/' },
            { text: '盒子图片导航', link: 'https://c.aalib.net/tool/image/' },
            { text: '小白工具箱', link: 'https://www.ooopn.com/' },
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
              { text: 'cxy-AI服务', link: 'http://ai.yscxy.net/#/chat/1002' },
              { text: 'newstop-AI服务', link: 'http://chat.newstop.asia/#/chat' },
              { text: '3K-AI服务', link: 'https://kkk.mygpt.bid/' },
              { text: '120云服务', link: 'https://chat.0.bnu120.space/' },
              { text: 'voice-AI服务', link: 'https://chatgpt.0voice.com/' },
              { text: 'Ai Dog服务', link: 'https://kjshsh.com/' },
              { text: 'ABK-AI服务', link: 'https://chat.aibeke.cn/' },
              { text: 'HYY-AI服务', link: 'https://ai.haiyangyuan.com.cn' },
              { text: 'EgBot-AI服务', link: 'https://ai.haiyangyuan.com.cn/' },
              { text: 'gptkok-AI服务', link: 'https://gptkok.com/zh' },
              { text: 'Zchat-AI服务', link: 'https://chat.scorpii.net/' },
              { text: '博弈AI服务', link: 'https://ai.bo-e.com/' },
              { text: 'SixAI服务', link: 'https://ai.6ix.com/' },
              { text: 'Chat Bot服务', link: 'https://chat.julianwl.com/' },
              { text: '小鱼智能服务', link: 'https://ai.yiios.com/' },
              { text: '自定义GPT KEY', link: 'https://noisevip.cn/chat/' },
              { text: '小莓用AI', link: 'https://ai.usesless.com/chat/1002' },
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
