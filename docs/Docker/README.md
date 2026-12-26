# Linux 与 Docker 常用命令手册
> 本文档用于学习Linux 与 Docker相关指令，包含 Linux、压缩解压、防火墙/安全组、Docker、Docker Compose、wget/curl 和速记命令

1. 压缩与解压：zip/unzip、tar.gz
2. Linux 常用指令
3. 防火墙与云安全组
4. Docker 常用指令
5. Docker Compose 常用指令
6. wget 与 curl
7. 综合速记
8. 高危操作提醒

---

## 1. 压缩与解压

### 1.1 安装 zip / unzip

```bash
# Ubuntu / Debian
sudo apt update && sudo apt install -y zip unzip

# CentOS / RHEL 7
sudo yum install -y zip unzip

# CentOS / RHEL 8+ / Fedora
sudo dnf install -y zip unzip

# Alpine
sudo apk add zip unzip

# Arch
sudo pacman -S zip unzip
```

验证：

```bash
zip -v
unzip -v
tar --version
gzip --version
```

### 1.2 zip 压缩

```bash
# 压缩多个文件
zip archive.zip file1.txt file2.txt

# 递归压缩目录
zip -r archive.zip dir/

# 压缩目录并排除 .git、node_modules
zip -r archive.zip dir/ -x "dir/.git/*" "dir/node_modules/*"

# 静默压缩
zip -q -r archive.zip dir/

# 交互式设置密码
zip -e archive.zip secret.txt

# 命令行指定密码，不推荐：密码会留在历史/进程里
zip -P '123456' archive.zip secret.txt

# 分卷压缩，每卷 100MB
zip -s 100m -r archive.zip dir/
```

### 1.3 unzip 查看与解压

```bash
# 查看压缩包内容，不解压
unzip -l archive.zip

# 测试压缩包是否损坏
unzip -t archive.zip

# 解压到当前目录
unzip archive.zip

# 解压到指定目录
unzip archive.zip -d /tmp/out

# 覆盖已有文件
unzip -o archive.zip

# 不覆盖已有文件
unzip -n archive.zip

# 静默解压
unzip -q archive.zip

# 只解压某个文件
unzip archive.zip "dir/file.txt"

# 排除某些文件
unzip archive.zip -x "*.log"

# 带密码解压
unzip -P '123456' archive.zip
```

分卷 zip 合并后解压：

```bash
zip -s 0 archive.zip --out full.zip
unzip full.zip
```

Windows 打的 zip 在 Linux 解压中文乱码，可尝试：

```bash
unzip -O CP936 archive.zip
```

部分 `unzip` 版本支持 `-O`，不支持则需换工具处理。

### 1.4 tar.gz 使用

常用参数：

```text
-c  创建归档
-x  解压归档
-t  查看归档内容
-z  gzip 压缩/解压
-v  显示过程
-f  指定文件名，通常放最后
-C  指定目录
--exclude  排除文件
```

创建压缩包：

```bash
# 压缩目录
tar -czvf archive.tar.gz dir/

# 压缩当前目录内容
tar -czvf archive.tar.gz .

# 压缩目录并排除日志和 node_modules
tar -czvf backup.tar.gz --exclude='*.log' --exclude='node_modules' project/

# 指定源目录，只打包 project 目录
tar -czvf archive.tar.gz -C /home/user project
```

查看压缩包：

```bash
tar -tzvf archive.tar.gz
```

解压：

```bash
# 解压到当前目录
tar -xzvf archive.tar.gz

# 解压到指定目录
tar -xzvf archive.tar.gz -C /opt/app

# 只解压压缩包里的某个文件
tar -xzvf archive.tar.gz path/in/archive/file.txt

# 解压时去掉最顶层目录
tar -xzvf archive.tar.gz --strip-components=1
```

其他格式：

```bash
# .tar.bz2
tar -cjvf archive.tar.bz2 dir/
tar -xjvf archive.tar.bz2

# .tar.xz
tar -cJvf archive.tar.xz dir/
tar -xJvf archive.tar.xz

# GNU tar 自动识别压缩格式
tar -xf archive.tar.gz
tar -tf archive.tar.gz
```

单文件 gzip：

```bash
gzip file.log          # 生成 file.log.gz，原文件消失
gunzip file.log.gz     # 解压
gzip -d file.log.gz    # 等价解压
```

