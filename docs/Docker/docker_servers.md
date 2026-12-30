

# Docker常用服务器

## 1 概述

### 1.1 前置说明

> 本文档基于 `Docker 20.10+` 和 `Docker Compose 2.0+` 编写，采用**单服务独立部署**模式，也可合并为一个总配置文件按需启动。所有服务共用统一桥接网络 `my-net`，服务间可通过服务名直接通信，数据全部持久化到宿主机，避免数据丢失。

### 1.2 通用目录结构建议

```bash
services/               # 所有服务根目录
├── mysql/              # MySQL服务目录
│   ├── data/           # 数据持久化目录
│   ├── conf/           # 配置文件目录
│   └── init/           # 初始化SQL脚本目录
├── redis/
├── ftp/
├── nginx/
├── minio/              # 图片/对象存储服务器
├── filebrowser/        # 文件共享服务器
├── gitlab/
├── zentao/             # 禅道
├── reverse-proxy/      # 反向代理服务器
├── kafka/
├── rocketmq/
├── lsky-pro/           # 兰空图床
├── elasticsearch/
└── rabbitmq/
```
### 1.3 创建统一网络（所有服务共用）

```bash
docker network create my-net
```
---
## 2 服务Docker Compose脚本

---
###  2.1 MySQL 8.0 数据库

```yaml
# services/mysql/docker-compose.yml
version: '3.8'
services:
  mysql:
    image: mysql:8.0.35
    container_name: mysql
    restart: always
    environment:
      MYSQL_ROOT_PASSWORD: ${MYSQL_ROOT_PASSWORD}  # 从.env读取，默认MyRootPass123!
      MYSQL_DATABASE: app_db  # 默认创建的业务库
      MYSQL_USER: app_user
      MYSQL_PASSWORD: ${MYSQL_PASSWORD}
      TZ: Asia/Shanghai
    volumes:
      - ./data:/var/lib/mysql  # 数据持久化
      - ./conf/my.cnf:/etc/mysql/conf.d/my.cnf  # 自定义配置
      - ./init:/docker-entrypoint-initdb.d  # 初始化SQL脚本自动执行
    ports:
      - "3306:3306"
    networks:
      - my-net
    command: --default-authentication-plugin=mysql_native_password --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost", "-uroot", "-p${MYSQL_ROOT_PASSWORD}"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 30s
networks:
  my-net:
    external: true
```
`my.cnf` 配置示例（`services/mysql/conf/my.cnf`）：
```ini
[client]
default-character-set = utf8mb4
[mysql]
default-character-set = utf8mb4
[mysqld]
character-set-server = utf8mb4
collation-server = utf8mb4_unicode_ci
max_connections = 1000
wait_timeout = 28800
```
---
### 2.2 Redis 7.2 缓存

```yaml
# services/redis/docker-compose.yml
version: '3.8'
services:
  redis:
    image: redis:7.2.4-alpine
    container_name: redis
    restart: always
    environment:
      TZ: Asia/Shanghai
      REDIS_PASSWORD: ${REDIS_PASSWORD}  # 默认MyRedisPass123!
    volumes:
      - ./data:/data
      - ./conf/redis.conf:/usr/local/etc/redis/redis.conf
    ports:
      - "6379:6379"
    networks:
      - my-net
    command: redis-server /usr/local/etc/redis/redis.conf --requirepass ${REDIS_PASSWORD}
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 30s
      timeout: 10s
      retries: 3
networks:
  my-net:
    external: true
```
`redis.conf` 配置示例（`services/redis/conf/redis.conf`）：
```conf
bind 0.0.0.0
protected-mode yes
port 6379
save 900 1
save 300 10
save 60 10000
rdbcompression yes
dbfilename dump.rdb
dir /data
maxmemory 512m
maxmemory-policy allkeys-lru
# 禁用危险命令，按需开启
rename-command FLUSHALL ""
rename-command FLUSHDB ""
rename-command KEYS ""
```
---
###  2.3 FTP 文件传输服务（基于vsftpd）

