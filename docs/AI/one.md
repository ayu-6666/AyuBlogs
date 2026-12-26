# 工业相机二次开发
> 这是一套基于 **Visual Studio (MSVC)** 构建的**统一工业相机 DLL 动态库封装架构方案**。它通过抽象层（Strategy/Adapter 模式）屏蔽了**大恒（Daheng）、Basler、海康（Hikvision MVS）、SVS-Vistek** 四大厂商 SDK 的差异，向上层 C/C++ 和 Java (JNA) 提供完全一致的 C ABI 接口。

---

# 一、 整体工程目录结构

在 Visual Studio 中创建一个 **动态链接库 (DLL)** 项目（如 `UnifiedCameraSDK`），建议目录如下：

```text
UnifiedCameraSDK/
├── include/
│   ├── UnifiedCameraAPI.h      // 对外导出的纯 C 接口头文件（核心）
│   └── ICameraDevice.h         // 内部 C++ 抽象基类（屏蔽厂商差异）
├── src/
│   ├── UnifiedCameraAPI.cpp    // 导出函数实现与工厂路由
│   ├── Adapters/               // 各厂商 SDK 适配器实现
│   │   ├── HikCameraAdapter.cpp
│   │   ├── BaslerCameraAdapter.cpp
│   │   ├── DahengCameraAdapter.cpp
│   │   └── SvsCameraAdapter.cpp
├── demos/
│   ├── main.c                  // C 语言测试 Demo
│   └── CameraDemo.java         // Java (JNA) 测试 Demo
└── CMakeLists.txt / .vcxproj

```

---

# 二、 核心接口设计：`UnifiedCameraAPI.h`

> 为了兼容 **C 语言** 和 **Java JNA**，对外接口必须使用 `extern "C"`、`__stdcall`（或统一 `__cdecl`）以及**内存对齐固定 (`#pragma pack(push, 8)`)** 的 POD 结构体。