安全提醒：解压前先 `unzip -l` 或 `tar -tf` 查看内容；不要随便把未知压缩包解压到 `/`、`/etc` 等系统目录。

---

## 2. Linux 常用指令

### 2.1 目录与文件

```bash
pwd                         # 当前目录
ls -lah                     # 查看文件，含隐藏文件、权限、大小
cd /path                    # 切换目录
cd ..                       # 上一级
mkdir -p a/b/c              # 递归创建目录
touch file.txt              # 创建空文件/更新时间
cp -r src/ dst/             # 递归复制目录
mv old new                  # 移动/重命名
rm -rf dir/                 # 递归强制删除，慎用
cat file                    # 查看文件
less file                   # 分页查看
head -n 20 file             # 前 20 行
tail -n 20 file             # 后 20 行
tail -f app.log             # 实时跟踪日志
wc -l file                  # 统计行数
```

### 2.2 查找与搜索

```bash
find /var/log -name "*.log"             # 按名称查找
find . -type f -size +100M              # 查找大文件
grep -R "error" /var/log/               # 递归搜索内容
grep -n "keyword" file                  # 显示行号
which python3                           # 查看命令路径
whereis nginx                           # 查看程序相关路径
```

### 2.3 权限与用户

```bash
chmod 755 script.sh          # rwxr-xr-x
chmod 644 file.txt           # rw-r--r--
chmod -R 755 dir/            # 递归改权限
chown -R user:group dir/     # 递归改属主属组
sudo command                 # 以 root 执行
whoami                       # 当前用户
id                           # 当前用户信息
useradd username             # 新建用户
passwd username              # 设置密码
usermod -aG sudo username    # 加入 sudo 组，Debian/Ubuntu
groups username              # 查看用户组
```

### 2.4 磁盘与系统

```bash
df -h                        # 磁盘分区使用情况
du -sh *                     # 当前目录各文件/目录大小
du -sh /var/log              # 指定目录总大小
lsblk                        # 块设备/磁盘列表
free -h                      # 内存使用
uname -a                     # 内核/系统信息
uptime                       # 运行时间和负载
```

### 2.5 进程与服务

```bash
ps aux                       # 所有进程
ps aux | grep nginx          # 查找进程
top                          # 实时进程监控
kill PID                     # 正常结束进程
kill -9 PID                  # 强制结束，慎用

systemctl status nginx       # 查看服务状态
systemctl start nginx        # 启动
systemctl stop nginx         # 停止
systemctl restart nginx      # 重启
systemctl enable --now nginx # 开机自启并立即启动
journalctl -u nginx -f       # 实时查看服务日志
```

### 2.6 网络

```bash
ip addr                      # 查看 IP
ping example.com             # 测试连通性
curl -I http://example.com   # 查看 HTTP 响应头
wget http://example.com/file.zip
ss -tulnp                    # 查看监听端口
ssh user@192.168.1.10        # 远程登录
scp file.txt user@host:/tmp/ # 远程复制文件
```

### 2.7 包管理

```bash
# Ubuntu / Debian
sudo apt update
sudo apt install -y nginx
sudo apt remove nginx

# CentOS / RHEL / Fedora
sudo yum install -y nginx
sudo dnf install -y nginx
rpm -qa | grep nginx
```

### 2.8 管道、重定向、历史

```bash
cmd1 | cmd2                  # 管道
command > file               # 覆盖输出到文件
command >> file              # 追加输出
command 2>&1                 # 错误输出合并到标准输出
history                      # 命令历史
Ctrl + R                     # 搜索历史命令
Ctrl + C                     # 终止当前命令
Ctrl + L                     # 清屏
```

---

## 3. 防火墙与云安全组

> 在linux系统中每类系统防火墙都不一样，主要由两大服务商发布：
>
> - 红帽旗下的CentOS / RHEL / Fedora
> - 开源社区项目的Ubuntu 及衍生Debian

### 3.1 firewalld

> CentOS / RHEL / Fedora

```bash
# 查看状态与规则
sudo firewall-cmd --state
sudo firewall-cmd --list-all

# 放行端口，永久生效
sudo firewall-cmd --permanent --add-port=8080/tcp
sudo firewall-cmd --reload

# 放行服务
sudo firewall-cmd --permanent --add-service=ssh
sudo firewall-cmd --reload

# 移除端口
sudo firewall-cmd --permanent --remove-port=8080/tcp
sudo firewall-cmd --reload
```