```yaml
# services/ftp/docker-compose.yml
version: '3.8'
services:
  vsftpd:
    image: fauria/vsftpd:latest
    container_name: ftp
    restart: always
    environment:
      TZ: Asia/Shanghai
      FTP_USER: ${FTP_USER}  # 默认ftpuser
      FTP_PASS: ${FTP_PASSWORD}  # 默认MyFtpPass123!
      PASV_ENABLE: YES  # 开启被动模式
      PASV_MIN_PORT: 30000  # 被动端口范围
      PASV_MAX_PORT: 30010
      PASV_ADDRESS: ${FTP_HOST}  # 公网IP/域名，客户端连接用
      UPLOAD: 1  # 允许上传
      ASCII_MODE: 0  # 禁用ASCII模式避免文件损坏
    volumes:
      - ./data:/home/vsftpd/${FTP_USER}  # 用户家目录持久化
    ports:
      - "21:21"
      - "30000-30010:30000-30010"  # 被动模式端口
    networks:
      - my-net
    healthcheck:
      test: ["CMD", "curl", "-f", "ftp://localhost:21"]
      interval: 30s
      timeout: 10s
      retries: 3
networks:
  my-net:
    external: true
```
---
### 2.4 Nginx 静态资源服务器

- 创建目录和授权

```shell
mkdir -p /opt/static /opt/images
chmod -R 777 /opt/static /opt/images
mkdir nginx-server & cd nginx-server
mkdir html
# 下载zip文件
curl -fL https://github.com/ayu-6666/AyuBlogs/releases/download/v1.0.3/AyuBlogs-v1.0.3.zip -o html.zip
curl -fL https://github.com/ayu-6666/WPF-Demo/archive/refs/tags/RELEASE_V1.0.2.zip -o WPF-Demo.zip
# 解压 重命名
unzip html.zip -d ./html
#压缩
zip -r nginx-server.zip ./
# 压缩与解压
tar -zcvf backup.tar.gz /data/sqlite
tar -zxvf backup.tar.gz -C /data/restore
```



- 编排脚本

> 开发映射路径用于访问图片资源（/image/）和文件资源（/ftp/），

```yaml
# nginx-server/docker-compose.yml
services:
  web:
    image: nginx:stable-alpine
    container_name: ayublogs-nginx
    ports:
      - "80:80"
    extra_hosts:
      - "1panel.yiyangyu.top:16.xx.160.xx"
      - "blogs.yiyangyu.top:16.xx.160.xx"
      - "ayuui.yiyangyu.top:16.xx.160.xx"
      - "vpn.yiyangyu.top:16.xx.160.xx"
    volumes:
      - ./html:/usr/share/nginx/html:rw
      - /opt/static:/usr/share/nginx/ftp:rw
      - ./nginx/default.conf:/etc/nginx/conf.d/default.conf:rw
      - /opt/images:/usr/share/nginx/images:rw
    restart: unless-stopped
```
---
- 配置nginx

> 在nginx-server路径下编辑文件 vi nginx/default.conf