```c
#pragma once

#ifdef _WIN32
  #ifdef UNIFIED_CAMERA_EXPORTS
    #define CAM_API __declspec(dllexport)
  #else
    #define CAM_API __declspec(dllimport)
  #endif
  #define CAM_CALL __cdecl
#else
  #define CAM_API
  #define CAM_CALL
#endif

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#pragma pack(push, 8)

// 1. 相机厂商枚举
typedef enum {
    CAM_BRAND_UNKNOWN = 0,
    CAM_BRAND_HIKVISION = 1,   // 海康 MVS
    CAM_BRAND_BASLER    = 2,   // Basler Pylon
    CAM_BRAND_DAHENG    = 3,   // 大恒 Galaxy
    CAM_BRAND_SVS       = 4    // SVS-Vistek
} CameraBrand;

// 2. 像素格式枚举
typedef enum {
    PIX_FMT_MONO8   = 1,
    PIX_FMT_RGB8    = 2,
    PIX_FMT_BGR8    = 3,
    PIX_FMT_BAYER_RG8 = 4
} PixelFormat;

// 3. 入参结构体：相机参数 (CameraParameter)
typedef struct {
    int32_t width;              // 图像宽度 (ROI)
    int32_t height;             // 图像高度 (ROI)
    double  exposureTime;       // 曝光时间 (us)
    double  gain;               // 增益 (dB)
    double  frameRate;          // 帧率 (fps)
    int32_t triggerMode;        // 0: 连续采集, 1: 软触发/硬触发
    int32_t pixelFormat;        // 见 PixelFormat
} CameraParameter;

// 4. 出参结构体：相机信息 (CameraInfo)
typedef struct {
    int32_t brand;              // 厂商类型 (CameraBrand)
    char    modelName[64];      // 相机型号
    char    serialNumber[64];   // 序列号 (SN)
    char    ipAddress[32];      // IP 地址 (GigE相机)
    char    firmwareVer[32];    // 固件版本
    int32_t maxWidth;           // 传感器最大宽
    int32_t maxHeight;          // 传感器最大高
} CameraInfo;

// 5. 图像帧元数据 (回调传出)
typedef struct {
    uint64_t frameId;           // 帧号
    uint64_t timestamp;         // 时间戳 (us)
    int32_t  width;             // 实际宽
    int32_t  height;            // 实际高
    int32_t  pixelFormat;       // 像素格式
    uint32_t dataSize;          // 图像字节长度
} FrameMeta;

#pragma pack(pop)

// 句柄定义
typedef void* CameraHandle;

// 6. 实时采集图像回调函数指针
// pImageData: 图像裸数据指针 (注意: 回调返回后内部内存可能被覆盖，上层需拷贝)
// pMeta:      帧元数据
// pUserCtx:   用户自定义上下文指针
typedef void (CAM_CALL *FrameCallbackFunc)(
    const uint8_t* pImageData,
    const FrameMeta* pMeta,
    void* pUserCtx
);

// ================= 导出函数列表 =================

// 枚举所有在线的相机 (返回实际找到的相机数量)
CAM_API int32_t CAM_CALL Cam_EnumDevices(CameraInfo* outInfoList, int32_t maxCount);

// 根据序列号打开相机 (如果 brand 为 UNKNOWN 则自动遍历匹配)
CAM_API int32_t CAM_CALL Cam_Open(const char* serialNumber, CameraBrand brand, CameraHandle* outHandle);

// 获取相机详细信息 (出参: outInfo)
CAM_API int32_t CAM_CALL Cam_GetInfo(CameraHandle handle, CameraInfo* outInfo);

// 设置相机参数 (入参: inParam)
CAM_API int32_t CAM_CALL Cam_SetParameters(CameraHandle handle, const CameraParameter* inParam);

// 获取当前相机参数 (出参: outParam)
CAM_API int32_t CAM_CALL Cam_GetParameters(CameraHandle handle, CameraParameter* outParam);

// 注册实时采集回调函数指针
CAM_API int32_t CAM_CALL Cam_RegisterCallback(CameraHandle handle, FrameCallbackFunc cb, void* userCtx);

// 开始/停止采集
CAM_API int32_t CAM_CALL Cam_StartGrabbing(CameraHandle handle);
CAM_API int32_t CAM_CALL Cam_StopGrabbing(CameraHandle handle);

// 关闭并释放相机句柄
CAM_API int32_t CAM_CALL Cam_Close(CameraHandle handle);

#ifdef __cplusplus
}
#endif

```

---

# 三、 内部 C++ 抽象与 DLL 实现

#### 1. 内部抽象接口：`ICameraDevice.h`

```cpp
#pragma once
#include "UnifiedCameraAPI.h"

class ICameraDevice {
public:
    virtual ~ICameraDevice() = default;

    virtual int32_t Open(const char* serialNumber) = 0;
    virtual int32_t GetInfo(CameraInfo* outInfo) = 0;
    virtual int32_t SetParameters(const CameraParameter* inParam) = 0;
    virtual int32_t GetParameters(CameraParameter* outParam) = 0;
    virtual int32_t RegisterCallback(FrameCallbackFunc cb, void* userCtx) = 0;
    virtual int32_t StartGrabbing() = 0;
    virtual int32_t StopGrabbing() = 0;
    virtual int32_t Close() = 0;

protected:
    FrameCallbackFunc m_callback = nullptr;
    void*             m_userCtx  = nullptr;
};

```

#### 2. 导出接口实现与工厂路由：`UnifiedCameraAPI.cpp`

> 各厂商的实际 SDK 调用（`MV_CC_*`、`Pylon::*`、`GX*`、`SVCam*`）均封装在对应的 Adapter 类中。

