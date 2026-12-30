# MQTT服务搭建和应用

> **Docker Compose 部署 Mosquitto 2.x MQTT Broker**，以及 **WPF 桌面端基于 MQTTnet 实现发布/订阅**的完整方案。服务端默认开启用户名密码认证与持久化，WPF 端给出可直接参考的封装代码，并说明 MQTTnet 4.x 与 5.x 的关键差异（尤其是重连与 UI 线程问题）。

---

## 1、MQTT服务搭建

### 1.1 工程结构

```text
/opt/mosquitto/
├── docker-compose.yml
├── config/
│   └── mosquitto.conf
├── data/          # 持久化数据
└── logs/
```

###  1.2  脚本编排

> `docker-compose.yml`

```yaml
services:
  mosquitto:
    image: eclipse-mosquitto:2.0
    container_name: mosquitto
    restart: unless-stopped
    ports:
      - "1883:1883"     # MQTT 明文，仅建议内网或测试使用
      - "8883:8883"     # MQTT over TLS（需要证书，见后文）
    volumes:
      - ./config:/mosquitto/config
      - ./data:/mosquitto/data
      - ./logs:/mosquitto/log
    environment:
      - TZ=Asia/Shanghai
```

`1883` 用于快速跑通；如果后续启用 TLS，客户端改连 `8883` 即可。

###  1.3 参数配置

> `config/mosquitto.conf`
>
> 先给出最小可用配置（开启认证、关闭匿名、持久化）：

```conf
persistence true
persistence_location /mosquitto/data/
log_dest file /mosquitto/log/mosquitto.log
log_dest stdout

listener 1883
protocol mqtt
allow_anonymous false
password_file /mosquitto/config/passwd
```

**关键点**：`allow_anonymous false` 必须配合 `password_file`，否则所有连接会被拒绝。

### 1.4 创建 MQTT 用户

启动容器后，用 `mosquitto_passwd` 创建密码文件并添加用户：

```bash
docker compose up -d
docker exec -it mosquitto mosquitto_passwd -c -b /mosquitto/config/passwd wpf_user YourStrongPassword
docker compose restart mosquitto
```

`-c` 表示首次创建密码文件，后续添加用户时**去掉 `-c`**，否则会覆盖已有用户。

> **注意**：Mosquitto 的密码文件需要哈希格式，直接手写明文密码会报“密码哈希无效”。用 `mosquitto_passwd` 生成是最可靠的方式。

---

## 2、远程配置

> 可选：启用 TLS（8883）
>
> 如果 WPF 客户端需要跨公网连接，建议启用 TLS。在 `mosquitto.conf` 中追加：

```conf
listener 8883
protocol mqtt
allow_anonymous false
password_file /mosquitto/config/passwd
cafile /mosquitto/config/ssl/ca.crt
certfile /mosquitto/config/ssl/server.crt
keyfile /mosquitto/config/ssl/server.key
require_certificate false
```

证书可以自签名，但**服务端证书必须包含 SAN（Subject Alternative Name）**，现代客户端会忽略 Common Name。生成方式（在 `config/ssl/` 下执行）：

```bash
openssl genrsa -out ca.key 2048
openssl req -new -x509 -days 3650 -key ca.key -out ca.crt -subj "/CN=MQTT-CA"

openssl genrsa -out server.key 2048
openssl req -new -key server.key -out server.csr -subj "/CN=你的服务器IP或域名"
# 创建 SAN 扩展文件
cat > san.cnf <<EOF
subjectAltName=IP:你的服务器IP,DNS:你的域名
EOF
openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial \
  -out server.crt -days 3650 -extfile san.cnf
```

WPF 端如果使用自签名证书，需要在 TLS 配置中显式信任 CA 或临时关闭证书校验（仅测试环境）。

---

## 3、MQTTnet 客户端应用

### 3.1 版本选择与关键差异

> MQTTnet 是目前 .NET 生态中最成熟的 MQTT 客户端库，完全基于 `async/await`。但需要注意：

- **4.x** 提供 `MQTTnet.Extensions.ManagedClient`，自带自动重连、自动重新订阅、离线队列。
- **5.x 移除了托管客户端**：`IManagedMqttClient`、`WithAutoReconnectDelay`、`EnqueueAsync` 都不存在了。你需要**手动实现重连循环**、**重连后重新订阅**，发布在断线时会抛出 `MqttClientNotConnectedException`，不再有离线缓冲。

下面代码**以 5.x 的 `MqttClientFactory` 为基础**，同时保留 4.x 也能用的核心 API 思路。如果你使用 4.x，把 `MqttClientFactory` 换回 `MqttFactory`，并忽略重连封装即可。

### 3.2 依赖库安装

```bash
dotnet add package MQTTnet
```

### 3.3 消息发布和订阅

