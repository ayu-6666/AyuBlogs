# 工业相机二次开发
> **AyuCameraSDK** 项目是基于MSVC  二次开发继承封装**海康（Hikvision MVS）、Basler（Pylon）、大恒（Galaxy）、SVS-Vistek** 等工业相机接口的动态库接口工程

## 1、 工程目录与 VS + MSVC 配置要点

```text
AyuCameraSDK/
├── include/
│   ├── AyuCameraAPI.h
│   └── IAyuCameraDevice.h
├── src/
│   ├── AyuCameraAPI.cpp
│   └── Adapters/
│       ├── CameraAdapters.h
│       └── CameraAdapters.cpp
└── demos/
    ├── demo_cpp.cpp
    ├── DemoCSharp.cs
    └── DemoJava.java

```

* **平台与宏**：统一 `x64`，DLL 工程预处理器定义 `AYU_CAMERA_EXPORTS`；接入真实 SDK 时再定义 `AYU_ENABLE_REAL_SDK` 并配置对应厂商头文件/库。
* **修复细节**：上一版模拟采图线程使用了 `detach()`，这里改为由基类/子类统一管理 `std::thread` 生命周期，并在 `StopGrabbing()` 中安全 `join()`，避免 DLL 卸载或析构时访问已销毁对象。

---

## 2、 AyuCameraSDK 动态库接口封装

### 2.1. 定义动态库接口

> - 创建头文件 - `include/AyuCameraAPI.h`

```c
#pragma once

#ifdef _WIN32
  #ifdef AYU_CAMERA_EXPORTS
    #define AYU_CAM_API __declspec(dllexport)
  #else
    #define AYU_CAM_API __declspec(dllimport)
  #endif
  #define AYU_CAM_CALL __cdecl
#else
  #define AYU_CAM_API
  #define AYU_CAM_CALL
#endif

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#pragma pack(push, 8)

typedef enum {
    AYU_CAM_BRAND_UNKNOWN   = 0,
    AYU_CAM_BRAND_HIKVISION = 1,
    AYU_CAM_BRAND_BASLER    = 2,
    AYU_CAM_BRAND_DAHENG    = 3,
    AYU_CAM_BRAND_SVS       = 4
} AyuCameraBrand;

typedef enum {
    AYU_PIX_FMT_MONO8     = 1,
    AYU_PIX_FMT_RGB8      = 2,
    AYU_PIX_FMT_BGR8      = 3,
    AYU_PIX_FMT_BAYER_RG8 = 4
} AyuPixelFormat;

typedef enum {
    AYU_OK               = 0,
    AYU_ERR_INVALID_ARG  = -1,
    AYU_ERR_UNSUPPORTED  = -2,
    AYU_ERR_OPEN_FAILED  = -3,
    AYU_ERR_PARAM_FAILED = -4,
    AYU_ERR_GRAB_FAILED  = -5,
    AYU_ERR_NOT_FOUND    = -6
} AyuStatusCode;

// 入参结构体：相机参数
typedef struct {
    int32_t width;
    int32_t height;
    double  exposureTime;       // us
    double  gain;               // dB
    double  frameRate;          // fps
    int32_t triggerMode;        // 0: 连续采集, 1: 触发采集
    int32_t pixelFormat;        // AyuPixelFormat
} AyuCameraParameter;

// 出参结构体：相机信息
typedef struct {
    int32_t brand;
    char    modelName[64];
    char    serialNumber[64];
    char    ipAddress[32];
    char    firmwareVer[32];
    int32_t maxWidth;
    int32_t maxHeight;
} AyuCameraInfo;

// 回调帧元数据
typedef struct {
    uint64_t frameId;
    uint64_t timestamp;
    int32_t  width;
    int32_t  height;
    int32_t  pixelFormat;
    uint32_t dataSize;
} AyuFrameMeta;

#pragma pack(pop)

typedef void* AyuCameraHandle;

// 实时采集回调函数指针
typedef void (AYU_CAM_CALL *AyuFrameCallbackFunc)(
    const uint8_t* pImageData,
    const AyuFrameMeta* pMeta,
    void* pUserCtx
);

AYU_CAM_API int32_t AYU_CAM_CALL AyuCam_EnumDevices(AyuCameraInfo* outInfoList, int32_t maxCount);
AYU_CAM_API int32_t AYU_CAM_CALL AyuCam_Open(const char* serialNumber, AyuCameraBrand brand, AyuCameraHandle* outHandle);
AYU_CAM_API int32_t AYU_CAM_CALL AyuCam_GetInfo(AyuCameraHandle handle, AyuCameraInfo* outInfo);
AYU_CAM_API int32_t AYU_CAM_CALL AyuCam_SetParameters(AyuCameraHandle handle, const AyuCameraParameter* inParam);
AYU_CAM_API int32_t AYU_CAM_CALL AyuCam_GetParameters(AyuCameraHandle handle, AyuCameraParameter* outParam);
AYU_CAM_API int32_t AYU_CAM_CALL AyuCam_RegisterCallback(AyuCameraHandle handle, AyuFrameCallbackFunc cb, void* userCtx);
AYU_CAM_API int32_t AYU_CAM_CALL AyuCam_StartGrabbing(AyuCameraHandle handle);
AYU_CAM_API int32_t AYU_CAM_CALL AyuCam_StopGrabbing(AyuCameraHandle handle);
AYU_CAM_API int32_t AYU_CAM_CALL AyuCam_Close(AyuCameraHandle handle);

#ifdef __cplusplus
}
#endif

```

