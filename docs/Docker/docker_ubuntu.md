# 基于Ubuntu系统搭建docker服务

> 采用**Ubuntu LTS (22.04 / 24.04)** 搭建docker环境和VPN环境，整合了**目录规范、一键初始化脚本、Docker Compose 服务编排（Nginx + 3x-ui）、BBR 加速、1Panel 管理及 V2rayN 连接说明**。

## 一、架构与目录规范

> 所有服务统一存放在 `/opt/cloud-stack/` 目录下，数据全部持久化到宿主机，便于备份和迁移：

```bash
/opt/cloud-stack/
├── .env                        # 全局环境变量（域名、端口等）
├── nginx/                      # Nginx 反向代理（可选，若用 1Panel 的 OpenResty 可跳过）
│   ├── docker-compose.yml
│   ├── conf.d/
│   │   └── proxy.conf          # 反向代理与 HTTPS 配置
│   ├── certs/                  # SSL 证书目录 (fullchain.pem / privkey.pem)
│   └── html/                   # 静态站点目录
└── 3x-ui/                      # 3x-ui 可视化代理管理面板
    ├── docker-compose.yml
    ├── db/                     # SQLite 数据库与节点配置持久化
    └── cert/                   # 证书持久化目录
```

## 二、一键环境初始化脚本 (`init-ubuntu.sh`)

> 新建并运行此脚本，自动完成**系统更新、UFW 防火墙放行、BBR 网络加速开启、Docker 与 Compose v2 安装、以及创建统一工作目录**。

```shell
cat << 'EOF' > init-ubuntu.sh
#!/usr/bin/env bash
set -e

echo ">>> [1/5] 更新系统并安装基础工具..."
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl wget vim git ufw

echo ">>> [2/5] 配置 UFW 防火墙..."
# 必须先放行 SSH 端口，防止断连锁死
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 8443/tcp
sudo ufw --force enable
sudo ufw status

echo ">>> [3/5] 开启 Linux 内核 BBR 拥塞控制..."
echo "net.core.default_qdisc=fq" | sudo tee /etc/sysctl.d/99-bbr.conf
echo "net.ipv4.tcp_congestion_control=bbr" | sudo tee -a /etc/sysctl.d/99-bbr.conf
sudo sysctl --system

echo ">>> [4/5] 安装 Docker Engine 与 Docker Compose v2..."
if ! command -v docker &> /dev/null; then
    curl -fsSL https://get.docker.com | sudo sh
    sudo systemctl enable --now docker
fi

echo ">>> [5/5] 创建统一部署目录..."
sudo mkdir -p /opt/cloud-stack/{nginx/{conf.d,certs,html},3x-ui/{db,cert}}
sudo chown -R $USER:$USER /opt/cloud-stack

echo "=========================================="
echo "初始化完成！请验证："
echo "Docker 版本: $(docker --version)"
echo "Compose 版本: $(docker compose version)"
echo "BBR 状态: $(sysctl -n net.ipv4.tcp_congestion_control)"
echo "=========================================="
EOF

chmod +x init-ubuntu.sh && ./init-ubuntu.sh
```

## 三、核心服务代码与配置

### 1. 3x-ui 服务端（`VLESS + Reality + Vision` 可视化面板）

> **功能说明**：提供 Web 后台管理多用户节点、流量统计与导出分享链接。采用 `network_mode: host` 避免 Docker NAT 性能损耗。

创建 `/opt/cloud-stack/3x-ui/docker-compose.yml`：

```shell
cat << 'EOF' > /opt/cloud-stack/3x-ui/docker-compose.yml
services:
  3x-ui:
    image: ghcr.io/mhsanaei/3x-ui:latest
    container_name: 3x-ui
    restart: unless-stopped
    network_mode: host
    volumes:
      - ./db:/etc/x-ui/
      - ./cert:/root/cert/
    environment:
      - TZ=Asia/Shanghai
      - XRAY_VMESS_AEAD_FORCED=false
      - X_UI_ENABLE_FAIL2BAN=true
EOF
```

启动 3x-ui：

```shell
cd /opt/cloud-stack/3x-ui && docker compose up -d
```

### 2. Nginx 反向代理（可选，若使用 1Panel 可跳过）

> **功能说明**：统一接管 `80/443` 入口，为后端面板（如 3x-ui 的 `2053` 端口）或网站提供域名解析、HTTPS 加密与 WebSocket 转发。

