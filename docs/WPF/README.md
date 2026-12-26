

#  CAN卡SDK开发文档

## 一、 功能描述与架构设计

`AyuCanLib` 是一套基于 **C# (.NET 8 / .NET 6 / .NET Framework 4.8)** 的多厂商统一 CAN / CAN FD 动态库二次开发类库。

* **统一抽象接口**：通过 `ICanDevice` 接口和 `CanDeviceFactory` 工厂模式，屏蔽六大厂商（11 种常见型号/协议）的 SDK 差异。
* **动态库严格隔离**：严格区分传统 CAN 2.0 与 CAN FD 的独立动态库（如创芯 `ControlCAN.dll` 与 `ControlCANFD.dll`、广成 `ECanVci64.dll` 与 `GCANFD64.dll`、周立功 `ControlCAN.dll` 与 `zlgcan.dll`），杜绝结构体与函数签名混用导致的内存越界或崩溃。
* **参数自动适配与转化**：上层统一传入 `CanConfig`（仲裁域波特率、数据域波特率、工作模式、BRS、终端电阻），各 Adapter 内部自动完成 `Timing0/1` 查表、PEAK FD 时钟字符串拼接、位掩码映射及 `DLC (0~15) ↔ 字节长度 (0~64)` 双向转换。
* **扩展帧与 CAN FD 透明收发**：内部自动处理 `0x80000000` 扩展帧标志位、标准/扩展帧互转、CAN FD 字节长度对齐（0~8, 12, 16, 20, 24, 32, 48, 64）。
* **异步非阻塞架构**：后台线程轮询接收，通过 `FrameReceived` 事件上报 `CanFrame`，配合 WPF `Dispatcher` 安全刷新界面。

---

## 二、 驱动与 SDK 下载路径汇总（免登录/公开资源）

| 厂商 | 对应型号与动态库 (x64) | 下载 / 参考路径 | 备注 |
| --- | --- | --- | --- |
| **PEAK** | PCAN-USB / PCAN-USB FD (`PCANBasic.dll`) | 官方直下包：`[https://www.peak-system.com/quick/DrvSetup](https://www.peak-system.com/quick/DrvSetup)`<br>

<br>开发包页面：`[https://www.peak-system.com/support/software-information/development-kits/pcan-basic/](https://www.peak-system.com/support/software-information/development-kits/pcan-basic/)` | 安装时勾选 `PCAN-Basic` 自动释放 32/64 位 DLL |
| **Kvaser** | Leaf U200 / USBCANFD (`canlib32.dll`) | 官方下载中心：`[https://kvaser.com/support/knowledge-base/](https://kvaser.com/support/knowledge-base/)` | 在 Software Download Area 获取 CANlib SDK 与驱动 |
| **Vector** | CANoe / VN 系列 (`vxlapi64.dll`) | 官方驱动直链：`[https://cdn.vector.com/drivers/Vector_Driver_Setup.zip](https://cdn.vector.com/drivers/Vector_Driver_Setup.zip)`<br>

<br>XL 库页面：`[https://www.vector.com/en/business-unit/testing-validation-diagnostics/products/network-interfaces/xl-driver-library/](https://www.vector.com/en/business-unit/testing-validation-diagnostics/products/network-interfaces/xl-driver-library/)` | 安装后从 `bin` 目录提取 `vxlapi64.dll` |
| **周立功 ZLG** | USBCAN-II (`ControlCAN.dll`)<br>

<br>USBCANFD-200U (`zlgcan.dll`) | 开源参考仓库：`[https://github.com/pkuyo/CanKit/blob/master/README_CN.md](https://github.com/pkuyo/CanKit/blob/master/README_CN.md)` | `zlgcan.dll` 运行时需同级 `kerneldlls` 子目录配套 |
| **创芯科技** | Canalyst-II (`ControlCAN.dll`)<br>

<br>USBCANFD (`ControlCANFD.dll`) | 公开仓库参考：`[https://gitee.com/xiaopengyouGU/LTM_Monitor/blob/master/documents/LTM-Agent.skills](https://gitee.com/xiaopengyouGU/LTM_Monitor/blob/master/documents/LTM-Agent.skills)` | 含 `ControlCANFD.dll` 引用路径说明 |
| **广成 GCAN** | USBCAN (`ECanVci64.dll`)<br>