### 2.2.定义相机设备接口文件

> - 相机设备接口
>
> `include/IAyuCameraDevice.h`

```cpp
#pragma once
#include "AyuCameraAPI.h"
#include <mutex>
#include <cstring>

class IAyuCameraDevice {
public:
    virtual ~IAyuCameraDevice() = default;

    virtual int32_t Open(const char* serialNumber) = 0;
    virtual int32_t GetInfo(AyuCameraInfo* outInfo) const = 0;
    virtual int32_t SetParameters(const AyuCameraParameter* inParam) = 0;
    virtual int32_t GetParameters(AyuCameraParameter* outParam) const = 0;
    virtual int32_t StartGrabbing() = 0;
    virtual int32_t StopGrabbing() = 0;
    virtual int32_t Close() = 0;

    void RegisterCallback(AyuFrameCallbackFunc cb, void* userCtx) {
        std::lock_guard<std::mutex> lock(m_cbMutex);
        m_callback = cb;
        m_userCtx  = userCtx;
    }

    // 供适配器或桥接层调用，统一完成锁外回调分发
    void DispatchFrame(const uint8_t* data, const AyuFrameMeta& meta) const {
        AyuFrameCallbackFunc cbCopy = nullptr;
        void* ctxCopy = nullptr;
        {
            std::lock_guard<std::mutex> lock(m_cbMutex);
            cbCopy = m_callback;
            ctxCopy = m_userCtx;
        }
        if (cbCopy && data && meta.dataSize > 0) {
            cbCopy(data, &meta, ctxCopy);
        }
    }

protected:
    static void CopySafe(char* dst, size_t dstSize, const char* src) {
        if (!dst || dstSize == 0) return;
        if (!src) { dst[0] = '\0'; return; }
        strncpy_s(dst, dstSize, src, _TRUNCATE);
    }

    AyuCameraInfo      m_info{};
    AyuCameraParameter m_param{ 1280, 1024, 10000.0, 0.0, 30.0, 0, AYU_PIX_FMT_MONO8 };

private:
    mutable std::mutex   m_cbMutex;
    AyuFrameCallbackFunc m_callback = nullptr;
    void*                m_userCtx  = nullptr;
};

```

### 2.3.定义统一的相机接口适配器

> - `src/Adapters/CameraAdapters.h`