```cpp
#define UNIFIED_CAMERA_EXPORTS
#include "UnifiedCameraAPI.h"
#include "ICameraDevice.h"
#include <cstring>
#include <memory>

// 前向声明各厂商适配器工厂方法（在各自 .cpp 中实现）
ICameraDevice* CreateHikCamera();
ICameraDevice* CreateBaslerCamera();
ICameraDevice* CreateDahengCamera();
ICameraDevice* CreateSvsCamera();

// 示例：这里以大恒/海康/Basler/SVS 模拟实现展示回调线程与结构体赋值
// 实际工程中请替换为对应厂商 SDK 的 Grab 回调函数
#include <thread>
#include <atomic>

class MockCameraAdapter : public ICameraDevice {
public:
    MockCameraAdapter(CameraBrand b) : m_brand(b), m_running(false) {
        std::memset(&m_info, 0, sizeof(m_info));
        m_info.brand = static_cast<int32_t>(b);
        m_info.maxWidth = 2448;
        m_info.maxHeight = 2048;
        strncpy_s(m_info.ipAddress, "192.168.1.100", 31);
        strncpy_s(m_info.firmwareVer, "V2.1.0", 31);
    }

    ~MockCameraAdapter() override { Close(); }

    int32_t Open(const char* serialNumber) override {
        strncpy_s(m_info.serialNumber, serialNumber ? serialNumber : "SN0001", 63);
        strncpy_s(m_info.modelName, "Industrial-Cam-Pro", 63);
        return 0;
    }

    int32_t GetInfo(CameraInfo* outInfo) override {
        if (!outInfo) return -1;
        *outInfo = m_info;
        return 0;
    }

    int32_t SetParameters(const CameraParameter* inParam) override {
        if (!inParam) return -1;
        m_param = *inParam;
        return 0;
    }

    int32_t GetParameters(CameraParameter* outParam) override {
        if (!outParam) return -1;
        *outParam = m_param;
        return 0;
    }

    int32_t RegisterCallback(FrameCallbackFunc cb, void* userCtx) override {
        m_callback = cb;
        m_userCtx = userCtx;
        return 0;
    }

    int32_t StartGrabbing() override {
        if (m_running) return 0;
        m_running = true;
        m_grabThread = std::thread([this]() {
            uint64_t fid = 0;
            const int w = m_param.width > 0 ? m_param.width : 640;
            const int h = m_param.height > 0 ? m_param.height : 480;
            const uint32_t size = w * h;
            uint8_t* dummyBuf = new uint8_t[size]();

            while (m_running) {
                if (m_callback) {
                    FrameMeta meta{};
                    meta.frameId = ++fid;
                    meta.timestamp = fid * 33333;
                    meta.width = w;
                    meta.height = h;
                    meta.pixelFormat = m_param.pixelFormat;
                    meta.dataSize = size;
                    // 触发上层回调
                    m_callback(dummyBuf, &meta, m_userCtx);
                }
                std::this_thread::sleep_for(std::chrono::milliseconds(33));
            }
            delete[] dummyBuf;
        });
        return 0;
    }

    int32_t StopGrabbing() override {
        m_running = false;
        if (m_grabThread.joinable()) m_grabThread.join();
        return 0;
    }

    int32_t Close() override {
        StopGrabbing();
        return 0;
    }

private:
    CameraBrand m_brand;
    CameraInfo m_info{};
    CameraParameter m_param{640, 480, 10000.0, 0.0, 30.0, 0, PIX_FMT_MONO8};
    std::atomic<bool> m_running;
    std::thread m_grabThread;
};

// ================= 四大厂商真实 SDK 接入点 =================
// 1. 海康 MVS: MV_CC_RegisterImageCallBackEx(m_hDev, HikNativeCB, this)
//    在 HikNativeCB 中转换 MV_FRAME_OUT_INFO_EX -> FrameMeta 并调用 m_callback
// 2. Basler Pylon: 继承 Pylon::CImageEventHandler，重写 OnImageGrabbed()
//    在 OnImageGrabbed 中转换 ptrGrabResult -> FrameMeta 并调用 m_callback
// 3. 大恒 Galaxy: GXRegisterCaptureCallback(m_hDev, this, DahengNativeCB)
//    在 DahengNativeCB 中转换 GX_FRAME_CALLBACK_PARAM -> FrameMeta 并调用 m_callback
// 4. SVS-Vistek: 注册 SVCam 的 Stream Callback (sv_stream_cb)
//    在回调中提取 buffer 指针与宽高后调用 m_callback

ICameraDevice* CreateCameraByBrand(CameraBrand brand) {
    switch (brand) {
        case CAM_BRAND_HIKVISION: return new MockCameraAdapter(CAM_BRAND_HIKVISION);
        case CAM_BRAND_BASLER:    return new MockCameraAdapter(CAM_BRAND_BASLER);
        case CAM_BRAND_DAHENG:    return new MockCameraAdapter(CAM_BRAND_DAHENG);
        case CAM_BRAND_SVS:       return new MockCameraAdapter(CAM_BRAND_SVS);
        default: return nullptr;
    }
}

// ================= C 导出函数实现 =================

CAM_API int32_t CAM_CALL Cam_EnumDevices(CameraInfo* outInfoList, int32_t maxCount) {
    if (!outInfoList || maxCount <= 0) return -1;
    // 实际工程中：依次调用 海康/Basler/大恒/SVS 的枚举函数，合并写入 outInfoList
    strncpy_s(outInfoList[0].serialNumber, "HIK123456", 63);
    outInfoList[0].brand = CAM_BRAND_HIKVISION;
    return 1;
}

CAM_API int32_t CAM_CALL Cam_Open(const char* serialNumber, CameraBrand brand, CameraHandle* outHandle) {
    if (!outHandle) return -1;
    ICameraDevice* dev = CreateCameraByBrand(brand);
    if (!dev) return -2;

    int32_t ret = dev->Open(serialNumber);
    if (ret != 0) {
        delete dev;
        return ret;
    }
    *outHandle = static_cast<CameraHandle>(dev);
    return 0;
}

CAM_API int32_t CAM_CALL Cam_GetInfo(CameraHandle handle, CameraInfo* outInfo) {
    if (!handle || !outInfo) return -1;
    return static_cast<ICameraDevice*>(handle)->GetInfo(outInfo);
}

CAM_API int32_t CAM_CALL Cam_SetParameters(CameraHandle handle, const CameraParameter* inParam) {
    if (!handle || !inParam) return -1;
    return static_cast<ICameraDevice*>(handle)->SetParameters(inParam);
}

CAM_API int32_t CAM_CALL Cam_GetParameters(CameraHandle handle, CameraParameter* outParam) {
    if (!handle || !outParam) return -1;
    return static_cast<ICameraDevice*>(handle)->GetParameters(outParam);
}

CAM_API int32_t CAM_CALL Cam_RegisterCallback(CameraHandle handle, FrameCallbackFunc cb, void* userCtx) {
    if (!handle) return -1;
    return static_cast<ICameraDevice*>(handle)->RegisterCallback(cb, userCtx);
}

CAM_API int32_t CAM_CALL Cam_StartGrabbing(CameraHandle handle) {
    if (!handle) return -1;
    return static_cast<ICameraDevice*>(handle)->StartGrabbing();
}

CAM_API int32_t CAM_CALL Cam_StopGrabbing(CameraHandle handle) {
    if (!handle) return -1;
    return static_cast<ICameraDevice*>(handle)->StopGrabbing();
}

CAM_API int32_t CAM_CALL Cam_Close(CameraHandle handle) {
    if (!handle) return -1;
    auto* dev = static_cast<ICameraDevice*>(handle);
    dev->Close();
    delete dev;
    return 0;
}

```