- 创建 `/opt/cloud-stack/nginx/conf.d/proxy.conf`（部署前请替换 `panel.example.com` 并放入证书）：

```shell
cat << 'EOF' > /opt/cloud-stack/nginx/conf.d/proxy.conf
server {
    listen 80;
    server_name panel.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name panel.example.com;

    ssl_certificate     /etc/nginx/certs/fullchain.pem;
    ssl_certificate_key /etc/nginx/certs/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:2053;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
EOF
```

- 创建 `/opt/cloud-stack/nginx/docker-compose.yml`：

```shell
cat << 'EOF' > /opt/cloud-stack/nginx/docker-compose.yml
services:
  nginx:
    image: nginx:alpine
    container_name: nginx-proxy
    restart: unless-stopped
    network_mode: host
    volumes:
      - ./conf.d:/etc/nginx/conf.d:ro
      - ./certs:/etc/nginx/certs:ro
      - ./html:/usr/share/nginx/html:ro
    environment:
      - TZ=Asia/Shanghai
EOF
```

- 启动 Nginx（**注意**：放入有效 SSL 证书后再启动，否则 Nginx 会因找不到证书文件而报错退出）：

```shell
cd /opt/cloud-stack/nginx && docker compose up -d
docker exec nginx-proxy nginx -t && docker exec nginx-proxy nginx -s reload
```

### 3. 1Panel 运维面板（可选，可视化管理 Docker 与 OpenResty）

> **功能说明**：替代命令行管理容器、监控资源、可视化配置防火墙，并内置 OpenResty 实现一键反代与免费 SSL 证书自动续期。

```shell
curl -sSL https://resource.fit2cloud.com/1panel/package/quick_start.sh -o quick_start.sh && sudo bash quick_start.sh
```

安装完成后放行终端输出的随机面板端口：

```shell
sudo ufw allow 你的1Panel端口/tcp
```

## 四、3x-ui 节点配置与 V2rayN 客户端连接

1. **安全登录后台**（推荐 SSH 本地端口转发，不把 `2053` 暴露给公网）： 在**本地电脑终端**运行：

   ```shell
   ssh -L 2053:127.0.0.1:2053 root@你的云服务器IP
   ```

   浏览器打开 `[http://127.0.0.1:2053](http://127.0.0.1:2053)`，默认账号密码通常为 `admin` / `admin`（登录后**立即在面板设置中修改**）。

2. **创建入站节点**：

   - 进入 **入站列表** -> **添加入站**
   - **协议**：`VLESS`
   - **端口**：`443`（如果宿主机 Nginx/OpenResty 已占用了 `443`，请改填 `8443`）
   - **安全**：`reality`
   - **Flow**：`xtls-rprx-vision`
   - **uTLS**：`chrome`
   - **Dest / SNI**：`[www.microsoft.com:443](https://www.microsoft.com:443)` / `[www.microsoft.com](https://www.microsoft.com)`
   - 点击 **Get New Cert** 生成公私钥与 `ShortIds`，保存。

3. **V2rayN 连接测试**：

   - 在 3x-ui 对应节点行点击 **二维码/链接**，复制 `vless://...` 链接。
   - 打开 Windows 端 **V2rayN**，按 `Ctrl + V` 导入 -> 选中节点按回车设为活动服务器 -> 开启系统代理 -> 按 `Ctrl + R` 测试真连接延迟。
   - *验证标准*：显示具体毫秒数（如 `160 ms`）而非 `-1`，且浏览器可正常访问外网。

## 五、日常运维速查表

| **操作场景**             | **常用指令**                                                 |
| ------------------------ | ------------------------------------------------------------ |
| **查看 BBR 是否生效**    | `sysctl net.ipv4.tcp_congestion_control` 和 `lsmod | grep bbr` |
| **放行/删除防火墙端口**  | `sudo ufw allow 端口/tcp` / `sudo ufw delete allow 端口/tcp` |
| **更新 3x-ui 镜像**      | `cd /opt/cloud-stack/3x-ui && docker compose pull && docker compose up -d` |
| **查看 3x-ui 实时日志**  | `docker logs -f --tail 100 3x-ui`                            |
| **1Panel 查地址/改密码** | `1pctl user-info` / `1pctl update password`                  |
| **Nginx 校验并热重载**   | `docker exec nginx-proxy nginx -t && docker exec nginx-proxy nginx -s reload` |