```cpp
#pragma once
#include "IAyuCameraDevice.h"
#include <atomic>
#include <thread>

class StreamAdapterBase : public IAyuCameraDevice {
protected:
    void StartMockThread();
    void StopMockThread();

    std::atomic<bool> m_grabbing{ false };
    std::thread       m_grabThread;
};

class HikCameraAdapter final : public StreamAdapterBase {
public:
    HikCameraAdapter();
    ~HikCameraAdapter() override;

    int32_t Open(const char* serialNumber) override;
    int32_t GetInfo(AyuCameraInfo* outInfo) const override;
    int32_t SetParameters(const AyuCameraParameter* inParam) override;
    int32_t GetParameters(AyuCameraParameter* outParam) const override;
    int32_t StartGrabbing() override;
    int32_t StopGrabbing() override;
    int32_t Close() override;

private:
    static void __stdcall HikImageCallback(unsigned char* pData, void* pFrameInfo, void* pUser);
    void* m_handle = nullptr;
};

class BaslerCameraAdapter final : public StreamAdapterBase {
public:
    BaslerCameraAdapter();
    ~BaslerCameraAdapter() override;

    int32_t Open(const char* serialNumber) override;
    int32_t GetInfo(AyuCameraInfo* outInfo) const override;
    int32_t SetParameters(const AyuCameraParameter* inParam) override;
    int32_t GetParameters(AyuCameraParameter* outParam) const override;
    int32_t StartGrabbing() override;
    int32_t StopGrabbing() override;
    int32_t Close() override;
};

class DahengCameraAdapter final : public StreamAdapterBase {
public:
    DahengCameraAdapter();
    ~DahengCameraAdapter() override;

    int32_t Open(const char* serialNumber) override;
    int32_t GetInfo(AyuCameraInfo* outInfo) const override;
    int32_t SetParameters(const AyuCameraParameter* inParam) override;
    int32_t GetParameters(AyuCameraParameter* outParam) const override;
    int32_t StartGrabbing() override;
    int32_t StopGrabbing() override;
    int32_t Close() override;

private:
    static void __stdcall DahengFrameCallback(void* pFrameData);
    void* m_devHandle = nullptr;
};

class SvsCameraAdapter final : public StreamAdapterBase {
public:
    SvsCameraAdapter();
    ~SvsCameraAdapter() override;

    int32_t Open(const char* serialNumber) override;
    int32_t GetInfo(AyuCameraInfo* outInfo) const override;
    int32_t SetParameters(const AyuCameraParameter* inParam) override;
    int32_t GetParameters(AyuCameraParameter* outParam) const override;
    int32_t StartGrabbing() override;
    int32_t StopGrabbing() override;
    int32_t Close() override;
};

```

### 2.4.实现接口功能

> 实现相机接口功能`src/Adapters/CameraAdapters.cpp`

