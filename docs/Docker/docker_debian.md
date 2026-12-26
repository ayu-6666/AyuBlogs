# 基于Debian系统搭建VPN服务

>  本次VPN服务搭建是基于Debian + Docker Compose + 3x-ui + v2rayN 实现，通过在云服务器中搭建VPN服务，然后在V2rayN服务中订阅


## 1. 概述

> 在执行命令前，先确认宿主机是否已有旧版 `x-ui` 占用端口（若已安装宿主机版并需要改用容器，先停止原服务或修改端口映射，避免冲突）。

* **SSH 管理端口**：`22/tcp`（按实际修改）
* **3x-ui 面板端口**：`20530/tcp`（建议仅内网/SSH 转发访问，或按需放行）

* **节点监听端口**：`8443/tcp`（`DE-Reality`）

* **证书校验端口**：`80/tcp`（仅在申请/续期证书或排查校验时按需放行）

## 2. Debian 防火墙放行与基础环境

### 2.1 **更新系统并安装基础组件**

```bash
apt update && apt upgrade -y
apt install -y curl wget ca-certificates gnupg ufw socat iproute2
```

*Verification:* 命令以退出码 0 结束，无软件源或锁文件报错。

### 2.2 **配置 UFW 并同步云厂商安全组** 
> 同时在云厂商控制台安全组中放行 `22/tcp`、`20530/tcp`、`8443/tcp`；若需使用 80 端口校验，再补充 `ufw allow 80/tcp`。
> *Verification:* `ufw status` 显示 `Status: active`，且目标 TCP 端口均为 `ALLOW`。

```bash
#开机自重启
systemctl enable --now docker
systemctl status docker
#安装防火墙
apt install ufw -y
ufw enable
ufw allow 22/tcp
ufw allow 20530/tcp
ufw allow 8443/tcp
ufw --force enable
ufw status verbose
```


### 2.3 开放安全组防火墙

> 在云服务控制台界面后 ，配置安全组，手动配置防火墙端口

![image-20261225112811336](/imgs/image-20261225112811336.png)

## 3. 搭建Docker Compose服务

### 3.1 **配置 APT 源并安装 Docker Engine 与 Compose 插件:** 2 分钟.

```bash
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc

echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
  > /etc/apt/sources.list.d/docker.list

apt update
apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
```

*Verification:* `docker --version` 与 `docker compose version` 均正常返回版本号。

### 3.2 **确认端口未被占用:** 30 秒.

```bash
ss -tlnp | grep -E ':(20530|8443)\b' || true

```

*Verification:* 若输出为空说明端口空闲；若被旧服务占用，先停用冲突进程或调整映射端口。

## 4. 搭建VPN后台服务和管理界面

> VPN服务搭建主要包含分两种方式搭建：
>
> - 脚本安装
> - docker componse安装

### 4.1 脚本方式搭建

> 基本配置：
>
> - 配置sqlite数据库 ，选1 
> - 配置端口：20530
> - 配置SSL安全规则： 选2 每次到期自动续费证书
> - 启用服务：y
> - 监听端口：80

```sh
bash <(curl -Ls https://raw.githubusercontent.com/mhsanaei/3x-ui/master/install.sh)
```

![image-20261225110328090](/imgs/image-20261225110328090.png)

- 配置完成后，打开后台界面

> 打开后台界面，配置VPN规则
>
> - 登录3x-ui 后台管理界面
> - 配置入队规则
> - 配置客户端

![image-20261225110755542](/imgs/image-20261225110755542.png)



### 4.2 dockers方式安装

> 基于docker componse安装VPN服务也有两类：
>
> - 无界面的: Xray-core
> - 带后台管理界面的VPN服务：3X-UI, X-UI

简单来说，**Xray-core** 是底层负责网络流量转发和加密的“发动机（核心程序）”**，而 \**3X-ui\** 是帮你在浏览器里可视化管理这个发动机的**“控制面板（Web 界面）”。



#### 4.2.1. Xray-core（核心引擎）

> 它是一个开源的高性能网络代理与流量转发工具（由 V2Ray-core 发展而来，属于 Project X 组织）。

- **主要作用**：在服务器或本地设备上接收、加密/解密、分流和转发网络数据包。
- **核心特点**：支持 VLESS、VMess、Trojan、Shadowsocks 等多种代理协议，以及 **REALITY、XTLS、TLS、gRPC、WebSocket** 等传输与伪装技术。
- **缺点**：原生没有图形界面，所有配置（端口、协议、路由规则、证书等）都需要手写复杂的 JSON 配置文件，并通过命令行启停。

#### 4.2.2. 3X-ui（可视化管理面板）

> 它是一个基于开源项目 `x-ui` 二次开发的 **Web 管理后台**，专门用来托管和控制 **Xray-core**。