```csharp
using System;
using System.Threading;
using System.Threading.Tasks;
using MQTTnet;
using MQTTnet.Client;
using MQTTnet.Protocol;

public sealed class MqttService : IAsyncDisposable
{
    private IMqttClient? _client;
    private CancellationTokenSource? _reconnectCts;
    private readonly string _host;
    private readonly int _port;
    private readonly string _clientId;
    private readonly string _username;
    private readonly string _password;
    private readonly string _subscribeTopic;

    public event Action<string, string>? MessageReceived;

    public MqttService(string host, int port, string clientId,
        string username, string password, string subscribeTopic)
    {
        _host = host; _port = port; _clientId = clientId;
        _username = username; _password = password;
        _subscribeTopic = subscribeTopic;
    }

    public async Task StartAsync()
    {
        var factory = new MqttClientFactory();
        _client = factory.CreateMqttClient();

        _client.ApplicationMessageReceivedAsync += e =>
        {
            var topic = e.ApplicationMessage.Topic;
            var payload = e.ApplicationMessage.PayloadSegment.Count > 0
                ? System.Text.Encoding.UTF8.GetString(e.ApplicationMessage.PayloadSegment.ToArray())
                : string.Empty;
            MessageReceived?.Invoke(topic, payload);
            return Task.CompletedTask;
        };

        _client.DisconnectedAsync += async _ =>
        {
            if (_reconnectCts is { IsCancellationRequested: false })
                await Task.Delay(TimeSpan.FromSeconds(3));
            await TryConnectAsync();
        };

        await TryConnectAsync();
    }

    private async Task TryConnectAsync()
    {
        if (_client is null || _client.IsConnected) return;

        var options = new MqttClientOptionsBuilder()
            .WithTcpServer(_host, _port)
            .WithClientId(_clientId)
            .WithCredentials(_username, _password)
            .WithCleanSession(false)          // 保留会话，配合固定 ClientId 可减少重连后订阅丢失
            .WithKeepAlivePeriod(TimeSpan.FromSeconds(60))
            .Build();

        try
        {
            await _client.ConnectAsync(options, CancellationToken.None);
            // 5.x 没有自动重新订阅，需要在这里显式订阅
            await _client.SubscribeAsync(new MqttTopicFilterBuilder()
                .WithTopic(_subscribeTopic)
                .WithQualityOfServiceLevel(MqttQualityOfServiceLevel.AtLeastOnce)
                .Build());
        }
        catch
        {
            // 连接失败由 Disconnected 事件或调用方重试逻辑兜底
        }
    }

    public async Task PublishAsync(string topic, string payload,
        MqttQualityOfServiceLevel qos = MqttQualityOfServiceLevel.AtLeastOnce,
        bool retain = false)
    {
        if (_client is null || !_client.IsConnected) return;

        var message = new MqttApplicationMessageBuilder()
            .WithTopic(topic)
            .WithPayload(payload)
            .WithQualityOfServiceLevel(qos)
            .WithRetainFlag(retain)
            .Build();

        await _client.PublishAsync(message, CancellationToken.None);
    }

    public async ValueTask DisposeAsync()
    {
        _reconnectCts?.Cancel();
        if (_client is { IsConnected: true })
            await _client.DisconnectAsync();
        _client?.Dispose();
    }
}
```



###  3.3 WPF 界面层使用要点

**1. UI 线程安全**：`ApplicationMessageReceivedAsync` 默认在 **IO 线程**触发，直接操作 `ObservableCollection` 或控件会抛跨线程异常。必须用 `Dispatcher` 切回 UI 线程：

```csharp
_service.MessageReceived += (topic, payload) =>
{
    Dispatcher.Invoke(() =>
    {
        Messages.Add($"[{DateTime.Now:HH:mm:ss}] {topic}: {payload}");
    });
};
```

如果使用 MVVM，也可以在 ViewModel 中通过 `BindingOperations.EnableCollectionSynchronization` 允许后台线程更新集合，但 `Dispatcher.Invoke` 更直接、更不容易踩坑。



**2. 客户端 ID 唯一**：`WithClientId` 必须保证每个 WPF 实例不同；如果两个客户端用同一个 ClientId 连接，Broker 会踢掉前一个。

**3. `CleanSession(false)` + 固定 ClientId**：配合使用可以在短暂断线期间让 Broker 保留会话和未确认的 QoS 1/2 消息，重连后消息不会全部丢失。但**订阅状态是否恢复取决于 Broker 和客户端实现**，5.x 下仍建议重连后显式重新订阅（上面代码已处理）。

**4. TLS 连接**：如果使用 8883，把 `.WithTcpServer(_host, _port)` 后追加 `.WithTlsOptions(o => o.UseTls())`。自签名证书测试时可加证书校验回调临时放行，生产环境应导入 CA 或使用受信任证书。

**5. 4.x 用户的简化路径**：如果你停留在 4.x，可以使用 `ManagedMqttClient`，通过 `WithAutoReconnectDelay` 获得自动重连，`EnqueueAsync` 获得离线队列，重连后它会自动重新订阅。但 5.x 已移除这些能力，长期项目建议直接按 5.x 的手动重连模式设计，避免后续升级断层。

---

## 4、测试验证

1. 服务端启动后，用 `mosquitto_sub` 订阅测试主题：

```bash
docker exec -it mosquitto mosquitto_sub -h localhost -t "wpf/test" -u wpf_user -P YourStrongPassword -v
```

2. WPF 程序连接后发布一条消息到 `wpf/test`，观察 `mosquitto_sub` 是否输出。
3. 反过来，用 `mosquitto_pub` 向 `wpf/test` 发布，观察 WPF 界面是否收到消息。

```bash
docker exec -it mosquitto mosquitto_pub -h localhost -t "wpf/test" -m "hello from broker" -u wpf_user -P YourStrongPassword
```

如果 WPF 收到消息但界面不更新，优先检查是否遗漏了 `Dispatcher.Invoke`；如果连接被拒绝，优先检查 `allow_anonymous false` 与 `password_file` 是否同时生效，以及用户名密码是否用 `mosquitto_passwd` 正确生成。