```cpp
#include "CameraAdapters.h"
#include <chrono>
#include <vector>

void StreamAdapterBase::StartMockThread() {
    if (m_grabbing.exchange(true)) return;
    m_grabThread = std::thread([this]() {
        const int w = m_param.width > 0 ? m_param.width : 640;
        const int h = m_param.height > 0 ? m_param.height : 480;
        const uint32_t channels = (m_param.pixelFormat == AYU_PIX_FMT_RGB8 || m_param.pixelFormat == AYU_PIX_FMT_BGR8) ? 3u : 1u;
        const uint32_t size = static_cast<uint32_t>(w) * static_cast<uint32_t>(h) * channels;
        std::vector<uint8_t> buf(size, 0x5A);
        uint64_t frameId = 0;

        while (m_grabbing.load()) {
            AyuFrameMeta meta{};
            meta.frameId = ++frameId;
            meta.timestamp = static_cast<uint64_t>(
                std::chrono::duration_cast<std::chrono::microseconds>(
                    std::chrono::steady_clock::now().time_since_epoch()).count());
            meta.width = w;
            meta.height = h;
            meta.pixelFormat = m_param.pixelFormat;
            meta.dataSize = size;
            buf[0] = static_cast<uint8_t>(frameId & 0xFF);

            DispatchFrame(buf.data(), meta);
            std::this_thread::sleep_for(std::chrono::milliseconds(33));
        }
    });
}

void StreamAdapterBase::StopMockThread() {
    m_grabbing.store(false);
    if (m_grabThread.joinable()) {
        m_grabThread.join();
    }
}

// ---------------- 海康 MVS ----------------
HikCameraAdapter::HikCameraAdapter() {
    m_info.brand = AYU_CAM_BRAND_HIKVISION;
    CopySafe(m_info.modelName, sizeof(m_info.modelName), "MV-CA050-20GM");
    CopySafe(m_info.ipAddress, sizeof(m_info.ipAddress), "192.168.1.10");
    CopySafe(m_info.firmwareVer, sizeof(m_info.firmwareVer), "Hik-V3.2.0");
    m_info.maxWidth = 2448; m_info.maxHeight = 2048;
}
HikCameraAdapter::~HikCameraAdapter() { Close(); }

int32_t HikCameraAdapter::Open(const char* serialNumber) {
    CopySafe(m_info.serialNumber, sizeof(m_info.serialNumber), serialNumber ? serialNumber : "HIK_SN_01");
#ifdef AYU_ENABLE_REAL_SDK
    // MV_CC_CreateHandle / MV_CC_OpenDevice / MV_CC_RegisterImageCallBackEx(m_handle, HikImageCallback, this)
#endif
    return AYU_OK;
}
int32_t HikCameraAdapter::GetInfo(AyuCameraInfo* outInfo) const {
    if (!outInfo) return AYU_ERR_INVALID_ARG;
    *outInfo = m_info; return AYU_OK;
}
int32_t HikCameraAdapter::SetParameters(const AyuCameraParameter* inParam) {
    if (!inParam) return AYU_ERR_INVALID_ARG;
    m_param = *inParam; return AYU_OK;
}
int32_t HikCameraAdapter::GetParameters(AyuCameraParameter* outParam) const {
    if (!outParam) return AYU_ERR_INVALID_ARG;
    *outParam = m_param; return AYU_OK;
}
void __stdcall HikCameraAdapter::HikImageCallback(unsigned char* pData, void* pFrameInfo, void* pUser) {
    auto* self = static_cast<HikCameraAdapter*>(pUser);
    if (!self || !pData || !pFrameInfo) return;
    // 真实 SDK 中将 MV_FRAME_OUT_INFO_EX 转为 AyuFrameMeta 后调用 self->DispatchFrame(...)
}
int32_t HikCameraAdapter::StartGrabbing() {
#ifdef AYU_ENABLE_REAL_SDK
    // MV_CC_StartGrabbing(m_handle)
#else
    StartMockThread();
#endif
    return AYU_OK;
}
int32_t HikCameraAdapter::StopGrabbing() {
    StopMockThread();
    return AYU_OK;
}
int32_t HikCameraAdapter::Close() { return StopGrabbing(); }

// ---------------- Basler Pylon ----------------
BaslerCameraAdapter::BaslerCameraAdapter() {
    m_info.brand = AYU_CAM_BRAND_BASLER;
    CopySafe(m_info.modelName, sizeof(m_info.modelName), "acA2440-35gm");
    CopySafe(m_info.ipAddress, sizeof(m_info.ipAddress), "192.168.1.20");
    CopySafe(m_info.firmwareVer, sizeof(m_info.firmwareVer), "Pylon-V7.3.0");
    m_info.maxWidth = 2448; m_info.maxHeight = 2048;
}
BaslerCameraAdapter::~BaslerCameraAdapter() { Close(); }

int32_t BaslerCameraAdapter::Open(const char* serialNumber) {
    CopySafe(m_info.serialNumber, sizeof(m_info.serialNumber), serialNumber ? serialNumber : "BAS_SN_01");
    return AYU_OK;
}
int32_t BaslerCameraAdapter::GetInfo(AyuCameraInfo* outInfo) const {
    if (!outInfo) return AYU_ERR_INVALID_ARG;
    *outInfo = m_info; return AYU_OK;
}
int32_t BaslerCameraAdapter::SetParameters(const AyuCameraParameter* inParam) {
    if (!inParam) return AYU_ERR_INVALID_ARG;
    m_param = *inParam; return AYU_OK;
}
int32_t BaslerCameraAdapter::GetParameters(AyuCameraParameter* outParam) const {
    if (!outParam) return AYU_ERR_INVALID_ARG;
    *outParam = m_param; return AYU_OK;
}
int32_t BaslerCameraAdapter::StartGrabbing() { StartMockThread(); return AYU_OK; }
int32_t BaslerCameraAdapter::StopGrabbing() { StopMockThread(); return AYU_OK; }
int32_t BaslerCameraAdapter::Close() { return StopGrabbing(); }

// ---------------- 大恒 Galaxy ----------------
DahengCameraAdapter::DahengCameraAdapter() {
    m_info.brand = AYU_CAM_BRAND_DAHENG;
    CopySafe(m_info.modelName, sizeof(m_info.modelName), "MER2-503-36GM");
    CopySafe(m_info.ipAddress, sizeof(m_info.ipAddress), "192.168.1.30");
    CopySafe(m_info.firmwareVer, sizeof(m_info.firmwareVer), "Galaxy-V2.4.0");
    m_info.maxWidth = 2448; m_info.maxHeight = 2048;
}
DahengCameraAdapter::~DahengCameraAdapter() { Close(); }

int32_t DahengCameraAdapter::Open(const char* serialNumber) {
    CopySafe(m_info.serialNumber, sizeof(m_info.serialNumber), serialNumber ? serialNumber : "DH_SN_01");
    return AYU_OK;
}
int32_t DahengCameraAdapter::GetInfo(AyuCameraInfo* outInfo) const {
    if (!outInfo) return AYU_ERR_INVALID_ARG;
    *outInfo = m_info; return AYU_OK;
}
int32_t DahengCameraAdapter::SetParameters(const AyuCameraParameter* inParam) {
    if (!inParam) return AYU_ERR_INVALID_ARG;
    m_param = *inParam; return AYU_OK;
}
int32_t DahengCameraAdapter::GetParameters(AyuCameraParameter* outParam) const {
    if (!outParam) return AYU_ERR_INVALID_ARG;
    *outParam = m_param; return AYU_OK;
}
void __stdcall DahengCameraAdapter::DahengFrameCallback(void* pFrameData) {
    if (!pFrameData) return;
}
int32_t DahengCameraAdapter::StartGrabbing() { StartMockThread(); return AYU_OK; }
int32_t DahengCameraAdapter::StopGrabbing() { StopMockThread(); return AYU_OK; }
int32_t DahengCameraAdapter::Close() { return StopGrabbing(); }

// ---------------- SVS-Vistek ----------------
SvsCameraAdapter::SvsCameraAdapter() {
    m_info.brand = AYU_CAM_BRAND_SVS;
    CopySafe(m_info.modelName, sizeof(m_info.modelName), "EXO249MGE");
    CopySafe(m_info.ipAddress, sizeof(m_info.ipAddress), "192.168.1.40");
    CopySafe(m_info.firmwareVer, sizeof(m_info.firmwareVer), "SVCam-V2.6.0");
    m_info.maxWidth = 2448; m_info.maxHeight = 2048;
}
SvsCameraAdapter::~SvsCameraAdapter() { Close(); }

int32_t SvsCameraAdapter::Open(const char* serialNumber) {
    CopySafe(m_info.serialNumber, sizeof(m_info.serialNumber), serialNumber ? serialNumber : "SVS_SN_01");
    return AYU_OK;
}
int32_t SvsCameraAdapter::GetInfo(AyuCameraInfo* outInfo) const {
    if (!outInfo) return AYU_ERR_INVALID_ARG;
    *outInfo = m_info; return AYU_OK;
}
int32_t SvsCameraAdapter::SetParameters(const AyuCameraParameter* inParam) {
    if (!inParam) return AYU_ERR_INVALID_ARG;
    m_param = *inParam; return AYU_OK;
}
int32_t SvsCameraAdapter::GetParameters(AyuCameraParameter* outParam) const {
    if (!outParam) return AYU_ERR_INVALID_ARG;
    *outParam = m_param; return AYU_OK;
}
int32_t SvsCameraAdapter::StartGrabbing() { StartMockThread(); return AYU_OK; }
int32_t SvsCameraAdapter::StopGrabbing() { StopMockThread(); return AYU_OK; }
int32_t SvsCameraAdapter::Close() { return StopGrabbing(); }

```