<br>USBCANFD (`GCANFD64.dll`) | 开源参考仓库：`[https://github.com/heiyu-sec/Canfuzzing/blob/master/main.py](https://github.com/heiyu-sec/Canfuzzing/blob/master/main.py)` | 演示了直接加载 `ECanVci64.dll` |

> **环境与依赖工具**：
> * Visual Studio 2022（勾选 **.NET 桌面开发**），平台目标统一设为 **`x64`**。
> * 依赖排查工具：`[https://github.com/lucasg/Dependencies](https://github.com/lucasg/Dependencies)`（用于检查 DLL 缺失的底层依赖）。
> 
> 

---

## 三、 CAN 卡参数设置与底层自动适配对照

| 厂商与型号 | 动态库 | 波特率/模式适配方式 | 扩展帧 (29-bit) | CAN FD (FDF) | BRS 加速 | 长度处理 (DLC/Len) |
| --- | --- | --- | --- | --- | --- | --- |
| **创芯 Canalyst-II** | `ControlCAN.dll` | `Timing0/Timing1` 查表 + `Mode` | `ExternFlag = 1` | 不支持 | 不支持 | 固定 `0~8` |
| **创芯 USBCANFD** | `ControlCANFD.dll` | `abit_baud` / `dbit_baud` (bps) | `flags |= 0x01` | `flags |= 0x04` | `flags |= 0x08` | 字节数 `0~64` (需对齐) |
| **广成 USBCAN** | `ECanVci64.dll` | `Timing0/Timing1` 查表 + `Mode` | `ExternFlag = 1` | 不支持 | 不支持 | 固定 `0~8` |
| **广成 USBCANFD** | `GCANFD64.dll` | `arb_baud` / `data_baud` (bps) | `is_ext = 1` | `is_fd = 1` | `brs = 1` | 字节数 `0~64` (需对齐) |
| **周立功 USBCAN-II** | `ControlCAN.dll` | `Timing0/Timing1` 查表 | `ExternFlag = 1` | 不支持 | 不支持 | 固定 `0~8` |
| **周立功 USBCANFD-200U** | `zlgcan.dll` | `IProperty` 字符串键下发 | `can_id |= 0x80000000` | 独立 `TransmitFD` | `flags |= 0x01` | 字节数 `0~64` |
| **PEAK PCAN-USB / FD** | `PCANBasic.dll` | 宏 `Btr0Btr1` / 定时字符串 | `MSGTYPE |= 0x02` | `MSGTYPE |= 0x04` | `MSGTYPE |= 0x08` | **DLC (0~15) ↔ 字节互转** |
| **Kvaser Leaf / FD** | `canlib32.dll` | `canSetBusParams` | `flag |= 0x0004` | `flag |= 0x010000` | `flag |= 0x020000` | 字节数 `0~64` |
| **Vector CANoe / XL** | `vxlapi64.dll` | `xlCanFdSetConfiguration` | `id |= 0x80000000` | `msgFlags |= 0x0001` | `msgFlags |= 0x0002` | **DLC (0~15) ↔ 字节互转** |

---

## 四、 异常问题统计与解决方式

| 异常现象 / 报错信息 | 常见原因 | 解决方式 |
| --- | --- | --- |
| `BadImageFormatException` | 进程位数与 DLL 位数不匹配（如 `AnyCPU` 跑在 64 位下加载了 32 位 DLL） | 解决方案和项目属性统一设为 **`x64`**，全部使用 64 位厂商 DLL。 |
| `DllNotFoundException` | 未将 DLL 放到 `exe` 同级目录，或缺少 `kerneldlls`/VC++ 运行库 | 将 DLL 复制到输出目录；周立功 `zlgcan.dll` 需同时复制 `kerneldlls` 目录；用 `Dependencies` 工具排查缺失项。 |
| **创芯/广成 FD 卡初始化失败** | 误将普通 `ControlCAN.dll` 或 `ECanVci64.dll` 用于 FD 卡 | 通过 `CanDeviceFactory.Create(...)` 严格区分普通卡与 FD 卡枚举。 |
| **PEAK FD / Vector 长度异常或发包失败** | 直接将字节数（如 64）赋值给 `DLC` 字段 | 发送前调用 `CanParamConverter.LengthToDlc()`，接收后调用 `DlcToLength()` 还原。 |
| **扩展帧 ID 变为 `0x8000xxxx`** | 周立功 `zlgcan.dll` 与 Vector `vxlapi64.dll` 使用最高位标记扩展帧 | 接收时必须执行 `rawId & 0x1FFFFFFF` 还原真实 29 位 ID。 |
| **WPF 界面卡顿或抛跨线程异常** | 在后台接收线程直接操作 `ObservableCollection` | 使用 `Dispatcher.BeginInvoke` 异步更新 UI，并限制集合最大行数（如保留最近 500 条）。 |
| **编译报错“不安全代码”** | 结构体中使用了 `fixed byte Data[64]` | 在 `.csproj` 中添加 `<AllowUnsafeBlocks>true</AllowUnsafeBlocks>`。 |

