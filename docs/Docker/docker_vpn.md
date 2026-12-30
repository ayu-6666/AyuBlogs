# VPN常用服务

> 基于docker compose搭建vpn服务，实现翻墙 分别以WireGuard、OpenVPN，Xray -ui，Xray-core方式实现， 以及 手机端或PC端接入使用

# 1、工程结构设计与规划

四套服务按子目录隔离，各自维护独立卷与端口/网段，避免冲突：

```
/opt/vpn-stack/
├── wireguard/
│   ├── docker-compose.yml
│   └── config/              # 映射 /config（含 peer_*.png / peer_*.conf）
├── openvpn/
│   ├── docker-compose.yml
│   ├── data/                # 映射 /etc/openvpn
│   └── clients/             # 导出 .ovpn 客户端配置
├── 3x-ui/
│   ├── docker-compose.yml
│   ├── db/                  # 映射 /etc/x-ui
│   └── cert/                # 映射 /root/cert
└── xray-core/
    ├── docker-compose.yml
    ├── cert/                # WS+TLS 证书目录
    ├── config-reality/
    │   └── config.json
    └── config-ws-tls/
        └── config.json
```

| **服务**          | **协议** | **宿主机端口**   | **内部网段**    | **暴露策略**             |
| ----------------- | -------- | ---------------- | --------------- | ------------------------ |
| WireGuard         | UDP      | `51820`          | `10.13.13.0/24` | 公网放行                 |
| OpenVPN           | UDP      | `1194`           | `10.8.0.0/24`   | 公网放行                 |
| 3X-UI 面板        | TCP      | `127.0.0.1:2053` | —               | 仅本机反代或 SSH 隧道    |
| 3X-UI 入站        | TCP/UDP  | `24443`          | —               | 按需放行                 |
| Xray-core Reality | TCP      | `28443`          | —               | 公网放行                 |
| Xray-core WS+TLS  | TCP      | `29443`          | —               | 公网放行（或改本机反代） |

# 2、Docker Compose 配置

## 2.1. WireGuard 服务

### 2.1.1 概述

> ​      WireGuard 是一种现代 VPN 协议，也是 Linux 内核中的 VPN 实现。它通过加密隧道把设备加入同一个虚拟网络，常用于远程访问内网、服务器互联和异地组网。`wg-easy` 只是 WireGuard 的 Web 管理面板，底层仍然是原生 WireGuard。适合低延迟、移动网络切换频繁的场景，采用 `linuxserver/wireguard` 镜像自动生成客户端配置与二维码
>
> 它的配置非常精简，核心内容主要是：

- 本机私钥；
- 对端公钥；
- 虚拟 IP；
- 服务端地址和端口；
- 允许走隧道的网段。



### 2.1.2 编排脚本

> -  /opt/vpn-stack/wireguard/docker-compose.yml

```
services:
  wireguard:
    image: lscr.io/linuxserver/wireguard:latest
    container_name: wireguard
    cap_add:
      - NET_ADMIN
      - SYS_MODULE
    environment:
      - PUID=1000
      - PGID=1000
      - TZ=Asia/Shanghai
      - SERVERURL=你的公网IP或域名
      - SERVERPORT=51820
      - PEERS=phone,pc
      - PEERDNS=1.1.1.1
      - INTERNAL_SUBNET=10.13.13.0
    volumes:
      - ./wg-config:/config
      - /lib/modules:/lib/modules:ro
    ports:
      - "51820:51820/udp"
    sysctls:
      - net.ipv4.conf.all.src_valid_mark=1
    restart: unless-stopped
```



### 2.1.3 测试验证

- 启动与验证
>
> 1. 执行 `docker compose up -d`。
> 2. 确认日志出现 `peer` 生成提示及接口启动状态（`docker compose logs -f wireguard`）。
>
- 手机端 / PC 端接入
>
> - **手机端（iOS / Android）**：安装 **WireGuard** App，扫描 `./wg-config/peer_phone/peer_phone.png` 二维码即可连接。
> - **PC 端（Windows / macOS / Linux）**：安装 **WireGuard** 客户端，导入 `./wg-config/peer_pc/peer_pc.conf` 后启用隧道。



## 2.2. OpenVPN服务

