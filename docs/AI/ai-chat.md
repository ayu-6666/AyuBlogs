---
sidebar: false
---

# AI聊天功能

> 本文AI聊天功能基于默认京东云AI模型接口接入实现，通过树洞配置接口，模型，key

<ClientOnly>
  <AiChatPanel
    default-api-url="https://modelservice.jdcloud.com/v1/chat/completions"
    default-model-name="DeepSeek-V4.1-Flash-1017"
  />
</ClientOnly>






# 1. 各平台接口与模型对照表

| **平台**         | **常见 MODEL_NAME 示例**                | **API_KEY 获取入口与格式说明**                               | **API_URL（直接填入）**                                      | **备注**                                                     |
| ---------------- | --------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------ | ------------------------------------------------------------ |
| **京东云**       | `DeepSeek-V4-Flash-0731`                | 京东云控制台 → 大模型服务 → API Key 管理                     | `https://modelservice.jdcloud.com/v1/chat/completions`       | 组件默认配置，支持流式输出                                   |
| **OpenAI (GPT)** | `gpt-4o-mini`、`gpt-4o`、`gpt-4.1-mini` | [OpenAI Platform](https://platform.openai.com/api-keys)（通常以 `sk-` 开头） | `https://api.openai.com/v1/chat/completions`                 | 若使用第三方中转，替换 `API_URL` 为中转地址即可              |
| **DeepSeek**     | `deepseek-chat`、`deepseek-reasoner`    | [DeepSeek 开放平台](https://platform.deepseek.com/api_keys)（通常以 `sk-` 开头） | `https://api.deepseek.com/chat/completions`                  | 推理模型可能包含额外的 `reasoning_content` 字段              |
| **Grok (xAI)**   | `grok-3-mini`、`grok-3`                 | [xAI Console](https://console.x.ai/)（通常以 `xai-` 开头）   | `https://api.x.ai/v1/chat/completions`                       | 兼容 OpenAI 协议，注意部分区域/网络需代理                    |
| **Gemini**      | `gemini-2.5-flash`、`gemini-2.5-pro`    | [Google AI Studio](https://aistudio.google.com/apikey)       | `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions` | **必须使用 `/v1beta/openai/chat/completions` 兼容端点**；原生 `generateContent` 接口与当前组件不兼容 |