### 2.5. 实现动态库接口功能

> 实现相机动态库接口功能 - `src/AyuCameraAPI.cpp`

```cpp
#define AYU_CAMERA_EXPORTS
#include "AyuCameraAPI.h"
#include "Adapters/CameraAdapters.h"
#include <memory>

namespace {
std::unique_ptr<IAyuCameraDevice> CreateAdapter(AyuCameraBrand brand) {
    switch (brand) {
        case AYU_CAM_BRAND_HIKVISION: return std::make_unique<HikCameraAdapter>();
        case AYU_CAM_BRAND_BASLER:    return std::make_unique<BaslerCameraAdapter>();
        case AYU_CAM_BRAND_DAHENG:    return std::make_unique<DahengCameraAdapter>();
        case AYU_CAM_BRAND_SVS:       return std::make_unique<SvsCameraAdapter>();
        default:                      return nullptr;
    }
}
} // namespace

int32_t AYU_CAM_CALL AyuCam_EnumDevices(AyuCameraInfo* outInfoList, int32_t maxCount) {
    if (!outInfoList || maxCount <= 0) return AYU_ERR_INVALID_ARG;
    const AyuCameraBrand brands[] = {
        AYU_CAM_BRAND_HIKVISION, AYU_CAM_BRAND_BASLER, AYU_CAM_BRAND_DAHENG, AYU_CAM_BRAND_SVS
    };
    int32_t count = 0;
    for (AyuCameraBrand b : brands) {
        if (count >= maxCount) break;
        auto dev = CreateAdapter(b);
        if (dev && dev->GetInfo(&outInfoList[count]) == AYU_OK) {
            ++count;
        }
    }
    return count;
}

int32_t AYU_CAM_CALL AyuCam_Open(const char* serialNumber, AyuCameraBrand brand, AyuCameraHandle* outHandle) {
    if (!outHandle) return AYU_ERR_INVALID_ARG;
    auto dev = CreateAdapter(brand);
    if (!dev) return AYU_ERR_UNSUPPORTED;
    int32_t rc = dev->Open(serialNumber);
    if (rc != AYU_OK) return rc;
    *outHandle = dev.release();
    return AYU_OK;
}

int32_t AYU_CAM_CALL AyuCam_GetInfo(AyuCameraHandle handle, AyuCameraInfo* outInfo) {
    if (!handle || !outInfo) return AYU_ERR_INVALID_ARG;
    return static_cast<IAyuCameraDevice*>(handle)->GetInfo(outInfo);
}

int32_t AYU_CAM_CALL AyuCam_SetParameters(AyuCameraHandle handle, const AyuCameraParameter* inParam) {
    if (!handle || !inParam) return AYU_ERR_INVALID_ARG;
    return static_cast<IAyuCameraDevice*>(handle)->SetParameters(inParam);
}

int32_t AYU_CAM_CALL AyuCam_GetParameters(AyuCameraHandle handle, AyuCameraParameter* outParam) {
    if (!handle || !outParam) return AYU_ERR_INVALID_ARG;
    return static_cast<IAyuCameraDevice*>(handle)->GetParameters(outParam);
}

int32_t AYU_CAM_CALL AyuCam_RegisterCallback(AyuCameraHandle handle, AyuFrameCallbackFunc cb, void* userCtx) {
    if (!handle) return AYU_ERR_INVALID_ARG;
    static_cast<IAyuCameraDevice*>(handle)->RegisterCallback(cb, userCtx);
    return AYU_OK;
}

int32_t AYU_CAM_CALL AyuCam_StartGrabbing(AyuCameraHandle handle) {
    if (!handle) return AYU_ERR_INVALID_ARG;
    return static_cast<IAyuCameraDevice*>(handle)->StartGrabbing();
}

int32_t AYU_CAM_CALL AyuCam_StopGrabbing(AyuCameraHandle handle) {
    if (!handle) return AYU_ERR_INVALID_ARG;
    return static_cast<IAyuCameraDevice*>(handle)->StopGrabbing();
}

int32_t AYU_CAM_CALL AyuCam_Close(AyuCameraHandle handle) {
    if (!handle) return AYU_ERR_INVALID_ARG;
    std::unique_ptr<IAyuCameraDevice> dev(static_cast<IAyuCameraDevice*>(handle));
    return dev->Close();
}

```