### 2.2.1 概述

> OpenVPN 是一个成熟的开源 SSL/TLS VPN 方案，主要用于建立加密的远程访问隧道。适合需要兼容老旧客户端或 TCP/UDP 灵活切换的企业/内网接入场景，采用 `kylemanna/openvpn` 镜像。它可以运行在 Linux、Windows、macOS、Android、iOS 等平台。OpenVPN Access Server 则是带 Web 管理界面的商业 / 开源混合版本。
> 
> 它支持：

- TCP 和 UDP；
- 证书认证；
- 用户名密码认证；
- 客户端配置文件；
- 路由、桥接和 NAT；
- 企业级访问控制。



### 2.2.2 编排脚本

> 编排脚本`/opt/vpn-stack/openvpn/docker-compose.yml`

```yml
services:
  openvpn:
    image: kylemanna/openvpn:latest
    container_name: ovpn-server
    cap_add:
      - NET_ADMIN
    ports:
      - "1194:1194/udp"
    volumes:
      - ./data:/etc/openvpn
      - ./clients:/clients
    restart: unless-stopped
```



### 2.2.3 测试验证

- 初始化与启动（首次必做）

> 1. 生成服务端配置（替换为你自己的公网地址）：
>
>    ```shell
>    docker compose run --rm openvpn ovpn_genconfig -u udp://你的公网IP或域名
>    ```
>
> 2. 初始化 PKI 证书库（按提示设置 CA 密码）：
>
>    ```shell
>    docker compose run --rm openvpn ovpn_initpki
>    ```
>
> 3. 生成客户端证书（例如 `client1`，`nopass` 表示免密导出）：
>
>    ```shell
>    docker compose run --rm openvpn easyrsa build-client-full client1 nopass
>    docker compose run --rm openvpn ovpn_getclient client1 > ./client1.ovpn
>    ```
>
> 4. 启动服务：`docker compose up -d`。

- 手机端 / PC 端接入

> 安装 **OpenVPN Connect**，导入生成的 `client1.ovpn` 文件并连接

## 2.3. 3X-UI服务

### 2.3.1 概述

> `x-ui` 和 `3x-ui` 是 Xray-core 的 Web 管理面板。它们把原本需要手写的 Xray JSON 配置，变成网页表单操作。
>
> 面板通常提供：
>
> - 创建和管理入站节点；
> - 管理用户、UUID、密码和端口；
> - 流量统计、到期时间、IP 限制；
> - 生成分享链接、二维码和订阅地址；
> - 查看在线用户和系统状态；
> - 申请、导入和续签 SSL 证书；
> - 配置路由、传输方式和 Xray 模板；
> - 备份、恢复和多节点管理。

### 2.3.2 编排脚本

> `/opt/vpn-stack/3x-ui/docker-compose.yml`

```
services:
  x-ui:
    image: ghcr.io/mhsanaei/3x-ui:latest
    container_name: xui-panel
    volumes:
      - ./db:/etc/x-ui/
      - ./cert:/root/cert/
    environment:
      - XRAY_VMESS_AEAD_FORCED=false
      - X_UI_ENABLE_FAIL2BAN=true
    ports:
      - "127.0.0.1:2053:2053"
      - "24443:24443"
    restart: unless-stopped
```



### 2.3.3 配置入队信息
- 启动与面板初始化
> 1. 执行 `docker compose up -d`。
> 2. 在浏览器打开 `http://你的公网IP:20530`（默认端口与路径视镜像版本而定，首次登录后立即修改管理员账号密码与面板端口）。
> 3. 在面板 **入站列表（Inbounds）** 中添加协议节点并保存。
> 4. 在面板 **客户端** 中添加客户列表


### 2.3.4 测试验证
- 手机端 / PC 端接入
> 1. **手机端**：在面板中点击节点二维码，使用 **v2rayNG**（Android）或 **Shadowrocket / Streisand**（iOS）扫码导入。
>
> 2. **PC 端**：复制节点分享链接或订阅地址，导入 **v2rayN** 或 **Nekoray / sing-box** 客户端后开启系统代理或 TUN 模式。



## 2.4. Xray-core服务

### 2.4.1 概述