```nginx
# ================= 上游服务 =================
# 这里的域名依赖 docker-compose 的 extra_hosts 解析到宿主机 192.168.2.201
upstream up_1panel {
    # 按 1Panel 实际端口修改，常见为 10086
    server 1panel.yiyangyu.top:10086;
}

upstream up_blogs {
    # 按 blogs 实际端口修改
    server blogs.yiyangyu.top:8088;
}

upstream up_ayuui {
    # 按 AyuUI 实际端口修改
    server ayuui.yiyangyu.top:30003;
}

upstream up_vpn {
    # 3x-ui / VPN 面板端口
    server vpn.yiyangyu.top:20530;
}

server {
    listen 80;
    server_name _;
    
    root /usr/share/nginx/html;
    index index.html;
    client_max_body_size 2G;
    # 通用代理头（写在 server 级别，下面的 location 会自动继承）
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";

    # 1. 代理 1Panel 面板: www.yiyangyu.top/panel
    location = /panel {
        return 301 /panel/;
    }
    location ^~ /panel/ {
        # 末尾加 / 表示去掉 /panel/ 前缀再转给后端；如果后端本身包含 /1panel/ 前缀，就改为 http://up_1panel/1panel/
        proxy_pass http://up_1panel/yiyangyu/;
    }

    # 2. 代理 Blogs 博客: www.yiyangyu.top/blogs
    location = /blogs {
        return 301 /blogs/;
    }
    location ^~ /blogs/ {
        # 如果后端只认根路径就留 /；如果后端需要 /blogs/ 前缀，改为 http://up_blogs/blogs/
        proxy_pass http://up_blogs/blogs/;
    }

    # 3. 代理 AyuUI: www.yiyangyu.top/ayuui
    location = /ayuui {
        return 301 /ayuui/;
    }
    location ^~ /ayuui/ {
        proxy_pass http://up_ayuui/AyuUI/;
    }

    # 4. 代理 VPN (3x-ui 面板): www.yiyangyu.top/vpn
    location = /vpn {
        # 访问 /vpn 直接跳到 3x-ui 面板入口
        return 301 /vpn/;
    }
    location ^~ /vpn/ {
        proxy_pass http://up_vpn/PfjWq7G4zxH1tWg7pe/;
    }
    location ^~ /AyuBlogs/ {
        rewrite ^/AyuBlogs/(.*)$ /$1 break;

        # 静态资源找不到直接 404，不要回退 index.html
        # 但根路径 /AyuBlogs        try_files $uri $uri/ /404.html;
        # 4xx / 5xx 统一走已生成的静态错误页（保留真实 HTTP 状态码）
        error_page 400 401 403 405 408 413 429 /40x.html;
        error_page 404 /404.html;
        error_page 500 502 503 504 /50x.html;
    }

    # 防止错误页触发循环；如走 rewrite 剥离前缀，这里用剥离后的路径
    location = /40x.html {
        internal;
    }
    location = /404.html {
        internal;
    }
    location = /50x.html {
        internal;
    }
    # 单独拦 /AyuBlogs/assets/，保证 js/css 不会拿到 html
    location ^~ /AyuBlogs/assets/ {
        rewrite ^/AyuBlogs/(.*)$ /$1 break;
        try_files $uri =404;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    # 兼容 /AyuBlogs/favicon.ico 等根资源
    location ^~ /AyuBlogs/favicon.ico {
        rewrite ^/AyuBlogs/(.*)$ /$1 break;
        try_files $uri =404;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }

    # 通用 CORS 与上传配置
    location ^~ /AyuBlogs/ftp/ {
        alias /usr/share/nginx/ftp/;
        autoindex on;
        autoindex_format json;
        autoindex_exact_size off;
    
        # 允许 PUT 上传文件
        dav_methods PUT;
        create_full_put_path on;
        dav_access user:rw group:rw all:r;
    
        # 跨域（本地开发或不同端口访问时需要）
        add_header Access-Control-Allow-Origin '*';
        add_header Access-Control-Allow-Methods 'GET, PUT, OPTIONS';
        add_header Access-Control-Allow-Headers '*';
        if ($request_method = OPTIONS) {
            return 204;
        }
    }
    
    location ^~ /AyuBlogs/images/ {
        alias /usr/share/nginx/images/;
        autoindex on;
        autoindex_format json;
        autoindex_exact_size off;
    
        dav_methods PUT;
        create_full_put_path on;
        dav_access user:rw group:rw all:r;
    
        add_header Access-Control-Allow-Origin '*';
        add_header Access-Control-Allow-Methods 'GET, PUT, OPTIONS';
        add_header Access-Control-Allow-Headers '*';
        if ($request_method = OPTIONS) {
            return 204;
        }
    }
}
```

- 运行服务

  ```sh
  docker compose up -d
  docker compose stop
  docker compose restart
  ```



### 2.5 图片服务器（MinIO 对象存储，兼容S3，适合存储图片/视频）

```yaml
# services/minio/docker-compose.yml
version: '3.8'
services:
  minio:
    image: minio/minio:RELEASE.2024-03-08T17-29-26Z
    container_name: minio
    restart: always
    environment:
      TZ: Asia/Shanghai
      MINIO_ROOT_USER: ${MINIO_ROOT_USER}  # 默认minioadmin
      MINIO_ROOT_PASSWORD: ${MINIO_PASSWORD}  # 默认MyMinioPass123!
      MINIO_SERVER_URL: https://${MINIO_DOMAIN}  # 公网访问地址，比如img.example.com
    volumes:
      - ./data:/data
    ports:
      - "9000:9000"  # API端口
      - "9001:9001"  # 控制台端口
    networks:
      - my-net
    command: server /data --console-address ":9001"
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:9000/minio/health/live"]
      interval: 30s
      timeout: 10s
      retries: 3
networks:
  my-net:
    external: true
```
---
### 2.6 文件共享服务器（FileBrowser 轻量文件管理）