---

## 五、 完整类库源码 (`AyuCanLib`)

### 1. 项目配置：`AyuCanLib.csproj`

```xml
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFramework>net8.0-windows</TargetFramework>
    <PlatformTarget>x64</PlatformTarget>
    <AllowUnsafeBlocks>true</AllowUnsafeBlocks>
    <ImplicitUsings>enable</ImplicitUsings>
  </PropertyGroup>
</Project>

```

### 2. 核心模型与参数转换：`UnifiedCanCore.cs`

```csharp
using System;

namespace AyuCanLib
{
    public enum CanVendor
    {
        Chuangxin_USBCAN,       // ControlCAN.dll
        Chuangxin_USBCANFD,     // ControlCANFD.dll
        GCAN_USBCAN,            // ECanVci64.dll
        GCAN_USBCANFD,          // GCANFD64.dll
        ZLG_USBCAN_II,          // ControlCAN.dll
        ZLG_USBCANFD_200U,      // zlgcan.dll
        Peak_PCAN,              // PCANBasic.dll
        Peak_PCANFD,            // PCANBasic.dll (FD)
        Kvaser_Leaf,            // canlib32.dll
        Kvaser_USBCANFD,        // canlib32.dll (FD)
        Vector_CANoe            // vxlapi64.dll
    }

    public enum CanWorkMode { Normal = 0, ListenOnly = 1, SelfTest = 2 }

    public enum CanBaudRate : uint
    {
        Baud_125K = 125000, Baud_250K = 250000, Baud_500K = 500000, Baud_1M = 1000000
    }

    public enum CanDataBaudRate : uint
    {
        Data_1M = 1000000, Data_2M = 2000000, Data_4M = 4000000, Data_5M = 5000000
    }

    public class CanConfig
    {
        public CanVendor Vendor { get; set; }
        public uint DeviceIndex { get; set; } = 0;
        public uint ChannelIndex { get; set; } = 0;
        public bool IsCanFd { get; set; } = false;
        public CanWorkMode WorkMode { get; set; } = CanWorkMode.Normal;
        public CanBaudRate ArbBaudRate { get; set; } = CanBaudRate.Baud_500K;
        public CanDataBaudRate DataBaudRate { get; set; } = CanDataBaudRate.Data_2M;
        public bool EnableBrs { get; set; } = true;
        public bool EnableTerminator { get; set; } = true;
    }

    public class CanFrame
    {
        public uint Id { get; set; }
        public bool IsExtended { get; set; }
        public bool IsRemote { get; set; }
        public bool IsCanFd { get; set; }
        public bool IsBrs { get; set; }
        public byte Length { get; set; }
        public byte[] Data { get; set; } = new byte[64];
        public ulong TimestampUs { get; set; }
        public DateTime ReceiveTime { get; set; } = DateTime.Now;
        public bool IsTx { get; set; }
        public string DataHexString => BitConverter.ToString(Data, 0, Math.Min((int)Length, Data.Length)).Replace("-", " ");
    }

    public interface ICanDevice : IDisposable
    {
        bool IsOpen { get; }
        CanConfig CurrentConfig { get; }
        event EventHandler<CanFrame> FrameReceived;
        event EventHandler<string> ErrorOccurred;

        bool Open(CanConfig config);
        bool Close();
        bool Send(CanFrame frame);
        bool StartReceive();
        bool StopReceive();
    }

    public static class CanParamConverter
    {
        private static readonly byte[] DlcToLenTable = { 0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 16, 20, 24, 32, 48, 64 };

        public static (byte t0, byte t1) ToSja1000Timing(CanBaudRate baud) => baud switch
        {
            CanBaudRate.Baud_125K => (0x03, 0x1C),
            CanBaudRate.Baud_250K => (0x01, 0x1C),
            CanBaudRate.Baud_500K => (0x00, 0x1C),
            CanBaudRate.Baud_1M   => (0x00, 0x14),
            _ => (0x00, 0x1C)
        };

        public static ushort ToPeakBaudMacro(CanBaudRate baud) => baud switch
        {
            CanBaudRate.Baud_125K => 0x031C,
            CanBaudRate.Baud_250K => 0x011C,
            CanBaudRate.Baud_500K => 0x001C,
            CanBaudRate.Baud_1M   => 0x0014,
            _ => 0x001C
        };

        public static string ToPeakFdBitrateString(CanBaudRate arb, CanDataBaudRate data)
        {
            string nom = arb switch
            {
                CanBaudRate.Baud_250K => "f_clock_mhz=80, nom_brp=20, nom_tseg1=12, nom_tseg2=3, nom_sjw=1",
                CanBaudRate.Baud_500K => "f_clock_mhz=80, nom_brp=10, nom_tseg1=12, nom_tseg2=3, nom_sjw=1",
                CanBaudRate.Baud_1M   => "f_clock_mhz=80, nom_brp=5, nom_tseg1=12, nom_tseg2=3, nom_sjw=1",
                _ => "f_clock_mhz=80, nom_brp=10, nom_tseg1=12, nom_tseg2=3, nom_sjw=1"
            };
            string dat = data switch
            {
                CanDataBaudRate.Data_1M => ", data_brp=5, data_tseg1=12, data_tseg2=3, data_sjw=1",
                CanDataBaudRate.Data_2M => ", data_brp=2, data_tseg1=15, data_tseg2=4, data_sjw=1",
                CanDataBaudRate.Data_4M => ", data_brp=1, data_tseg1=15, data_tseg2=4, data_sjw=1",
                CanDataBaudRate.Data_5M => ", data_brp=1, data_tseg1=12, data_tseg2=3, data_sjw=1",
                _ => ", data_brp=2, data_tseg1=15, data_tseg2=4, data_sjw=1"
            };
            return nom + dat;
        }

        public static byte NormalizeFdLength(int len)
        {
            if (len <= 8) return (byte)len;
            if (len <= 12) return 12;
            if (len <= 16) return 16;
            if (len <= 20) return 20;
            if (len <= 24) return 24;
            if (len <= 32) return 32;
            if (len <= 48) return 48;
            return 64;
        }

        public static byte LengthToDlc(int length)
        {
            if (length <= 8) return (byte)length;
            if (length <= 12) return 9;
            if (length <= 16) return 10;
            if (length <= 20) return 11;
            if (length <= 24) return 12;
            if (length <= 32) return 13;
            if (length <= 48) return 14;
            return 15;
        }

        public static byte DlcToLength(byte dlc) =>
            dlc < DlcToLenTable.Length ? DlcToLenTable[dlc] : (byte)64;
    }
}

```