### 3.2 ufw

> Ubuntu / Debian

```bash
# 查看状态
sudo ufw status verbose

# 放行端口
sudo ufw allow 8080/tcp

# 放行服务
sudo ufw allow ssh

# 删除规则
sudo ufw delete allow 8080/tcp

# 启用/禁用
sudo ufw enable
sudo ufw disable
```

### 3.3 iptables：通用底层

```bash
# 查看规则
sudo iptables -L -n -v

# 放行入站 TCP 8080
sudo iptables -A INPUT -p tcp --dport 8080 -j ACCEPT

# 保存规则，不同发行版方式不同
sudo iptables-save
```

注意：部分系统上 firewalld 与 iptables 规则可能并存，改完不生效时需同时检查。

### 3.4 Windows 防火墙

以管理员身份运行：

```cmd
# 放行入站 TCP 8080
netsh advfirewall firewall add rule name="Open 8080" dir=in action=allow protocol=TCP localport=8080

# 放行入站 TCP 80
netsh advfirewall firewall add rule name="Open Port 80" dir=in action=allow protocol=TCP localport=80

# 删除规则
netsh advfirewall firewall delete rule name="Open 8080"

# 查看防火墙状态
netsh advfirewall show allprofiles
```

### 3.5 云服务器安全组

安全组是虚拟防火墙，遵循白名单原则：未明确允许的流量默认拒绝。

通用配置思路：

| 方向 | 协议 | 端口 | 源 | 说明 |
|---|---|---|---|---|
| 入方向 | TCP | 80 / 443 | 0.0.0.0/0 | Web 服务 |
| 入方向 | TCP | 22 | 管理 IP/32 | SSH，不要对全网开放 |
| 入方向 | TCP | 3389 | 管理 IP/32 | RDP，不要对全网开放 |
| 入方向 | ICMP | 按需 | 管理 IP/32 | ping |
| 出方向 | 按需 | 按需 | 默认允许 | 按业务配置 |

原则：

```text
1. 对外服务：入方向放行业务端口，如 80/443
2. 远程管理：22/3389 限制源 IP，不要长期 0.0.0.0/0
3. 安全组放行端口 ≠ 实例内部防火墙放行，两边都要检查
4. 规则尽量简洁，只允许已知 IP 和必要端口
```

---

## 4. Docker 常用指令

### 4.1 容器生命周期

```bash
# 运行容器
docker run nginx                          # 前台运行
docker run -d --name my-nginx nginx       # 后台运行并命名
docker run -p 8080:80 -d nginx            # 端口映射：宿主机:容器
docker run -v /host/path:/container/path -d app   # 挂载卷
docker run -e MY_VAR=value -d app         # 环境变量
docker run --rm alpine echo "hello"       # 退出后自动删除
docker run -it ubuntu bash                # 交互式终端

# 启停与删除
docker stop container_name
docker start container_name
docker restart container_name
docker rm container_name                  # 删除已停止容器
docker rm -f container_name               # 强制删除运行中容器
docker container prune                    # 删除所有已停止容器
```

### 4.2 查看与调试

```bash
docker ps                       # 运行中的容器
docker ps -a                    # 所有容器，含已停止
docker logs container_name      # 查看日志
docker logs -f container_name   # 实时跟踪日志
docker logs --tail 100 container_name
docker exec -it container_name bash   # 进入容器
docker exec container_name ls -la     # 容器内执行单条命令
docker inspect container_name   # 查看容器详情
docker stats                    # 查看资源使用
```

### 4.3 镜像管理

```bash
docker images                   # 列出本地镜像
docker pull nginx:latest        # 拉取镜像
docker build -t myapp:1.0 .     # 构建镜像
docker tag myapp:1.0 myapp:latest
docker push myrepo/myapp:1.0    # 推送镜像
docker rmi image_name           # 删除镜像
docker image prune              # 清理未使用镜像
docker image prune -a           # 清理所有未使用镜像
docker system df                # 查看 Docker 磁盘占用
```

---

## 5. Docker Compose 常用指令

Compose v1 的 `docker-compose` 已退役，现统一使用 `docker compose`。