---

# 四、 C 语言测试 Demo：`main.c`

```c
#include <stdio.h>
#include <windows.h>
#include "UnifiedCameraAPI.h"

// 实时采集回调函数实现
void CAM_CALL OnFrameReceived(const uint8_t* pImageData, const FrameMeta* pMeta, void* pUserCtx) {
    const char* tag = (const char*)pUserCtx;
    printf("[%s] Frame #%llu | %dx%d | Size: %u bytes | FirstPixel: %u\n",
           tag, pMeta->frameId, pMeta->width, pMeta->height, pMeta->dataSize, pImageData[0]);
}

int main() {
    CameraHandle hCam = NULL;

    // 1. 打开海康相机
    if (Cam_Open("HIK123456", CAM_BRAND_HIKVISION, &hCam) != 0) {
        printf("Open camera failed!\n");
        return -1;
    }

    // 2. 获取 CameraInfo (出参)
    CameraInfo info = {0};
    Cam_GetInfo(hCam, &info);
    printf("Opened Camera -> Model: %s, SN: %s, IP: %s, Max: %dx%d\n",
           info.modelName, info.serialNumber, info.ipAddress, info.maxWidth, info.maxHeight);

    // 3. 设置 CameraParameter (入参)
    CameraParameter param = {0};
    param.width = 1280;
    param.height = 1024;
    param.exposureTime = 15000.0;
    param.gain = 5.0;
    param.frameRate = 30.0;
    param.triggerMode = 0; // 连续采集
    param.pixelFormat = PIX_FMT_MONO8;
    Cam_SetParameters(hCam, &param);

    // 4. 注册回调并开始采集
    Cam_RegisterCallback(hCam, OnFrameReceived, (void*)"MainCam");
    Cam_StartGrabbing(hCam);

    printf("Grabbing for 3 seconds...\n");
    Sleep(3000);

    // 5. 停止并释放
    Cam_StopGrabbing(hCam);
    Cam_Close(hCam);
    printf("Done.\n");
    return 0;
}

```