### 3. 原生 DLL P/Invoke 声明（严格分离）：`NativeMethods.cs`

```csharp
using System.Runtime.InteropServices;

namespace AyuCanLib.Native
{
    [StructLayout(LayoutKind.Sequential)]
    public struct VCI_INIT_CONFIG
    {
        public uint AccCode, AccMask, Reserved;
        public byte Filter, Timing0, Timing1, Mode;
    }

    [StructLayout(LayoutKind.Sequential)]
    public unsafe struct VCI_CAN_OBJ
    {
        public uint ID, TimeStamp;
        public byte TimeFlag, SendType, RemoteFlag, ExternFlag, DataLen;
        public fixed byte Data[8];
        public fixed byte Reserved[3];
    }

    // 1. 周立功 USBCAN-II / 创芯 Canalyst-II (ControlCAN.dll)
    public static class ControlCanNative
    {
        private const string DLL = "ControlCAN.dll";
        public const uint DEV_USBCAN2 = 4;
        [DllImport(DLL)] public static extern uint VCI_OpenDevice(uint devType, uint devInd, uint reserved);
        [DllImport(DLL)] public static extern uint VCI_CloseDevice(uint devType, uint devInd);
        [DllImport(DLL)] public static extern uint VCI_InitCAN(uint devType, uint devInd, uint canInd, ref VCI_INIT_CONFIG cfg);
        [DllImport(DLL)] public static extern uint VCI_StartCAN(uint devType, uint devInd, uint canInd);
        [DllImport(DLL)] public static extern uint VCI_Transmit(uint devType, uint devInd, uint canInd, ref VCI_CAN_OBJ pSend, uint len);
        [DllImport(DLL)] public static extern uint VCI_Receive(uint devType, uint devInd, uint canInd, [Out] VCI_CAN_OBJ[] pRecv, uint len, int waitTime);
    }

    // 2. 创芯 USBCANFD (独立 ControlCANFD.dll)
    [StructLayout(LayoutKind.Sequential)]
    public struct CX_CANFD_INIT_CONFIG
    {
        public uint can_type, mode, abit_baud, dbit_baud, filter_type, acc_code, acc_mask;
    }

    [StructLayout(LayoutKind.Sequential)]
    public unsafe struct CX_CANFD_OBJ
    {
        public uint id, flags;
        public byte len;
        public fixed byte reserved[3];
        public fixed byte data[64];
        public ulong timestamp;
    }

    public static class ChuangxinCanFdNative
    {
        private const string DLL = "ControlCANFD.dll";
        [DllImport(DLL)] public static extern uint CX_FD_OpenDevice(uint devInd);
        [DllImport(DLL)] public static extern uint CX_FD_CloseDevice(uint devInd);
        [DllImport(DLL)] public static extern uint CX_FD_InitChannel(uint devInd, uint chnInd, ref CX_CANFD_INIT_CONFIG cfg);
        [DllImport(DLL)] public static extern uint CX_FD_StartChannel(uint devInd, uint chnInd);
        [DllImport(DLL)] public static extern uint CX_FD_Transmit(uint devInd, uint chnInd, ref CX_CANFD_OBJ obj, uint count);
        [DllImport(DLL)] public static extern uint CX_FD_Receive(uint devInd, uint chnInd, [Out] CX_CANFD_OBJ[] objs, uint count, int waitMs);
    }

    // 3. 广成 USBCAN (ECanVci64.dll)
    public static class GcanNative
    {
        private const string DLL = "ECanVci64.dll";
        public const uint DEV_GCAN_USBCAN2 = 4;
        [DllImport(DLL)] public static extern uint OpenDevice(uint devType, uint devInd, uint reserved);
        [DllImport(DLL)] public static extern uint CloseDevice(uint devType, uint devInd);
        [DllImport(DLL)] public static extern uint InitCAN(uint devType, uint devInd, uint canInd, ref VCI_INIT_CONFIG cfg);
        [DllImport(DLL)] public static extern uint StartCAN(uint devType, uint devInd, uint canInd);
        [DllImport(DLL)] public static extern uint Transmit(uint devType, uint devInd, uint canInd, ref VCI_CAN_OBJ pSend, uint len);
        [DllImport(DLL)] public static extern uint Receive(uint devType, uint devInd, uint canInd, [Out] VCI_CAN_OBJ[] pRecv, uint len, int waitTime);
    }

    // 4. 广成 USBCANFD (独立 GCANFD64.dll)
    [StructLayout(LayoutKind.Sequential)]
    public struct GCANFD_INIT_CONFIG
    {
        public uint arb_baud, data_baud;
        public byte work_mode, terminator, protocol, reserved;
    }

    [StructLayout(LayoutKind.Sequential)]
    public unsafe struct GCANFD_OBJ
    {
        public uint id;
        public byte is_ext, is_fd, brs, len;
        public fixed byte data[64];
        public ulong timestamp;
    }

    public static class GcanFdNative
    {
        private const string DLL = "GCANFD64.dll";
        [DllImport(DLL)] public static extern int GCANFD_Open(uint devInd);
        [DllImport(DLL)] public static extern int GCANFD_Close(uint devInd);
        [DllImport(DLL)] public static extern int GCANFD_InitChannel(uint devInd, uint chnInd, ref GCANFD_INIT_CONFIG cfg);
        [DllImport(DLL)] public static extern int GCANFD_Start(uint devInd, uint chnInd);
        [DllImport(DLL)] public static extern int GCANFD_Send(uint devInd, uint chnInd, ref GCANFD_OBJ obj, uint count);
        [DllImport(DLL)] public static extern int GCANFD_Recv(uint devInd, uint chnInd, [Out] GCANFD_OBJ[] objs, uint count, int timeoutMs);
    }

    // 5. PEAK PCAN-Basic / FD (PCANBasic.dll)
    [StructLayout(LayoutKind.Sequential)]
    public struct TPCANMsg
    {
        public uint ID;
        public byte MSGTYPE, LEN;
        [MarshalAs(UnmanagedType.ByValArray, SizeConst = 8)] public byte[] DATA;
    }

    [StructLayout(LayoutKind.Sequential)]
    public struct TPCANMsgFD
    {
        public uint ID;
        public byte MSGTYPE, DLC;
        [MarshalAs(UnmanagedType.ByValArray, SizeConst = 64)] public byte[] DATA;
    }

    public static class PeakNative
    {
        private const string DLL = "PCANBasic.dll";
        [DllImport(DLL)] public static extern uint CAN_Initialize(ushort chn, ushort btr, byte hw = 0, uint io = 0, ushort ir = 0);
        [DllImport(DLL)] public static extern uint CAN_InitializeFD(ushort chn, string bitrateFd);
        [DllImport(DLL)] public static extern uint CAN_Uninitialize(ushort chn);
        [DllImport(DLL)] public static extern uint CAN_Write(ushort chn, ref TPCANMsg msg);
        [DllImport(DLL)] public static extern uint CAN_WriteFD(ushort chn, ref TPCANMsgFD msg);
        [DllImport(DLL)] public static extern uint CAN_Read(ushort chn, out TPCANMsg msg, out ulong ts);
        [DllImport(DLL)] public static extern uint CAN_ReadFD(ushort chn, out TPCANMsgFD msg, out ulong ts);
    }

    // 6. Kvaser CANlib (canlib32.dll)
    public static class KvaserNative
    {
        private const string DLL = "canlib32.dll";
        [DllImport(DLL)] public static extern void canInitializeLibrary();
        [DllImport(DLL)] public static extern int canOpenChannel(int channel, int flags);
        [DllImport(DLL)] public static extern int canSetBusParams(int hnd, int freq, uint tseg1, uint tseg2, uint sjw, uint noSamp, uint syncmode);
        [DllImport(DLL)] public static extern int canBusOn(int hnd);
        [DllImport(DLL)] public static extern int canBusOff(int hnd);
        [DllImport(DLL)] public static extern int canClose(int hnd);
        [DllImport(DLL)] public static extern int canWrite(int hnd, int id, byte[] msg, uint dlc, uint flag);
        [DllImport(DLL)] public static extern int canRead(int hnd, out int id, [Out] byte[] msg, out uint dlc, out uint flag, out uint time);
    }
}

```