> Xray-core 是一个代理内核，负责接收客户端连接、解析协议、执行路由规则并转发流量。
>
> 它支持多种协议，例如：
>
> - VLESS；
> - VMess；
> - Trojan；
> - Shadowsocks；
> - SOCKS；
> - HTTP；
> - WireGuard；
> - Hysteria2；
> - TUIC 等。
>
> 它还支持 TLS、WebSocket、gRPC、QUIC、REALITY 等传输方式。
>
> 需要注意：Xray-core 本身主要是一个运行内核，不是完整的用户管理系统。它通常通过 JSON 配置文件启动，或者由 x-ui、3x-ui 等面板生成配置。



### 2.4.2 编排脚本

> 基本json配置来配置协议类型， 本文同时以reality 和WS + TLS协议实现
>
> `/opt/vpn-stack/xray-core/docker-compose.yml`

```
services:
  xray-reality:
    image: ghcr.io/xtls/xray-core:latest
    container_name: xray-reality
    command: ["run", "-c", "/etc/xray/config.json"]
    volumes:
      - ./config-reality/config.json:/etc/xray/config.json:ro
    ports:
      - "28443:28443"
    restart: unless-stopped

  xray-ws-tls:
    image: ghcr.io/xtls/xray-core:latest
    container_name: xray-ws-tls
    command: ["run", "-c", "/etc/xray/config.json"]
    volumes:
      - ./config-ws-tls/config.json:/etc/xray/config.json:ro
      - ./cert:/etc/xray/cert:ro
    ports:
      - "29443:29443"
    restart: unless-stopped
```



### 2.4.3 配置协议

####  2.4.3.1. VLESS + Reality协议

> ​    Reality 不需要服务端自备证书，而是借用真实网站的 TLS 握手特征（`dest` 与 `serverNames` 必须匹配），适合直连公网端口的场景。
>
> `/opt/vpn-stack/xray-core/config-reality/config.json`

```
{
  "log": { "loglevel": "warning" },
  "inbounds": [
    {
      "tag": "vless-reality-in",
      "listen": "0.0.0.0",
      "port": 28443,
      "protocol": "vless",
      "settings": {
        "clients": [
          { "id": "替换为你的-UUID", "flow": "xtls-rprx-vision" }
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
          "serverNames": ["www.microsoft.com", "microsoft.com"],
          "privateKey": "替换为xray-x25519生成的PrivateKey",
          "shortIds": ["0123456789abcdef"]
        }
      },
      "sniffing": {
        "enabled": true,
        "destOverride": ["http", "tls", "quic"]
      }
    }
  ],
  "outbounds": [
    { "tag": "direct", "protocol": "freedom" },
    { "tag": "block", "protocol": "blackhole" }
  ],
  "routing": {
    "domainStrategy": "AsIs",
    "rules": [
      { "type": "field", "ip": ["geoip:private"], "outboundTag": "block" }
    ]
  }
}
```

**客户端核心参数（Reality）**

- **协议 / 流控**：`VLESS` / `xtls-rprx-vision`
- **端口 / 传输**：`28443` / `tcp`
- **SNI / 指纹**：`[www.microsoft.com](https://www.microsoft.com)` / `chrome`（或 `firefox` / `safari`）
- **PublicKey**：填 `xray x25519` 输出的公钥（注意不是服务端 `config.json` 里的 `privateKey`）
- **ShortId**：`0123456789abcdef`



#### 2.4.3.2. VLESS + WS + TLS协议

> WS + TLS 适合需要走 CDN 或配合前置 Nginx/反向代理分流的场景。下面给出 **Xray-core 直接挂载证书** 的完整版本；若由宿主机 Nginx 终止 TLS，则把 `security` 改为 `"none"`、监听 `127.0.0.1` 即可。
>
> `/opt/vpn-stack/xray-core/config-ws-tls/config.json`

