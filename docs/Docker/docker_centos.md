# 基于CentOS系统搭建Docker服务

> **CentOS 8** 的完整运维与部署手册，涵盖防火墙（firewalld）、Docker / Docker Compose、Nginx 反向代理、3x-ui + V2rayN 以及 1Panel 面板的搭建与常用指令。



## 一、防火墙（firewalld）端口开放、关闭与启停

> CentOS 8 默认使用 `firewalld` 管理防火墙。*（注：若为云服务器，除了系统防火墙外，还需在云厂商控制台的“安全组”中放行对应端口。）*

### 1. 服务启停与状态

```bash
systemctl status firewalld     # 查看状态
systemctl start firewalld      # 启动
systemctl stop firewalld       # 停止
systemctl restart firewalld    # 重启
systemctl enable firewalld     # 开机自启
systemctl disable firewalld    # 禁止开机自启

```

### 2. 端口开放、关闭与查看

```bash
# 查看已开放的所有端口
firewall-cmd --list-ports

# 开放端口（--permanent 表示永久生效，如 80、443、2053、10086）
firewall-cmd --zone=public --add-port=80/tcp --permanent
firewall-cmd --zone=public --add-port=443/tcp --permanent
firewall-cmd --zone=public --add-port=2053/tcp --permanent

# 开放端口范围
firewall-cmd --zone=public --add-port=8000-8010/tcp --permanent

# 关闭/移除已开放端口
firewall-cmd --zone=public --remove-port=2053/tcp --permanent

# 重新加载规则（每次 --permanent 修改后必须执行）
firewall-cmd --reload

```

*验证：* 执行 `firewall-cmd --zone=public --query-port=443/tcp`，返回 `yes` 即表示已生效。

---

## 二、Docker 环境搭建、应用说明与常用指令

### 1. 什么是 Docker？

> Docker 是一种轻量级容器化技术，将应用及其运行环境（代码、依赖、库、配置）打包为**镜像（Image）**，运行后成为互相隔离的**容器（Container）**。相比虚拟机，它启动快（秒级）、占用资源少，适合在一台服务器上部署 Nginx、3x-ui、数据库、博客等互不干扰的服务。

### 2. CentOS 8 安装 Docker 与 Docker Compose

```bash
# 1. 安装基础工具并添加 Docker 官方仓库
dnf install -y yum-utils
yum-config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo

# 2. 安装 Docker Engine 及 Compose v2 插件
dnf install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# 3. 启动并设置开机自启
systemctl enable --now docker

```

*验证：* 执行 `docker --version` 与 `docker compose version`，正常输出版本号即安装成功。

### 3. Docker 常用指令

```bash
# 镜像管理
docker images                    # 查看本地镜像
docker pull nginx:latest         # 拉取镜像
docker rmi <镜像ID或名称>         # 删除镜像

# 容器管理
docker ps                        # 查看运行中的容器
docker ps -a                     # 查看所有容器（含已停止）
docker start|stop|restart <容器> # 启动/停止/重启容器
docker rm -f <容器>              # 强制删除容器
docker logs -f --tail 100 <容器> # 实时查看最后 100 行日志
docker exec -it <容器> /bin/bash # 进入容器终端（若报错可改用 /bin/sh）

# 清理无用资源（慎用，会删停止的容器和未用镜像）
docker system prune -f

```

---

## 三、Docker Compose 搭建与配置使用

> Docker Compose 通过一个 `docker-compose.yml` 文件定义并一键编排多个容器、网络、端口与数据卷，免去记忆长串 `docker run` 参数的麻烦。

### 1. 标准模板结构

```yaml
services:
  web:
    image: nginx:latest
    container_name: my-nginx
    restart: unless-stopped        # 除非手动停止，否则异常/重启自动拉起
    ports:
      - "80:80"                    # 宿主机端口:容器端口
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro   # 挂载配置（ro为只读）
      - ./html:/usr/share/nginx/html            # 挂载静态文件

```

### 2. 常用编排指令（需在 `docker-compose.yml` 所在目录执行）

```bash
docker compose up -d          # 后台创建并启动服务
docker compose down           # 停止并移除容器与默认网络（保留挂载的数据卷）
docker compose ps             # 查看当前编排下的容器状态
docker compose logs -f        # 查看当前编排的所有日志
docker compose restart        # 重启服务
docker compose pull && docker compose up -d   # 更新镜像并平滑重建容器

```

---

## 四、Nginx 服务反向代理（Docker Compose 方式）

> 反向代理的核心作用是**统一入口**：外部用户只访问服务器的 `80/443` 端口，Nginx 根据**域名**或**路径**将请求转发给后端不同端口的服务（如 3x-ui、1Panel、Java/Node 接口），并统一处理 HTTPS 证书。

### 1. 准备目录与配置文件

```bash
mkdir -p ~/nginx/conf.d ~/nginx/certs ~/nginx/html && cd ~/nginx

```

创建 `~/nginx/conf.d/proxy.conf`（示例：将域名 `panel.example.com` 反代到本机 `2053` 端口的 3x-ui 后台）：

```nginx
server {
    listen 80;
    server_name panel.example.com;
    # 强制跳转 HTTPS（若已配好证书）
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
        # 支持 WebSocket（很多面板和节点需要）
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}

```