## 3、动态库接口功能测试验证

### 3.1. Cplus版控制台测试

```cpp
#include "AyuCameraAPI.h"
#include <iostream>
#include <thread>
#include <chrono>

static void AYU_CAM_CALL OnFrame(const uint8_t* pData, const AyuFrameMeta* pMeta, void* pUserCtx) {
    const char* name = static_cast<const char*>(pUserCtx);
    std::cout << "[" << (name ? name : "Cam") << "] Frame #" << pMeta->frameId
              << " " << pMeta->width << "x" << pMeta->height
              << " size=" << pMeta->dataSize
              << " pixel0=" << static_cast<int>(pData[0]) << "\n";
}

int main() {
    AyuCameraHandle hCam = nullptr;
    if (AyuCam_Open("HIK_001", AYU_CAM_BRAND_HIKVISION, &hCam) != AYU_OK) {
        std::cerr << "Open failed\n";
        return -1;
    }

    AyuCameraInfo info{};
    AyuCam_GetInfo(hCam, &info);
    std::cout << "Model=" << info.modelName << ", SN=" << info.serialNumber << ", IP=" << info.ipAddress << "\n";

    AyuCameraParameter param{ 1280, 1024, 15000.0, 2.0, 30.0, 0, AYU_PIX_FMT_MONO8 };
    AyuCam_SetParameters(hCam, &param);
    AyuCam_RegisterCallback(hCam, OnFrame, const_cast<char*>("CppDemo"));
    AyuCam_StartGrabbing(hCam);

    std::this_thread::sleep_for(std::chrono::seconds(2));

    AyuCam_StopGrabbing(hCam);
    AyuCam_Close(hCam);
    return 0;
}

```

### 3.2.  Csharp Demo测试