```yaml
# services/filebrowser/docker-compose.yml
version: '3.8'
services:
  filebrowser:
    image: filebrowser/filebrowser:latest
    container_name: filebrowser
    restart: always
    environment:
      TZ: Asia/Shanghai
      FB_DATABASE: /database/filebrowser.db
      FB_ROOT: /srv  # 共享文件根目录
      FB_USERNAME: ${FILEBROWSER_USERNAME}  # 默认admin
      FB_PASSWORD: ${FILEBROWSER_PASSWORD}  # 默认Admin123456!
    volumes:
      - ./data:/database  # 配置数据库持久化
      - ./share:/srv  # 共享文件目录持久化
    ports:
      - "8080:80"  # 访问端口
    networks:
      - my-net
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:80"]
      interval: 30s
      timeout: 10s
      retries: 3
networks:
  my-net:
    external: true
```
---
### 2.7 GitLab 代码托管平台

> 注意：GitLab至少需要4G内存，8G更佳，启动时间较长（3-5分钟）
```yaml
# services/gitlab/docker-compose.yml
version: '3.8'
services:
  gitlab:
    image: gitlab/gitlab-ce:16.6.0-ce.0
    container_name: gitlab
    restart: always
    environment:
      TZ: Asia/Shanghai
      GITLAB_OMNIBUS_CONFIG: |
        external_url 'http://${GITLAB_HOST}'  # 公网访问地址，比如gitlab.example.com
        gitlab_rails['time_zone'] = 'Asia/Shanghai'
        gitlab_rails['gitlab_shell_ssh_port'] = 2222  # SSH克隆端口
        # 邮箱配置（按需开启）
        # gitlab_rails['smtp_enable'] = true
        # gitlab_rails['smtp_address'] = "smtp.example.com"
        # gitlab_rails['smtp_port'] = 465
        # gitlab_rails['smtp_user_name'] = "gitlab@example.com"
        # gitlab_rails['smtp_password'] = "your_password"
    volumes:
      - ./data/config:/etc/gitlab  # 配置持久化
      - ./data/logs:/var/log/gitlab  # 日志持久化
      - ./data/data:/var/opt/gitlab  # 数据持久化
    ports:
      - "80:80"  # 如果用反向代理可注释，避免端口冲突
      - "443:443"
      - "2222:2222"  # SSH端口
    networks:
      - my-net
    shm_size: '256m'  # 共享内存，避免卡顿
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:80/-/readiness"]
      interval: 30s
      timeout: 10s
      retries: 5
      start_period: 300s  # 启动时间较长，需延长等待
networks:
  my-net:
    external: true
```
---
###  2.8 禅道 项目管理工具

```yaml
# services/zentao/docker-compose.yml
version: '3.8'
services:
  zentao:
    image: easysoft/zentao:16.5  # 最新稳定版，可按需更换
    container_name: zentao
    restart: always
    environment:
      TZ: Asia/Shanghai
      # 如果用外部MySQL，注释掉下方自带MySQL配置，启用外部配置
      # DB_HOST: mysql  # 同网络MySQL服务名
      # DB_PORT: 3306
      # DB_USER: app_user
      # DB_PASS: ${MYSQL_PASSWORD}
      # DB_NAME: zentao
      # 自带MySQL配置（按需修改）
      MYSQL_ROOT_PASSWORD: ${ZENTAO_MYSQL_ROOT_PASSWORD}
      ZENTAO_DB_HOST: localhost
      ZENTAO_DB_PORT: 3306
      ZENTAO_DB_USER: root
      ZENTAO_DB_PASS: ${ZENTAO_MYSQL_ROOT_PASSWORD}
      ZENTAO_DB_NAME: zentao
    volumes:
      - ./data:/www/zentaopms  # 数据持久化（含上传文件、配置）
    ports:
      - "8081:80"  # 访问端口，避免和Nginx冲突
    networks:
      - my-net
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:80"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 60s
networks:
  my-net:
    external: true
```
---
### 2.9 反向代理服务器（Nginx + 自动SSL证书）