- **主要作用**：让你在浏览器里点点鼠标就能完成原本需要手写 JSON 的所有工作。
- **常用功能**：
  - **一键部署节点**：可视化添加 VLESS + REALITY、Trojan 等入站节点，自动生成客户端链接和二维码。
  - **用户与流量管理**：支持多用户管理，可按人限制流量上限、设置到期时间、查看实时上下行网速和在线状态。
  - **内核与配置管理**：内置 Xray-core 管理（支持一键切换/更新内核版本）、SSL 证书自动申请、分流规则配置以及系统状态监控（CPU、内存、硬盘）。



#### 4.2.3. 两者的关系

> 你可以把它们理解为 **“MySQL + phpMyAdmin”** 或者 **“Docker + Portainer”** 的关系：

- 如果你是硬核玩家，可以只装 **Xray-core**，自己写 JSON 配置文件运行（更轻量、占用资源更少）。
- 如果你想省事、方便管理多个节点和监控流量，直接在服务器上装 **3X-ui** 即可（它安装时通常会自动帮你装好 Xray-core）。



### 4.3 3X-UI为docke示例服务

#### 4.3.1 编排文件docker-compose.yaml

> - 基于3X-UI 为示例，变编排compose.yaml

```bash
mkdir -p /opt/3x-ui && cd /opt/3x-ui
cat <<'EOF' > compose.yaml
services:
  3x-ui:
    image: ghcr.io/mhsanaei/3x-ui:latest
    container_name: 3x-ui
    hostname: de-3x-ui
    restart: unless-stopped
    volumes:
      - ./db/:/etc/x-ui/
      - ./cert/:/root/cert/
    environment:
      XRAY_VMESS_AEAD_FORCED: "false"
      XUI_ENABLE_FAIL2BAN: "false"
    ports:
      - "20530:20530"
      - "8443:8443"
    network_mode: bridge
EOF


```

* **启动与登录说明**：`docker compose ps` 应显示 `3x-ui` 为 `Up`；若面板 IP 证书申请失败或未启用有效 TLS，优先通过 SSH 本地端口转发（`ssh -L 20530:127.0.0.1:20530 root@16.5.160.230`）访问后台，并妥善保存生成的用户名、密码与 `WebBasePath`。

#### 43.2 启动服务

```shell
docker compose up -d
docker compose ps
```

> 基本指令

```sh
┌─────────────────────────────────
│  x-ui control menu usages (subcommands):              │
│                                                       │
│  x-ui              - Admin Management Script          │
│  x-ui start        - Start                            │
│  x-ui stop         - Stop                             │
│  x-ui restart      - Restart                          │
│  x-ui status       - Current Status                   │
│  x-ui settings     - Current Settings                 │
│  x-ui enable       - Enable Autostart on OS Startup   │
│  x-ui disable      - Disable Autostart on OS Startup  │
│  x-ui log          - Check logs                       │
│  x-ui banlog       - Check Fail2ban ban logs          │
│  x-ui update       - Update                           │
│  x-ui legacy       - Legacy version                   │
│  x-ui install      - Install                          │
│  x-ui uninstall    - Uninstall                        │
┌─────────────────────────────────
```



### 4.4 Xray-core 为docker示例服务

> 使用 **Docker + Xray-core** 搭建 **VLESS + Vision + REALITY** 协议是目前最稳定、抗封锁能力最强且**无需购买域名、无需配置 SSL 证书**的方案。下面直接给出完整部署步骤以及电脑/手机端连接方式。


####  4.4.1  前置准备

1. **一台境外 VPS**（建议 Ubuntu / Debian / CentOS 系统，且已安装 Docker 和 Docker Compose）。
2. **放行端口**：在 VPS 云厂商控制台（安全组）以及系统防火墙中放行 **TCP 443** 端口（如果 443 被占用，可换成其他端口，如 `8443`）。

#### 4.4.2. 创建工作目录与 `docker-compose.yml`
```shell
mkdir -p /opt/xray && cd /opt/xray
cat << 'EOF' > docker-compose.yml
services:
  xray:
    image: teddysun/xray:latest
    container_name: xray
    restart: always
    network_mode: host
    volumes:
      - ./config.json:/etc/xray/config.json:ro
EOF
```

*验证：* 执行 `ls -la /opt/xray` 能看到 `docker-compose.yml`。



#### 4.4.3. 生成 Xray 必需的密钥与 UUID

> 直接用刚拉取的镜像（或临时容器）生成 **UUID**、**x25519 密钥对** 和 **shortId**：
```shell
# 1. 生成 UUID
docker run --rm teddysun/xray:latest xray uuid

# 2. 生成 REALITY 公钥与私钥 (记下 Private key 和 Public key)
docker run --rm teddysun/xray:latest xray x25519

# 3. 生成一个 8 位随机十六进制 shortId
openssl rand -hex 4
```

*验证：* 终端会分别输出一串 UUID、两行密钥（`Private key` 给服务端，`Public key` 给客户端）以及一串 8 位十六进制字符（如 `6ba85179`）。


#### 4.4.4. 编写 `config.json` 配置文件