```csharp
using System;
using System.Runtime.InteropServices;
using System.Threading;

namespace AyuCameraCppDemo
{
    public enum AyuCameraBrand { Unknown = 0, Hikvision = 1, Basler = 2, Daheng = 3, Svs = 4 }

    [StructLayout(LayoutKind.Sequential, Pack = 8)]
    public struct AyuCameraParameter
    {
        public int width, height;
        public double exposureTime, gain, frameRate;
        public int triggerMode, pixelFormat;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi, Pack = 8)]
    public struct AyuCameraInfo
    {
        public int brand;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 64)] public string modelName;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 64)] public string serialNumber;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string ipAddress;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string firmwareVer;
        public int maxWidth, maxHeight;
    }

    [StructLayout(LayoutKind.Sequential, Pack = 8)]
    public struct AyuFrameMeta
    {
        public ulong frameId, timestamp;
        public int width, height, pixelFormat;
        public uint dataSize;
    }

    [UnmanagedFunctionPointer(CallingConvention.Cdecl)]
    public delegate void AyuFrameCallbackFunc(IntPtr pData, ref AyuFrameMeta pMeta, IntPtr pUserCtx);

    internal static class Native
    {
        [DllImport("AyuCameraSDK.dll", CallingConvention = CallingConvention.Cdecl)]
        public static extern int AyuCam_Open([MarshalAs(UnmanagedType.LPStr)] string sn, AyuCameraBrand brand, out IntPtr handle);
        [DllImport("AyuCameraSDK.dll", CallingConvention = CallingConvention.Cdecl)]
        public static extern int AyuCam_GetInfo(IntPtr handle, ref AyuCameraInfo info);
        [DllImport("AyuCameraSDK.dll", CallingConvention = CallingConvention.Cdecl)]
        public static extern int AyuCam_SetParameters(IntPtr handle, ref AyuCameraParameter param);
        [DllImport("AyuCameraSDK.dll", CallingConvention = CallingConvention.Cdecl)]
        public static extern int AyuCam_RegisterCallback(IntPtr handle, AyuFrameCallbackFunc cb, IntPtr ctx);
        [DllImport("AyuCameraSDK.dll", CallingConvention = CallingConvention.Cdecl)]
        public static extern int AyuCam_StartGrabbing(IntPtr handle);
        [DllImport("AyuCameraSDK.dll", CallingConvention = CallingConvention.Cdecl)]
        public static extern int AyuCam_StopGrabbing(IntPtr handle);
        [DllImport("AyuCameraSDK.dll", CallingConvention = CallingConvention.Cdecl)]
        public static extern int AyuCam_Close(IntPtr handle);
    }

    internal static class Program
    {
        private static AyuFrameCallbackFunc? _cbRef;

        private static void OnFrame(IntPtr pData, ref AyuFrameMeta meta, IntPtr ctx)
        {
            byte b0 = pData != IntPtr.Zero && meta.dataSize > 0 ? Marshal.ReadByte(pData, 0) : (byte)0;
            Console.WriteLine($"[C#] Frame #{meta.frameId} {meta.width}x{meta.height} bytes={meta.dataSize} b0={b0}");
        }

        private static void Main()
        {
            if (Native.AyuCam_Open("BAS_001", AyuCameraBrand.Basler, out IntPtr hCam) != 0) return;

            var info = new AyuCameraInfo();
            Native.AyuCam_GetInfo(hCam, ref info);
            Console.WriteLine($"Model={info.modelName}, SN={info.serialNumber}");

            var param = new AyuCameraParameter { width = 1280, height = 1024, exposureTime = 10000, gain = 1, frameRate = 30, triggerMode = 0, pixelFormat = 1 };
            Native.AyuCam_SetParameters(hCam, ref param);

            _cbRef = OnFrame;
            Native.AyuCam_RegisterCallback(hCam, _cbRef, IntPtr.Zero);
            Native.AyuCam_StartGrabbing(hCam);
            Thread.Sleep(2000);
            Native.AyuCam_StopGrabbing(hCam);
            Native.AyuCam_Close(hCam);
        }
    }
}

```

### 3.3. Java Demo 测试