支持反向代理到所有内部服务，自动申请/续期Let's Encrypt免费SSL证书
```yaml
# services/reverse-proxy/docker-compose.yml
version: '3.8'
services:
  nginx:
    image: nginx:1.24.0-alpine
    container_name: nginx
    restart: always
    environment:
      TZ: Asia/Shanghai
      DOMAIN: ${DOMAIN}  # 你的主域名，比如example.com
    volumes:
      - ./conf/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./conf/conf.d:/etc/nginx/conf.d:ro
      - ./html:/usr/share/nginx/html
      - ./logs:/var/log/nginx
      - ./certbot/conf:/etc/letsencrypt  # 证书持久化
      - ./certbot/www:/var/www/certbot  # 证书验证目录
    ports:
      - "80:80"
      - "443:443"
    networks:
      - my-net
    depends_on:
      - certbot
  
  # 自动证书申请/续期服务
  certbot:
    image: certbot/certbot:latest
    container_name: certbot
    volumes:
      - ./certbot/conf:/etc/letsencrypt
      - ./certbot/www:/var/www/certbot
    entrypoint: "/bin/sh -c 'trap exit TERM; while :; do certbot renew; sleep 12h & wait $${!}; done;'"
    networks:
      - my-net
networks:
  my-net:
    external: true
```
`nginx.conf` 配置示例（`services/reverse-proxy/conf/nginx.conf`）：
```nginx
user nginx;
worker_processes auto;
error_log /var/log/nginx/error.log warn;
pid /var/run/nginx.pid;

events {
    worker_connections 1024;
}

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;
    sendfile on;
    keepalive_timeout 65;
    gzip on;
    gzip_min_length 1k;
    gzip_comp_level 5;
    gzip_types text/plain application/javascript text/css application/xml application/json image/svg+xml;

    # 内部服务上游定义
    upstream gitlab { server gitlab:80; }
    upstream zentao { server zentao:80; }
    upstream filebrowser { server filebrowser:80; }
    upstream minio { server minio:9000; }
    upstream lsky { server lsky-pro:80; }

    # HTTP自动跳转HTTPS
    server {
        listen 80;
        server_name ${DOMAIN};
        location /.well-known/acme-challenge/ { root /var/www/certbot; }
        location / { return 301 https://$host$request_uri; }
    }

    # HTTPS配置
    server {
        listen 443 ssl http2;
        server_name ${DOMAIN};

        ssl_certificate /etc/letsencrypt/live/${DOMAIN}/fullchain.pem;
        ssl_certificate_key /etc/letsencrypt/live/${DOMAIN}/privkey.pem;
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers ECDHE-RSA-AES128-GCM-SHA256:ECDH:ECDH:AES:HIGH:!NULL:!aNULL:!MD5;
        ssl_session_cache shared:SSL:10m;
        ssl_session_timeout 10m;

        # GitLab反向代理（路径前缀/gitlab）
        location /gitlab/ {
            proxy_pass http://gitlab/;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            client_max_body_size 1024m;
        }

        # 禅道反向代理（路径前缀/zentao）
        location /zentao/ {
            proxy_pass http://zentao/;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            client_max_body_size 100m;
        }

        # 文件共享反向代理（路径前缀/files）
        location /files/ {
            proxy_pass http://filebrowser/;
            proxy_set_header Host $host;
        }

        # MinIO反向代理（路径前缀/minio）
        location /minio/ {
            proxy_pass http://minio/;
            proxy_set_header Host $host;
        }

        # Lsky图床反向代理（路径前缀/images）
        location /images/ {
            proxy_pass http://lsky/;
            proxy_set_header Host $host;
        }
    }
}
```
首次启动后执行以下命令申请SSL证书：
```bash
docker exec -it certbot certbot certonly --webroot -w /var/www/certbot -d ${DOMAIN}
```
---
### 2.10 Kafka 消息队列（KRaft模式，无需ZooKeeper）