---

# 五、 Java (JNA) 调用 Demo：`CameraDemo.java`

> 使用 **JNA (Java Native Access)** 可以零 JNI 代码直接调用上述 DLL，并支持将 Java 接口对象映射为 C 回调函数指针。

> **Maven 依赖 (`pom.xml`)：**
> ```xml
> <dependency>
>     <groupId>net.java.dev.jna</groupId>
>     <artifactId>jna</artifactId>
>     <version>5.14.0</version>
> </dependency>
> 
> ```
> 
> 

```java
import com.sun.jna.*;
import com.sun.jna.ptr.PointerByReference;
import java.util.Arrays;
import java.util.List;

public class CameraDemo {

    // 1. 映射 C 结构体: CameraParameter (入参)
    public static class CameraParameter extends Structure {
        public int width;
        public int height;
        public double exposureTime;
        public double gain;
        public double frameRate;
        public int triggerMode;
        public int pixelFormat;

        @Override
        protected List<String> getFieldOrder() {
            return Arrays.asList("width", "height", "exposureTime", "gain", "frameRate", "triggerMode", "pixelFormat");
        }
    }

    // 2. 映射 C 结构体: CameraInfo (出参)
    public static class CameraInfo extends Structure {
        public int brand;
        public byte[] modelName = new byte[64];
        public byte[] serialNumber = new byte[64];
        public byte[] ipAddress = new byte[32];
        public byte[] firmwareVer = new byte[32];
        public int maxWidth;
        public int maxHeight;

        @Override
        protected List<String> getFieldOrder() {
            return Arrays.asList("brand", "modelName", "serialNumber", "ipAddress", "firmwareVer", "maxWidth", "maxHeight");
        }

        public String getModelNameStr() { return Native.toString(modelName); }
        public String getSerialStr()    { return Native.toString(serialNumber); }
        public String getIpStr()        { return Native.toString(ipAddress); }
    }

    // 3. 映射 C 结构体: FrameMeta
    public static class FrameMeta extends Structure {
        public long frameId;
        public long timestamp;
        public int width;
        public int height;
        public int pixelFormat;
        public int dataSize;

        @Override
        protected List<String> getFieldOrder() {
            return Arrays.asList("frameId", "timestamp", "width", "height", "pixelFormat", "dataSize");
        }
    }

    // 4. 映射回调函数指针: FrameCallbackFunc
    public interface FrameCallbackFunc extends Callback {
        void invoke(Pointer pImageData, FrameMeta pMeta, Pointer pUserCtx);
    }

    // 5. 加载 DLL 接口
    public interface UnifiedCameraLib extends Library {
        // 确保 UnifiedCameraSDK.dll 位于系统 PATH 或项目根目录
        UnifiedCameraLib INSTANCE = Native.load("UnifiedCameraSDK", UnifiedCameraLib.class);

        int Cam_Open(String serialNumber, int brand, PointerByReference outHandle);
        int Cam_GetInfo(Pointer handle, CameraInfo outInfo);
        int Cam_SetParameters(Pointer handle, CameraParameter inParam);
        int Cam_RegisterCallback(Pointer handle, FrameCallbackFunc cb, Pointer userCtx);
        int Cam_StartGrabbing(Pointer handle);
        int Cam_StopGrabbing(Pointer handle);
        int Cam_Close(Pointer handle);
    }

    public static void main(String[] args) throws InterruptedException {
        UnifiedCameraLib lib = UnifiedCameraLib.INSTANCE;
        PointerByReference handleRef = new PointerByReference();

        // 打开海康相机 (CAM_BRAND_HIKVISION = 1)
        if (lib.Cam_Open("HIK123456", 1, handleRef) != 0) {
            System.err.println("Open camera failed!");
            return;
        }
        Pointer hCam = handleRef.getValue();

        // 获取 CameraInfo (出参)
        CameraInfo info = new CameraInfo();
        lib.Cam_GetInfo(hCam, info);
        System.out.printf("Camera Info -> Model: %s, SN: %s, IP: %s, Max: %dx%d%n",
                info.getModelNameStr(), info.getSerialStr(), info.getIpStr(), info.maxWidth, info.maxHeight);

        // 设置 CameraParameter (入参)
        CameraParameter param = new CameraParameter();
        param.width = 1280;
        param.height = 1024;
        param.exposureTime = 12000.0;
        param.gain = 2.5;
        param.frameRate = 30.0;
        param.triggerMode = 0;
        param.pixelFormat = 1; // MONO8
        lib.Cam_SetParameters(hCam, param);

        // 定义并持有回调对象引用（防止被 GC 回收导致程序崩溃！）
        FrameCallbackFunc callback = (pImageData, pMeta, pUserCtx) -> {
            byte[] imgBytes = pImageData.getByteArray(0, pMeta.dataSize);
            System.out.printf("[Java CB] Frame #%d | %dx%d | bytes=%d | firstByte=%d%n",
                    pMeta.frameId, pMeta.width, pMeta.height, imgBytes.length, imgBytes[0] & 0xFF);
        };

        lib.Cam_RegisterCallback(hCam, callback, Pointer.NULL);
        lib.Cam_StartGrabbing(hCam);

        Thread.sleep(3000);

        lib.Cam_StopGrabbing(hCam);
        lib.Cam_Close(hCam);
        System.out.println("Done.");
    }
}

```

---

### 六、 Visual Studio + MSVC 编译与部署要点

1. **字符集与平台**：统一选择 `Release | x64`，字符集使用 `Multi-Byte` 或确保所有 C 字符串导出为 UTF-8 / ASCII。
2. **依赖 DLL 部署**：将四大厂商 SDK 的运行时 DLL（如 `MvCameraControl.dll`、`PylonBase_v*.dll`、`GxIAPI.dll`、`sv_gen_tl_x64.dll`）与你的 `UnifiedCameraSDK.dll` 放在同一目录或加入系统 `PATH`。
3. **JNA 回调防 GC**：Java 中注册的 `FrameCallbackFunc` 实例**必须作为成员变量或局部变量强引用保持**直到 `Cam_StopGrabbing` 和 `Cam_Close` 执行完毕，否则 JVM 垃圾回收会导致 C++ 底层回调野指针崩溃。