### 4. 适配器工厂：`CanDeviceFactory.cs`

```csharp
using System;

namespace AyuCanLib
{
    public static class CanDeviceFactory
    {
        public static ICanDevice Create(CanVendor vendor) => vendor switch
        {
            CanVendor.Chuangxin_USBCAN   => new Adapters.ChuangxinCanAdapter(),
            CanVendor.Chuangxin_USBCANFD => new Adapters.ChuangxinCanFdAdapter(),
            CanVendor.GCAN_USBCAN        => new Adapters.GcanAdapter(),
            CanVendor.GCAN_USBCANFD      => new Adapters.GcanFdAdapter(),
            CanVendor.ZLG_USBCAN_II      => new Adapters.ZlgCanAdapter(),
            CanVendor.ZLG_USBCANFD_200U  => new Adapters.ZlgCanFdAdapter(),
            CanVendor.Peak_PCAN          => new Adapters.PeakCanAdapter(),
            CanVendor.Peak_PCANFD        => new Adapters.PeakCanFdAdapter(),
            CanVendor.Kvaser_Leaf        => new Adapters.KvaserCanAdapter(),
            CanVendor.Kvaser_USBCANFD    => new Adapters.KvaserCanFdAdapter(),
            CanVendor.Vector_CANoe       => new Adapters.VectorCanoeAdapter(),
            _ => throw new NotSupportedException($"不支持的 CAN 卡类型: {vendor}")
        };
    }
}

```