```bash
# 启动，后台运行
docker compose up -d

# 启动并等待服务健康
docker compose up --wait

# 构建或重建镜像
docker compose build

# 构建并后台启动全套
docker compose up -d --build

# 查看项目容器状态
docker compose ps

# 跟踪某个服务日志
docker compose logs -f web

# 在服务容器内执行命令
docker compose exec web sh

# 运行一次性命令
docker compose run --rm web sh

# 停止并删除容器和网络，保留卷
docker compose down

# 同时删除卷
docker compose down -v

# 拉取服务镜像
docker compose pull

# 重启服务
docker compose restart

# 查看正在运行的 Compose 项目
docker compose ls
```

最小 `compose.yaml` 示例：

```yaml
services:
  web:
    image: nginx:latest
    ports:
      - "8080:80"
    restart: unless-stopped
```

启动：

```bash
docker compose up -d
docker compose ps
docker compose logs -f web
```

---

## 6. wget 与 curl

### 6.1 核心区别

| 能力 | wget | curl |
|---|---|---|
| 定位 | 专业下载工具 | URL 客户端/HTTP 调试工具 |
| 默认行为 | 下载保存到磁盘 | 响应输出到终端 |
| 断点续传 | 强，`-c` | 支持，`-C -` |
| 递归下载/镜像 | 强 | 不擅长 |
| API 测试/复杂请求 | 不擅长 | 强 |
| 协议支持 | HTTP/HTTPS/FTP | HTTP/HTTPS/FTP/SCP/SFTP 等 |

简单记：下载大文件、镜像网站用 `wget`；调 API、发复杂 HTTP 请求用 `curl`。

### 6.2 wget 常用

```bash
# 基本下载
wget https://example.com/file.zip

# 指定保存文件名
wget -O newname.zip https://example.com/file.zip

# 指定保存目录
wget -P /path/to/dir https://example.com/file.zip

# 断点续传
wget -c https://example.com/big.iso

# 限速 100KB/s
wget --limit-rate=100k https://example.com/largefile.zip

# 递归下载静态站点，注意可能下载很多内容
wget -r -np -k -L -p https://example.com/
```

### 6.3 curl 常用

```bash
# 保存文件
curl -o file.zip https://example.com/file.zip
curl -O https://example.com/file.zip

# 只看响应头
curl -I https://example.com

# GET 请求
curl https://api.example.com/data

# POST JSON
curl -X POST -H "Content-Type: application/json" \
  -d '{"name":"张三","age":25}' \
  https://api.example.com/users

# Basic Auth
curl -u username:password https://api.example.com/protected

# Bearer Token
curl -H "Authorization: Bearer your_token_here" \
  https://api.example.com/data

# 下载并断点续传
curl -C - -O https://example.com/big.iso
```

---

## 7. 综合速记

```text
# 压缩解压
zip -r a.zip dir/
unzip -l a.zip
unzip a.zip -d /tmp/out
tar -czvf a.tar.gz dir/
tar -tzvf a.tar.gz
tar -xzvf a.tar.gz -C /opt

# 防火墙
firewalld：
firewall-cmd --permanent --add-port=8080/tcp && firewall-cmd --reload

ufw：
ufw allow 8080/tcp

iptables：
iptables -A INPUT -p tcp --dport 8080 -j ACCEPT

Windows：
netsh advfirewall firewall add rule name="8080" dir=in action=allow protocol=TCP localport=8080

云安全组：
入方向放行端口；22/3389 不要 0.0.0.0/0；安全组 + 实例内防火墙双检查

# Docker
docker ps -a
docker images
docker logs -f <容器>
docker exec -it <容器> bash
docker rm -f <容器>
docker rmi <镜像>
docker system df

# Docker Compose
docker compose up -d --build
docker compose down
docker compose down -v
docker compose ps
docker compose logs -f <服务>
docker compose build
docker compose exec <服务> sh

# wget vs curl
下载文件/断点续传/镜像：
wget -c -O out.zip URL

API/复杂 HTTP 请求：
curl -X POST -H "Content-Type: application/json" -d '{"k":"v"}' URL
```

---

## 8. 高危操作提醒

```text
rm -rf               递归强制删除，执行前确认路径
chmod -R 777         权限过大，不建议生产使用
kill -9              强制杀进程，可能导致数据不一致
zip -P               明文密码可能进入历史/进程
docker rm -f         强制删除运行中容器
docker compose down -v  会删除卷，可能丢数据
docker system prune -a --volumes  大规模清理，慎用
安全组 22/3389 对 0.0.0.0/0 开放  高风险
```

---

以上内容可直接复制保存为 `linux-docker-cheatsheet.md` 使用。