```yaml
# services/kafka/docker-compose.yml
version: '3.8'
services:
  kafka:
    image: bitnami/kafka:3.6.1
    container_name: kafka
    restart: always
    environment:
      TZ: Asia/Shanghai
      KAFKA_CFG_NODE_ID: 0  # 单节点ID
      KAFKA_CFG_PROCESS_ROLES: controller,broker
      KAFKA_CFG_CONTROLLER_QUORUM_VOTERS: 0@kafka:9093
      KAFKA_CFG_LISTENERS: PLAINTEXT://:9092,CONTROLLER://:9093
      KAFKA_CFG_ADVERTISED_LISTENERS: PLAINTEXT://kafka:9092  # 公网访问改为公网IP/域名
      KAFKA_CFG_AUTO_CREATE_TOPICS_ENABLE: "false"  # 生产环境关闭自动创建Topic
      KAFKA_CFG_NUM_PARTITIONS: 3
      KAFKA_CFG_DEFAULT_REPLICATION_FACTOR: 1
    volumes:
      - ./data:/bitnami/kafka
    ports:
      - "9092:9092"
    networks:
      - my-net
    healthcheck:
      test: ["CMD", "kafka-topics.sh", "--bootstrap-server", "localhost:9092", "--list"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 60s

  # 可选：Kafka管理界面
  kafka-ui:
    image: provectuslabs/kafka-ui:latest
    container_name: kafka-ui
    restart: always
    environment:
      KAFKA_CLUSTERS_0_NAME: local
      KAFKA_CLUSTERS_0_BOOTSTRAPSERVERS: kafka:9092
    ports:
      - "8082:8080"
    networks:
      - my-net
    depends_on:
      - kafka
networks:
  my-net:
    external: true
```
---
### 2.11 RocketMQ 消息队列

```yaml
# services/rocketmq/docker-compose.yml
version: '3.8'
services:
  namesrv:
    image: apache/rocketmq:4.9.4
    container_name: rocketmq-namesrv
    restart: always
    environment:
      TZ: Asia/Shanghai
    volumes:
      - ./data/namesrv/logs:/root/logs
      - ./data/namesrv/store:/root/store
    ports:
      - "9876:9876"
    networks:
      - my-net
    command: sh mqnamesrv
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:9876"]
      interval: 30s
      timeout: 10s
      retries: 3

  broker:
    image: apache/rocketmq:4.9.4
    container_name: rocketmq-broker
    restart: always
    environment:
      TZ: Asia/Shanghai
      NAMESRV_ADDR: namesrv:9876
      BROKER_ROLE: ASYNC_MASTER
      BROKER_NAME: broker-a
      JAVA_OPTS: "-server -Xms2g -Xmx2g -Xmn1g"  # 内存按需调整
    volumes:
      - ./data/broker/logs:/root/logs
      - ./data/broker/store:/root/store
    ports:
      - "10909:10909"
      - "10911:10911"
    networks:
      - my-net
    depends_on:
      - namesrv
    command: sh mqbroker -n namesrv:9876
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:10911"]
      interval: 30s
      timeout: 10s
      retries: 3

  # 可选：RocketMQ管理界面
  dashboard:
    image: apacherocketmq/rocketmq-dashboard:latest
    container_name: rocketmq-dashboard
    restart: always
    environment:
      JAVA_OPTS: -Drocketmq.namesrv.addr=namesrv:9876 -Drocketmq.configuration.console.port=8080
    ports:
      - "8083:8080"
    networks:
      - my-net
    depends_on:
      - namesrv
      - broker
networks:
  my-net:
    external: true
```
---
###  2.12  Lsky-pro 兰空图床