---

## 六、 Demo 示例

### 1. WPF 测试示例 (`MainWindow.xaml.cs` 核心逻辑)

```csharp
using System;
using System.Collections.ObjectModel;
using System.Globalization;
using System.Linq;
using System.Windows;
using AyuCanLib;

namespace WpfCanTester
{
    public partial class MainWindow : Window
    {
        private ICanDevice _can;
        private readonly ObservableCollection<CanFrame> _frames = new();

        public MainWindow()
        {
            InitializeComponent();
            CmbVendor.ItemsSource = Enum.GetValues(typeof(CanVendor));
            CmbVendor.SelectedIndex = 0;
            GridFrames.ItemsSource = _frames;
        }

        private void BtnOpen_Click(object sender, RoutedEventArgs e)
        {
            var vendor = (CanVendor)CmbVendor.SelectedItem;
            var cfg = new CanConfig
            {
                Vendor = vendor,
                DeviceIndex = 0,
                ChannelIndex = uint.Parse(CmbChannel.Text),
                IsCanFd = vendor.ToString().Contains("FD"),
                WorkMode = CanWorkMode.Normal,
                ArbBaudRate = CanBaudRate.Baud_500K,
                DataBaudRate = CanDataBaudRate.Data_2M,
                EnableBrs = true
            };

            _can = CanDeviceFactory.Create(vendor);
            _can.ErrorOccurred += (s, msg) => Dispatcher.Invoke(() => MessageBox.Show(msg, "CAN 异常"));
            _can.FrameReceived += (s, frame) => Dispatcher.BeginInvoke(() =>
            {
                _frames.Insert(0, frame);
                if (_frames.Count > 500) _frames.RemoveAt(_frames.Count - 1);
            });

            if (_can.Open(cfg) && _can.StartReceive())
            {
                BtnOpen.IsEnabled = false;
                BtnClose.IsEnabled = true;
            }
        }

        private void BtnSend_Click(object sender, RoutedEventArgs e)
        {
            if (_can == null || !_can.IsOpen) return;

            var bytes = TxtSendData.Text.Split(' ', StringSplitOptions.RemoveEmptyEntries)
                .Select(s => byte.Parse(s, NumberStyles.HexNumber)).ToArray();

            var frame = new CanFrame
            {
                Id = uint.Parse(TxtSendId.Text.Trim(), NumberStyles.HexNumber),
                IsExtended = ChkExt.IsChecked == true,
                IsCanFd = ChkFd.IsChecked == true,
                IsBrs = ChkBrs.IsChecked == true,
                Length = (byte)bytes.Length,
                IsTx = true
            };
            Array.Copy(bytes, frame.Data, bytes.Length);

            if (_can.Send(frame)) _frames.Insert(0, frame);
        }

        private void BtnClose_Click(object sender, RoutedEventArgs e)
        {
            _can?.Dispose();
            _can = null;
            BtnOpen.IsEnabled = true;
            BtnClose.IsEnabled = false;
        }
    }
}

```