### 2. Nginx 的 `docker-compose.yml`

```yaml
services:
  nginx:
    image: nginx:alpine
    container_name: nginx-proxy
    restart: unless-stopped
    network_mode: host    # 直接使用宿主机网络，proxy_pass 才能直连 127.0.0.1
    volumes:
      - ./conf.d:/etc/nginx/conf.d:ro
      - ./certs:/etc/nginx/certs:ro
      - ./html:/usr/share/nginx/html:ro

```

启动并测试配置：

```bash
docker compose up -d
docker exec nginx-proxy nginx -t          # 检查语法
docker exec nginx-proxy nginx -s reload   # 热重载配置（不中断连接）

```

---

## 五、V2rayN + 3x-ui 服务搭建、应用与说明

* **3x-ui**（服务端）：带可视化 Web 界面的 Xray 代理管理面板，用于创建/管理多协议节点（推荐 `VLESS + Reality + Vision`，免域名免证书）、统计流量与生成分享链接。
* **V2rayN**（Windows 客户端）：导入 3x-ui 生成的节点链接，提供系统代理、TUN 全局虚拟网卡及分流规则。

### 1. 部署 3x-ui

```bash
mkdir -p ~/3x-ui && cd ~/3x-ui

```

创建 `docker-compose.yml`：

```yaml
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
      XRAY_VMESS_AEAD_FORCED: "false"
      X_UI_ENABLE_FAIL2BAN: "true"

```

启动服务并放行节点端口（注意：若 Nginx 已占用 `443`，请将 3x-ui 的 Reality 节点改用其他端口，如 `8443`，或通过 Nginx Stream 分流）：

```bash
docker compose up -d
firewall-cmd --zone=public --add-port=8443/tcp --permanent
firewall-cmd --reload
```

### 2. 登录后台与连接 V2rayN

1. **安全登录**：建议用 SSH 端口转发访问面板（不暴露 `2053` 到公网）：
```bash
ssh -L 2053:127.0.0.1:2053 root@服务器IP
```

浏览器访问 `[http://127.0.0.1:2053](http://127.0.0.1:2053)`，默认账号密码通常为 `admin` / `admin`（登录后**立即修改**）。



2. **添加入站**：选择 `VLESS` → 端口填 `8443` → 安全选 `reality` → `Flow` 选 `xtls-rprx-vision` → `uTLS` 选 `chrome` → `Dest / SNI` 填 `[www.microsoft.com:443](https://www.microsoft.com:443)` / `[www.microsoft.com](https://www.microsoft.com)` → 点击 `Get New Cert` 生成公私钥和 `ShortIds` 并保存。

   

3. **导入 V2rayN**：在 3x-ui 复制 `vless://...` 链接 → 打开 V2rayN 按 `Ctrl + V` 导入 → 设为活动服务器 → 开启“自动配置系统代理” → 按 `Ctrl + R` 测试真连接延迟。
  *验证：* V2rayN 延迟显示具体毫秒数（非 `-1`），且可正常访问海外网站。

---

## 六、1Panel 面板搭建与指令使用

> **1Panel** 是开源、现代化的 Linux 服务器运维面板，深度集成 Docker。装好后可在网页端一键部署 **OpenResty（增强版 Nginx，自带可视化反代与免费 SSL 证书申请）**、MySQL、Redis、容器管理、防火墙可视化管理与计划备份。

### 1. 一键安装

```bash
curl -sSL https://resource.fit2cloud.com/1panel/package/quick_start.sh -o quick_start.sh && bash quick_start.sh

```

按提示选择安装目录（默认 `/opt`）、面板端口（随机生成的高位端口）、安全入口路径、账号与密码。安装完成后终端会打印访问地址（格式为 `http://公网IP:端口/安全入口`）。

*别忘了放行 1Panel 面板端口：*

```bash
firewall-cmd --zone=public --add-port=你的1Panel端口/tcp --permanent
firewall-cmd --reload

```

*验证：* 浏览器打开终端输出的地址并成功进入 1Panel 概览页。

### 2. `1pctl` 常用管理指令

1Panel 安装后会自带命令行工具 `1pctl`：

```bash
1pctl status                # 查看面板运行状态
1pctl start|stop|restart    # 启动/停止/重启面板
1pctl user-info             # 查看面板访问地址、端口、安全入口和用户名
1pctl update password       # 重置登录密码
1pctl update port           # 修改面板端口
1pctl update entrance       # 修改安全入口
1pctl reset https           # 关闭面板 HTTPS（如因证书异常无法登录时使用）
1pctl uninstall             # 卸载 1Panel

```

---

### 实践建议：如何搭配最省心？

> 如果你打算用 **1Panel** 统一管理服务器，**第四部分的 Nginx 可以直接省略**——改为在 1Panel 的“应用商店”一键安装 **OpenResty**，然后在“网站”菜单里点几下即可完成域名反向代理和 Let's Encrypt 证书自动续期；**3x-ui** 仍保持独立的 `docker-compose.yml`（且 1Panel 的“容器”菜单里会自动识别并能查看它的日志/启停状态）。