将上面生成的 **UUID**、**Private key**、**shortId** 填入下方对应位置，然后执行：
```shell
cat << 'EOF' > /opt/xray/config.json
{
  "log": {
    "loglevel": "warning"
  },
  "inbounds": [
    {
      "listen": "0.0.0.0",
      "port": 443,
      "protocol": "vless",
      "settings": {
        "clients": [
          {
            "id": "替换为你的UUID",
            "flow": "xtls-rprx-vision"
          }
        ],
        "decryption": "none"
      },
      "streamSettings": {
        "network": "tcp",
        "security": "reality",
        "realitySettings": {
          "show": false,
          "dest": "www.microsoft.com:443",
          "xver": 0,
          "serverNames": [
            "www.microsoft.com"
          ],
          "privateKey": "替换为你的PrivateKey",
          "shortIds": [
            "替换为你的shortId"
          ]
        }
      }
    }
  ],
  "outbounds": [
    {
      "protocol": "freedom",
      "tag": "direct"
    }
  ]
}
EOF
```

*说明：`dest` 和 `serverNames` 可使用其他支持 TLS 1.3 的境外大站域名（如 `[www.apple.com](https://www.apple.com)` 或 `[www.amd.com](https://www.amd.com)`），确保与你的 VPS 所在区域网络连通良好。*


#### 4.4.5. 启动 Xray 容器

Bash

```shell
docker compose up -d
```

*验证：* 执行 `docker compose logs --tail 20`，如果没有报错且显示 `Xray ... started`，同时 `ss -tulpn | grep 443` 能看到端口处于监听状态，说明服务端已成功运行。


#### 4.4.6 常见排查

- **真连接延迟显示 `-1`**：
  - 核对服务端 `privateKey` 与客户端 `pbk`（`PublicKey`）是否配对填反。
  - 检查 VPS 防火墙/安全组是否放行了 TCP `443`。
  - 查看容器实时日志：`docker logs -f xray`。
- **多设备共用**：直接在 `config.json` 的 `clients` 数组中多加几组 `id`（UUID）和 `flow`，重启容器 `docker compose restart` 即可为不同手机/电脑分配独立账号。

## 5. 基于3X-UI后台UI界面配置VPN规则

### 5.1 配置DE-Reality 入队规则

> 访问web 地址登录用户密码

![image-20261225110829571](/imgs/image-20261225110829571.png)

* **基础配置**：启用开启；备注 `DE-Reality`；协议 `vless`；禁用 XTLS flow 关闭；端口 `8443`。


* **协议**：解密 `none`、加密 `none`。


* **传输**：`RAW`（TCP 语义），混淆与代理协议开关保持关闭。


* **安全**：`Reality`；uTLS `chrome`；Target/Dest `[www.microsoft.com:443](https://www.microsoft.com:443)`；Server Names `[www.microsoft.com](https://www.microsoft.com)`；生成密钥对与 `Short IDs`。


* **嗅探**：自用分流可保持关闭，点击 **创建**。
*Verification:* 入站列表出现 `DE-Reality`（`vless / TCP / Reality`，端口 `8443`）。



###  5.2 配置客户端

![客户端](/imgs/image-20261225110829571.png)

* 打开 **添加客户端**，在 **基本** 页确认 **关联入站** 为 `DE-Reality` 且已启用。


* 在 **凭据** 页保留自动生成的 `UUID`，将 **Flow** 设为 `xtls-rprx-vision`。


* 点击 **创建**。
*Verification:* 入站列表的“客户端”计数由 `0` 变为 `1`（已启用）。



### 5.3 **导出节点链接**

> 点击 `DE-Reality` 右侧 `⋮` → **导出链接**，复制 `vless://` 链接（初次联调优先单节点导出，排除订阅证书/路径干扰）。
> *Verification:* 剪贴板包含 `vless://`、端口 `8443`、`security=reality` 与 `flow=xtls-rprx-vision`。

![image-20261225111820588](/imgs/image-20261225111820588.png)



## 6. v2rayN 配置和验证

### 6.1 配置VPN服务

> 点击配置项，从剪贴板导入分享连接`Ctrl + V`

![image-20261225111923796](/imgs/image-20261225111923796.png)

1. **导入与激活**：打开 v2rayN 按 `Ctrl + V` 导入 `vless://` 链接；选中 `DE-Reality` 按回车设为活动服务器（手动核对地址 `16.5.160.230`、端口 `8443`、UUID、`xtls-rprx-vision`、`raw`、`reality`）。


2. **分流与系统代理**：底部 **路由** 选 **绕过大陆 (Whitelist)**，**系统代理** 选 **自动配置系统代理**（任务栏图标变红）。

### 6.2 测试VPN代理网速

> **真连接与分流核验**：右键 `DE-Reality` → **测试服务器真连接延迟**（应返回具体毫秒数而非 `-1`）；无痕浏览器访问 `ip138.com` / `cip.cc` 确认国内为本地出口，访问 `google.com` 与 `ip.sb` 确认出口为德国节点。

![image-20261225112253967](/imgs/image-20261225112253967.png)

![image-20261225112306732](/imgs/image-20261225112306732.png)