```yaml
# services/lsky-pro/docker-compose.yml
version: '3.8'
services:
  lsky-pro:
    image: lsky-pro/lsky-pro:2.1
    container_name: lsky-pro
    restart: always
    environment:
      TZ: Asia/Shanghai
      # 数据库配置（连接前面部署的MySQL）
      DB_CONNECTION: mysql
      DB_HOST: mysql
      DB_PORT: 3306
      DB_DATABASE: ${LSKY_DB_DATABASE}  # 默认lsky，需提前在MySQL创建
      DB_USERNAME: ${LSKY_DB_USERNAME}
      DB_PASSWORD: ${LSKY_DB_PASSWORD}
      # Redis配置（可选，连接前面部署的Redis）
      REDIS_HOST: redis
      REDIS_PORT: 6379
      REDIS_PASSWORD: ${REDIS_PASSWORD}
      # 站点配置
      APP_URL: ${LSKY_APP_URL}  # 比如https://img.example.com
      ADMIN_EMAIL: ${LSKY_ADMIN_EMAIL}
      ADMIN_PASSWORD: ${LSKY_ADMIN_PASSWORD}  # 初始管理员密码，务必修改
    volumes:
      - ./data:/var/www/html/storage/app  # 上传图片持久化
    ports:
      - "8084:80"
    networks:
      - my-net
    depends_on:
      - mysql
      - redis
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:80"]
      interval: 30s
      timeout: 10s
      retries: 3
networks:
  my-net:
    external: true
```
> 启动前需在MySQL中创建`lsky`数据库：`CREATE DATABASE lsky CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
---
### 2.13 ElasticSearch 7.17 搜索引擎

```yaml
# services/elasticsearch/docker-compose.yml
version: '3.8'
services:
  elasticsearch:
    image: elasticsearch:7.17.10
    container_name: elasticsearch
    restart: always
    environment:
      TZ: Asia/Shanghai
      discovery.type: single-node  # 单节点模式，集群需修改配置
      ES_JAVA_OPTS: -Xms2g -Xmx2g  # 内存按需调整，至少2G
      ELASTIC_PASSWORD: ${ELASTIC_PASSWORD}  # 默认elastic密码，默认MyEsPass123!
    volumes:
      - ./data:/usr/share/elasticsearch/data
    ports:
      - "9200:9200"
      - "9300:9300"
    networks:
      - my-net
    ulimits:
      memlock:
        soft: -1
        hard: -1
      nofile:
        soft: 65536
        hard: 65536
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:9200/_cluster/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 60s
networks:
  my-net:
    external: true