```
{
  "log": { "loglevel": "warning" },
  "inbounds": [
    {
      "tag": "vless-ws-tls-in",
      "listen": "0.0.0.0",
      "port": 29443,
      "protocol": "vless",
      "settings": {
        "clients": [
          { "id": "替换为你的-UUID" }
        ],
        "decryption": "none"
      },
      "streamSettings": {
        "network": "ws",
        "security": "tls",
        "tlsSettings": {
          "serverName": "你的域名.example.com",
          "certificates": [
            {
              "certificateFile": "/etc/xray/cert/fullchain.pem",
              "keyFile": "/etc/xray/cert/privkey.pem"
            }
          ]
        },
        "wsSettings": {
          "path": "/ray-ws",
          "headers": { "Host": "你的域名.example.com" }
        }
      },
      "sniffing": {
        "enabled": true,
        "destOverride": ["http", "tls", "quic"]
      }
    }
  ],
  "outbounds": [
    { "tag": "direct", "protocol": "freedom" },
    { "tag": "block", "protocol": "blackhole" }
  ],
  "routing": {
    "domainStrategy": "AsIs",
    "rules": [
      { "type": "field", "ip": ["geoip:private"], "outboundTag": "block" }
    ]
  }
}
```



#### 2.4.3.3 VLESS + Xhttp + tls协议

> 证书与域名准备
>
> - **`ws + tls` 和 `xhttp + tls`** 需要一个指向服务器公网 IP 的域名，并为该域名签发 TLS 证书（可用 `acme.sh` 或 `certbot` 获取）。证书文件放在 `./certs/` 下，容器内挂载路径为 `/etc/xray/certs/`。
> - **`raw + reality`** **不需要**自己的域名和证书，但需要准备一个用于“借用” TLS 握手的真实大站域名（如 `www.microsoft.com:443`），要求服务器能正常访问该目标站点的 443 端口。

- 执行脚本

```bash
# 1. 生成 VLESS 用户 UUID
UUID=$(cat /proc/sys/kernel/random/uuid)
echo "UUID=$UUID"

# 2. 生成 Reality 的 X25519 密钥对
docker run --rm ghcr.io/xtls/xray-core:latest x25519
# 输出中分别记录 PrivateKey 和 PublicKey，客户端只用 PublicKey

# 3. 生成 Reality 的 shortId（8 字节十六进制）
SHORT_ID=$(openssl rand -hex 8)
echo "SHORT_ID=$SHORT_ID"

# 4. 为 WS 和 XHTTP 生成各自的路径（建议使用随机字符串）
WS_PATH="/ws-$(openssl rand -hex 4)"
XHTTP_PATH="/xhttp-$(openssl rand -hex 4)"
echo "WS_PATH=$WS_PATH"
echo "XHTTP_PATH=$XHTTP_PATH"
```



- 编排

> 使用官方 `ghcr.io/xtls/xray-core:latest` 镜像，通过挂载 `config.json` 启动，三个入站分别监听 **8443（XHTTP+TLS）**、**8444（WS+TLS）**、**443（Raw+Reality）**。

```yml
services:
  xray:
    image: ghcr.io/xtls/xray-core:latest
    container_name: xray
    restart: unless-stopped
    network_mode: host          # 直接使用宿主机网络，避免端口映射遗漏
    volumes:
      - ./config:/etc/xray
      - ./certs:/etc/xray/certs
      - ./logs:/var/log/xray
    command: ["xray", "run", "-config", "/etc/xray/config.json"]
```

> docker compose up -d
> docker logs xray --tail 50



-  Xray 服务端配置（`config/config.json`）

> 三种协议放在同一个 `inbounds` 数组中，共用同一个 UUID 和出口。**请把 `<UUID>`、`<PRIVATE_KEY>`、`<SHORT_ID>`、`<WS_PATH>`、`<XHTTP_PATH>`、`<YOUR_DOMAIN>` 替换为你实际生成的值**