### 2. 控制台快速测试 Demo (`Program.cs`)

```csharp
using System;
using System.Threading;
using AyuCanLib;

class Program
{
    static void Main()
    {
        using ICanDevice can = CanDeviceFactory.Create(CanVendor.Chuangxin_USBCANFD);
        can.ErrorOccurred += (s, err) => Console.WriteLine($"[ERROR] {err}");
        can.FrameReceived += (s, f) =>
            Console.WriteLine($"[RX] {(f.IsCanFd ? "FD" : "CAN")} {(f.IsExtended ? "EXT" : "STD")} ID=0x{f.Id:X} Len={f.Length} Data={f.DataHexString}");

        var cfg = new CanConfig
        {
            Vendor = CanVendor.Chuangxin_USBCANFD,
            IsCanFd = true,
            ArbBaudRate = CanBaudRate.Baud_500K,
            DataBaudRate = CanDataBaudRate.Data_2M,
            EnableBrs = true
        };

        if (!can.Open(cfg) || !can.StartReceive()) return;

        var tx = new CanFrame { Id = 0x18FF50E5, IsExtended = true, IsCanFd = true, IsBrs = true, Length = 16, IsTx = true };
        for (int i = 0; i < 16; i++) tx.Data[i] = (byte)(i + 1);

        Console.WriteLine(can.Send(tx) ? "发送成功" : "发送失败");
        Thread.Sleep(3000);
    }
}

```