```
---
### 2.14  RabbitMQ 消息队列（带管理插件）

```yaml
# services/rabbitmq/docker-compose.yml
version: '3.8'
services:
  rabbitmq:
    image: rabbitmq:3.12.12-management-alpine
    container_name: rabbitmq
    restart: always
    environment:
      TZ: Asia/Shanghai
      RABBITMQ_DEFAULT_USER: ${RABBITMQ_USER}  # 默认admin
      RABBITMQ_DEFAULT_PASS: ${RABBITMQ_PASSWORD}  # 默认MyRabbitPass123!
    volumes:
      - ./data:/var/lib/rabbitmq
      - ./conf/rabbitmq.conf:/etc/rabbitmq/rabbitmq.conf
    ports:
      - "5672:5672"  # 客户端通信端口
      - "15672:15672"  # 管理界面端口
    networks:
      - my-net
    healthcheck:
      test: ["CMD", "rabbitmq-diagnostics", "ping"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 30s
networks:
  my-net:
    external: true
```
`rabbitmq.conf` 配置示例（`services/rabbitmq/conf/rabbitmq.conf`）：
```conf
loopback_users.guest = false  # 禁用guest远程登录
default_user = app_user
default_pass = MyRabbitPass123!
listeners.tcp.default = 5672
management.tcp.port = 15672
disk_free_limit.absolute = 1GB
vm_memory_high_watermark.relative = 0.7
```
## 3 知识赋能

### 3.1 全局环境变量配置文件（.env）

在所有服务根目录创建`.env`文件，统一管理密码和配置：
```env
# 通用配置
TZ=Asia/Shanghai
DOMAIN=example.com  # 你的主域名
FTP_HOST=your-server-ip  # 服务器公网IP
MINIO_DOMAIN=img.example.com  # MinIO访问域名
GITLAB_HOST=gitlab.example.com  # GitLab访问域名
LSKY_APP_URL=https://img.example.com  # 图床访问域名

# MySQL配置
MYSQL_ROOT_PASSWORD=MyRootPass123!  # 务必修改为复杂密码
MYSQL_PASSWORD=MyAppUserPass123!

# Redis配置
REDIS_PASSWORD=MyRedisPass123!

# FTP配置
FTP_USER=ftpuser
FTP_PASSWORD=MyFtpPass123!

# MinIO配置
MINIO_ROOT_USER=minioadmin
MINIO_PASSWORD=MyMinioPass123!

# GitLab配置
GITLAB_HOST=gitlab.example.com

# 禅道配置
ZENTAO_MYSQL_ROOT_PASSWORD=MyZentaoRootPass123!

# Lsky-pro配置
LSKY_DB_DATABASE=lsky
LSKY_DB_USERNAME=app_user
LSKY_DB_PASSWORD=${MYSQL_PASSWORD}
LSKY_ADMIN_EMAIL=admin@example.com
LSKY_ADMIN_PASSWORD=Admin123456!  # 务必修改

# ElasticSearch配置
ELASTIC_PASSWORD=MyEsPass123!

# RabbitMQ配置
RABBITMQ_USER=admin
RABBITMQ_PASSWORD=MyRabbitPass123!

# FileBrowser配置
FILEBROWSER_USERNAME=admin
FILEBROWSER_PASSWORD=Admin123456!  # 务必修改
```
---
### 3.2 部署服务常用命令

1. 进入对应服务目录，放置`docker-compose.yml`和配置文件
2. 修改`.env`中的所有密码和域名配置
3. 启动服务：
   ```bash
   docker-compose up -d
   ```
4. 查看服务状态：
   ```bash
   docker-compose ps
   docker logs <容器名>  # 查看日志排查问题
   
   # 启动 / 停止 / 重启 / 删除
   docker compose up -d              # 启动
   docker compose ps                 # 查看状态
   docker compose logs -f --tail=100 # 查看日志
   docker compose restart            # 重启
   docker compose down               # 停止并删除容器（数据保留）
   docker compose down            # 保留数据卷（bind mount 数据仍在）
   docker compose down -v         # 同时删除匿名卷
   
   # 查看状态与日志
   docker compose ps
   docker compose logs -f --tail=100
   
   # 特别提示
   docker exec -it gitlab cat /etc/gitlab/initial_root_password   # 查看 GitLab 初始密码
   docker exec -it elasticsearch curl -u elastic:Elastic@123456 localhost:9200  # 验证 ES
   docker exec -it rabbitmq rabbitmqctl list_queues               # 查看 RabbitMQ 队列
   ```
---




### 3.3 注意事项

1. **安全**：生产环境务必修改所有默认密码，不要将`.env`文件提交到代码仓库，数据库、消息队列等管理端口不要对外暴露，仅内网可访问
2. **资源分配**：
   - GitLab至少4G内存，ElasticSearch至少2G内存
   - Kafka/RocketMQ生产环境建议集群部署，单节点仅适合测试
   - 所有服务总内存不超过宿主机内存的80%
3. **备份**：所有持久化数据目录需定期备份，数据库建议定期dump，重要数据做异地备份
4. **防火墙**：仅开放80、443、22等必要端口，内部服务端口禁止对外暴露
5. **SELinux**：若宿主机开启SELinux，需给服务目录授权：`chcon -Rt svirt_sandbox_file_t ./services/`

| 服务                    | 注意点                                                       |
| :---------------------- | :----------------------------------------------------------- |
| **GitLab**              | 需 ≥4核8GB 内存；`external_url` 不能用 localhost；首次启动 2-5 分钟 |
| **禅道**                | 容器数据全部在 `/data`，挂载即可；推荐使用外部 MySQL 而非内置数据库 |
| **Nginx Proxy Manager** | 默认密码 `changeme`，登录后立即修改；代理其他容器时需加入同一 Docker 网络 |
| **Kafka**               | KRaft 模式下 `CLUSTER_ID` 需唯一；`KAFKA_ADVERTISED_LISTENERS` 的外部地址填服务器实际 IP |
| **RocketMQ**            | `broker.conf` 中 `brokerIP1` 需设为服务器实际 IP；NameServer 必须先于 Broker 启动 |
| **ElasticSearch**       | 宿主机需 `sysctl -w vm.max_map_count=262144`；内存建议 ≥2GB；生产环境需启用 TLS |
| **RabbitMQ**            | 默认 guest 用户只能本机访问；务必通过 `RABBITMQ_DEFAULT_USER` 创建外部用户 |
| **Lsky Pro**            | MySQL 5.7 兼容性最好；安装后需执行 `php artisan key:generate` 生成应用密钥 |
| **Chevereto**           | 上传大小限制通过环境变量控制；首次访问需完成 Web 安装向导    |
| **Samba + FileBrowser** | 两者共享同一宿主机目录实现文件互通；FileBrowser 首次登录后立即改密码 |
| **端口冲突**            | NPM 占用 80/443，如果宿主机已有 Nginx 占用，需先停止或调整端口映射 |
| **内存预估**            | GitLab ~4GB、ES ~2GB、Kafka ~1GB、其余各服务 ~512MB，请根据服务器配置合理分配 |