```json
{
  "log": {
    "loglevel": "warning",
    "access": "/var/log/xray/access.log",
    "error": "/var/log/xray/error.log"
  },
  "inbounds": [
    {
      "tag": "vless-xhttp-tls",
      "listen": "0.0.0.0",
      "port": 8443,
      "protocol": "vless",
      "settings": {
        "clients": [
          {
            "id": "<UUID>",
            "flow": ""
          }
        ],
        "decryption": "none"
      },
      "streamSettings": {
        "network": "xhttp",
        "security": "tls",
        "tlsSettings": {
          "certificates": [
            {
              "certificateFile": "/etc/xray/certs/fullchain.pem",
              "keyFile": "/etc/xray/certs/privkey.pem"
            }
          ],
          "alpn": ["h2", "http/1.1"]
        },
        "xhttpSettings": {
          "path": "<XHTTP_PATH>",
          "mode": "auto"
        }
      }
    },
    {
      "tag": "vless-ws-tls",
      "listen": "0.0.0.0",
      "port": 8444,
      "protocol": "vless",
      "settings": {
        "clients": [
          {
            "id": "<UUID>",
            "flow": ""
          }
        ],
        "decryption": "none"
      },
      "streamSettings": {
        "network": "ws",
        "security": "tls",
        "tlsSettings": {
          "certificates": [
            {
              "certificateFile": "/etc/xray/certs/fullchain.pem",
              "keyFile": "/etc/xray/certs/privkey.pem"
            }
          ]
        },
        "wsSettings": {
          "path": "<WS_PATH>"
        }
      }
    },
    {
      "tag": "vless-raw-reality",
      "listen": "0.0.0.0",
      "port": 443,
      "protocol": "vless",
      "settings": {
        "clients": [
          {
            "id": "<UUID>",
            "flow": "xtls-rprx-vision"
          }
        ],
        "decryption": "none"
      },
      "streamSettings": {
        "network": "raw",
        "security": "reality",
        "realitySettings": {
          "dest": "www.microsoft.com:443",
          "serverNames": ["www.microsoft.com"],
          "privateKey": "<PRIVATE_KEY>",
          "shortIds": ["<SHORT_ID>"]
        }
      }
    }
  ],
  "outbounds": [
    {
      "protocol": "freedom",
      "tag": "direct"
    },
    {
      "protocol": "blackhole",
      "tag": "block"
    }
  ],
  "routing": {
    "rules": [
      {
        "type": "field",
        "ip": ["geoip:private"],
        "outboundTag": "block"
      }
    ]
  }
}
```



- VLESS 链接生成脚本

> 启动后，从日志或手动拼接客户端链接。下面是一个辅助脚本 `gen-links.sh`，把之前生成的变量填进去即可输出三条 `vless://` 链接。

```sh
#!/usr/bin/env bash
set -euo pipefail

# ====== 按实际值修改 ======
UUID="<UUID>"
SERVER_IP="<你的服务器公网IP或域名>"
WS_PATH="<WS_PATH>"
XHTTP_PATH="<XHTTP_PATH>"
REALITY_PUBLIC_KEY="<PUBLIC_KEY>"   # 注意是公钥，不是私钥
SHORT_ID="<SHORT_ID>"
REALITY_SNI="www.microsoft.com"
DOMAIN="<YOUR_DOMAIN>"              # WS 和 XHTTP 的证书域名
# ==========================

echo "=== XHTTP + TLS ==="
echo "vless://${UUID}@${SERVER_IP}:8443?type=xhttp&security=tls&sni=${DOMAIN}&path=${XHTTP_PATH}&mode=auto#XHTTP-TLS"
echo

echo "=== WS + TLS ==="
echo "vless://${UUID}@${SERVER_IP}:8444?type=ws&security=tls&sni=${DOMAIN}&path=${WS_PATH}#WS-TLS"
echo

echo "=== Raw + Reality ==="
echo "vless://${UUID}@${SERVER_IP}:443?type=raw&security=reality&sni=${REALITY_SNI}&fp=chrome&pbk=${REALITY_PUBLIC_KEY}&sid=${SHORT_ID}&flow=xtls-rprx-vision#RAW-REALITY"
```

**关键配置说明**

- **XHTTP 的 `mode`**：`auto` 是推荐值，客户端和服务端保持一致即可；`xhttpSettings` 中的 `path` 必须两端完全相同。
- **WS 的 `path`**：客户端和服务端必须一致，且建议使用不易猜测的随机路径，不要使用 `/ray` 之类的默认值。
- **Reality 的 `flow`**：客户端必须填写 `xtls-rprx-vision`，否则 Reality 的 XTLS 加速不会生效。
- **Reality 的 `dest` / `serverNames`**：`dest` 是服务端实际去握手的真实站点；`serverNames` 是客户端可以使用的 SNI 列表，客户端的 `serverName` 必须出现在这个列表中。
- **Xray 新版本中 `raw` 与旧 `tcp`**：`network: "raw"` 是较新的写法，旧配置里可能看到 `tcp`，含义相同，不要因为字段名不同而误判。