```java
import com.sun.jna.*;
import com.sun.jna.ptr.PointerByReference;
import java.util.Arrays;
import java.util.List;

public class DemoJava {
    public static class AyuCameraParameter extends Structure {
        public int width, height;
        public double exposureTime, gain, frameRate;
        public int triggerMode, pixelFormat;
        @Override protected List<String> getFieldOrder() {
            return Arrays.asList("width", "height", "exposureTime", "gain", "frameRate", "triggerMode", "pixelFormat");
        }
    }

    public static class AyuCameraInfo extends Structure {
        public int brand;
        public byte[] modelName = new byte[64];
        public byte[] serialNumber = new byte[64];
        public byte[] ipAddress = new byte[32];
        public byte[] firmwareVer = new byte[32];
        public int maxWidth, maxHeight;
        @Override protected List<String> getFieldOrder() {
            return Arrays.asList("brand", "modelName", "serialNumber", "ipAddress", "firmwareVer", "maxWidth", "maxHeight");
        }
    }

    public static class AyuFrameMeta extends Structure {
        public long frameId, timestamp;
        public int width, height, pixelFormat, dataSize;
        @Override protected List<String> getFieldOrder() {
            return Arrays.asList("frameId", "timestamp", "width", "height", "pixelFormat", "dataSize");
        }
    }

    public interface AyuFrameCallbackFunc extends Callback {
        void invoke(Pointer pData, AyuFrameMeta pMeta, Pointer pUserCtx);
    }

    public interface AyuCameraLib extends Library {
        AyuCameraLib INSTANCE = Native.load("AyuCameraSDK", AyuCameraLib.class);
        int AyuCam_Open(String sn, int brand, PointerByReference handle);
        int AyuCam_GetInfo(Pointer handle, AyuCameraInfo info);
        int AyuCam_SetParameters(Pointer handle, AyuCameraParameter param);
        int AyuCam_RegisterCallback(Pointer handle, AyuFrameCallbackFunc cb, Pointer ctx);
        int AyuCam_StartGrabbing(Pointer handle);
        int AyuCam_StopGrabbing(Pointer handle);
        int AyuCam_Close(Pointer handle);
    }

    public static void main(String[] args) throws Exception {
        AyuCameraLib lib = AyuCameraLib.INSTANCE;
        PointerByReference ref = new PointerByReference();
        if (lib.AyuCam_Open("DH_001", 3, ref) != 0) return;
        Pointer hCam = ref.getValue();

        AyuCameraInfo info = new AyuCameraInfo();
        lib.AyuCam_GetInfo(hCam, info);
        System.out.println("Model=" + Native.toString(info.modelName) + ", SN=" + Native.toString(info.serialNumber));

        AyuCameraParameter param = new AyuCameraParameter();
        param.width = 1280; param.height = 1024; param.exposureTime = 10000.0; param.frameRate = 30.0; param.pixelFormat = 1;
        lib.AyuCam_SetParameters(hCam, param);

        AyuFrameCallbackFunc cb = (pData, meta, ctx) ->
                System.out.printf("[Java] Frame #%d %dx%d size=%d%n", meta.frameId, meta.width, meta.height, meta.dataSize);
        lib.AyuCam_RegisterCallback(hCam, cb, Pointer.NULL);
        lib.AyuCam_StartGrabbing(hCam);
        Thread.sleep(2000);
        lib.AyuCam_StopGrabbing(hCam);
        lib.AyuCam_Close(hCam);
    }
}

```

---

## 4、 项目总结

### 4.1. 软件开发准则

* **SRP（单一职责）**：`AyuCameraAPI.cpp` 专注导出校验与句柄路由；`IAyuCameraDevice` 管理回调状态与分发；`CameraAdapters.*` 封装单厂商 SDK。
* **OCP（开闭原则）**：扩展新厂商只需新增 `IAyuCameraDevice` 子类并在 `CreateAdapter` 增加分支，不改 C/C#/Java 调用契约。
* **LSP（里氏替换）**：四大适配器均可经 `AyuCameraHandle` 透明替换。
* **DIP / ISP（依赖倒置与接口隔离）**：上层仅依赖 `AyuCameraAPI.h`，不暴露厂商头文件与专有类。
* **跨语言 ABI 契约**：`#pragma pack(push, 8)`、固定位宽整数与 `__cdecl` 保证 C++、C#、Java 内存布局一致。

### 4.2设计模式映射

| 模式 | 代码位置 | 作用 |
| --- | --- | --- |
| **适配器模式** | `Hik/Basler/Daheng/SvsCameraAdapter` | 抹平四家 SDK 的初始化、参数设置与原生回调差异 |
| **工厂方法 / 简单工厂** | `CreateAdapter(AyuCameraBrand)` | 按品牌枚举解耦实例构造与导出层 |
| **外观 / 门面模式** | `AyuCam_*` 导出函数 | 将 C++ 多态与线程细节收敛为稳定 C 接口 |
| **模板方法 / 钩子** | `IAyuCameraDevice::DispatchFrame` | 复用锁拷贝、空指针校验与元数据分发逻辑 |
| **RAII** | `std::unique_ptr`、`StreamAdapterBase::StopMockThread` | 保证句柄释放与采图线程安全回收 |

### 4.3函数指针回调的应用要点

* **上下文透传（`pUserCtx`）**：避免全局状态，支持多相机并发回调。
* **锁外分发**：`DispatchFrame` 在临界区内拷贝函数指针与上下文后释放锁再调用，降低回调重入死锁风险。
* **生命周期约束**：先 `StopGrabbing` 再 `Close`；C# 委托与 Java `Callback` 需保持强引用，图像数据跨线程消费时应尽快拷贝。