### 2.4.4 测试验证

生成密钥与上线校验步骤

>**1.生成 UUID 与 Reality 密钥对：**容器内执行。
>
>用 Xray 镜像自带工具生成客户端 UUID、Reality 私钥/公钥和 `shortId`。
>
>*Verification:* 终端能看到 `uuid`、`Private key`、`Public key` 三组输出，且未报错。
>
>**2.校验 config.json 语法：**配置预检。
>
>在启动或重载前执行 `xray run -test -c /etc/xray/config.json`（或通过 `docker compose run --rm xray-core xray -test -c /etc/xray/config.json`）。
>
>*Verification:* 返回 `Configuration OK.`。
>
>**3.放行端口并导入测试：**防火墙与客户端。
>
>放行 `28443/tcp`（Reality）或 `29443/tcp`（WS+TLS），在 v2rayNG / Shadowrocket / v2rayN / sing-box 中填入对应参数并测试连通。
>
>*Verification:* 客户端延迟测试通过且容器日志无持续 `rejected` / TLS 握手失败报错



# 3、功能差异性

| 对比项     | WireGuard          | OpenVPN         | Xray-core                  | 3x-ui/x-ui               |
| :--------- | :----------------- | :-------------- | :------------------------- | :----------------------- |
| 本质       | 内核 VPN 协议      | SSL/TLS VPN     | 代理内核                   | Xray 管理面板            |
| 工作层级   | 网络层             | 网络层 / 隧道层 | 应用层代理为主             | 管理界面                 |
| 主要用途   | 内网组网、远程访问 | 企业远程接入    | 多协议代理和分流           | 管理 Xray 节点和用户     |
| 性能       | 高                 | 中等            | 取决于协议和配置           | 不直接承担转发           |
| 配置难度   | 低                 | 中高            | 高                         | 中低                     |
| 用户管理   | 需 wg-easy 等组件  | 原生支持较完善  | 需面板或自行开发           | 面板原生支持             |
| 流量限制   | 需额外组件         | 可结合认证系统  | 需面板或规则               | 支持                     |
| 订阅链接   | 通常不支持         | 通常不支持      | 支持                       | 支持                     |
| 协议数量   | 主要是 WireGuard   | 主要是 OpenVPN  | 很多                       | 管理 Xray 支持的协议     |
| 内网访问   | 很适合             | 很适合          | 需要额外路由配置           | 取决于 Xray 配置         |
| 企业审计   | 较弱               | 较强            | 取决于日志和面板           | 有基础统计，企业审计有限 |
| 典型客户端 | WireGuard          | OpenVPN Connect | v2rayNG、Hiddify、Clash 等 | 不直接作为客户端         |



# 4、初始化与客户端接入要点

- **WireGuard**：`docker compose up -d` 后，手机扫码 `./config/peer_phone/peer_phone.png`，PC 导入 `./config/peer_pc/peer_pc.conf`。
- **OpenVPN**：先执行 `ovpn_genconfig -u udp://你的公网IP或域名 -s 10.8.0.0/24`、`ovpn_initpki`、`easyrsa build-client-full client1 nopass` 与 `ovpn_getclient client1 > ./clients/client1.ovpn`，再 `docker compose up -d`，客户端用 **OpenVPN Connect** 导入。
- **3X-UI**：启动后通过本机反代或 SSH 隧道访问 `2053` 配置 `24443` 入站；手机用 **v2rayNG / Shadowrocket / Streisand**，PC 用 **v2rayN / sing-box**。
- **Xray-core**：先用 `xray -test -c /etc/xray/config.json` 校验配置再启动；客户端按 `UUID`、`flow`（Reality 用 `xtls-rprx-vision`）、`PublicKey`、`shortId` 或 `WS path / TLS` 手工填入。
- **同机排障**：开启 `net.ipv4.ip_forward=1`，放行 `51820/udp`、`1194/udp`、`24443`、`28443`、`29443`；客户端逐条启用，避免多个 TUN 抢路由。