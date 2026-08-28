# MCP Simulator (Model Context Protocol 模擬器)

一個基於 Node.js 實現的 **MCP (Model Context Protocol) 模擬與測試橋接器**。

本專案旨在將基於**標準輸入/輸出 (Stdio)** 的 MCP 伺服器，橋接轉譯為便於 Web 網頁或一般 HTTP 客戶端呼叫的 **HTTP/RESTful API**。這讓開發人員能輕鬆利用傳統 HTTP 請求來測試、調試並列出 Stdio MCP 伺服器所提供的工具（Tools）。

---

## 核心特性
- **HTTP 到 Stdio 的橋接轉譯**：將 HTTP POST 請求轉換為 JSON 格式的行輸入（stdin），並捕獲 Stdio 伺服器的 stdout 行響應。
- **動態工具載入**：`stdioserver.js` 能夠動態加載並註冊 `tools.js` 中導出的 JavaScript 函數，將其曝露為可調用的工具。
- **多進程 MCP 管理**：`webserver.js` 可以根據 `mcps.js` 配置文件，自動啟動/管理多個底層的 Stdio MCP 伺服器進程。
- **原生零依賴**：完全採用 Node.js 原生模組（`http`, `readline`, `child_process`, `crypto`, `fs` 等）開發，無需安裝繁重的第三方相依套件。
- **靜態檔案伺服器**：內建靜態資源託管功能，預設載入 `www/` 目錄下的網頁。

---

## 系統架構

下圖展示了本專案的運作機制：

```mermaid
sequenceDiagram
    participant Client as HTTP 客戶端 / 瀏覽器
    participant WS as WebServer (HTTP 伺服器)
    participant MCP_Proc as Stdio MCP 伺服器 (子進程)
    
    Note over WS, MCP_Proc: 啟動時根據 mcps.js spawn 子進程
    
    %% tools/list row
    Client->>WS: POST /stdio/list
    WS->>MCP_Proc: 寫入 stdin: {"method": "tools/list", "args": {}}
    MCP_Proc-->>WS: 輸出 stdout: {"success": true, "result": [...]}
    WS-->>Client: 回傳 JSON (工具列表)

    %% tools/call row
    Client->>WS: POST /stdio/call (含 mcpId, method, args)
    WS->>MCP_Proc: 寫入 stdin: {"method": "multiply", "args": {"a": 5, "b": 12}}
    MCP_Proc-->>WS: 輸出 stdout: {"success": true, "result": 600}
    WS-->>Client: 回傳 JSON (呼叫結果)
```

### 檔案結構與模組職責
```
C:\Users\F3231918\Desktop\mcp-simulator\
├── .env                  # 環境變數設定（如：監聽端口 PORT）
├── .gitignore            # Git 忽略檔案設定
├── index.http            # REST Client 測試案例檔，可直接在 VS Code 中運行
├── index.js              # 專案啟動入口，實例化 WebServer 並設定測試路由
├── mcps.js               # MCP 伺服器註冊列表，設定各伺服器的路徑及說明
├── package.json          # 專案配置文件及啟動腳本
├── stdioserver.js        # Stdio MCP 伺服器核心，處理來自 stdin 的請求並調用 tools
├── tools.js              # 實際執行的工具函數定義檔（如加減乘除、打招呼等）
├── webserver.js          # HTTP 伺服器核心，負責路由分配、靜態資源管理及子進程通訊橋接
└── www/                  # 靜態網頁資源目錄
    └── index.html        # 測試首頁檔
```

---

## 快速開始

### 1. 環境需求
- **Node.js**: 建議使用 v20.x 或更高版本。

### 2. 準備設定
在專案根目錄下建立 `.env` 檔案，並填入欲使用的監聽埠號（預設為 8882）：
```env
PORT=8882
```

### 3. 啟動開發伺服器
本專案已在 `package.json` 中配置了開發啟動腳本，會自動開啟監聽模式並加載 `.env`：
```bash
npm run dev
```
啟動成功後，控制台會輸出：
```
Server running at 8882
```

---

## API 接口說明

### 1. 基礎與靜態網頁接口
* **取得主頁 (靜態檔案)**
  - **URL**: `GET /index.html` 或 `GET /` (託管自 `www/` 資料夾)
  - **說明**: 載入測試主頁。
  
* **測試 GET 路由**
  - **URL**: `GET /index?username=Johanson`
  - **回應**:
    ```json
    {
      "state": "done",
      "message": "Current user is Johanson"
    }
    ```

* **測試 POST 路由**
  - **URL**: `POST /index`
  - **Content-Type**: `application/json` 或 `application/x-www-form-urlencoded`
  - **回應**:
    ```json
    {
      "message": "done post",
      "body": { ... }
    }
    ```

### 2. MCP 模擬通訊接口 (Bridge API)
這些介面會將請求轉發至 `mcps.js` 註冊的 Stdio 服務器進程。

* **列出所有 MCP 服務與可用工具 (List Tools)**
  - **URL**: `POST /stdio/list`
  - **說明**: 向所有啟動的 MCP 子進程發送 `tools/list` 查詢，並返回所有註冊的工具列表。
  - **回應範例**:
    ```json
    [
      {
        "mcpId": "f96a398fec22c99936feaebc2a9bec6e",
        "description": "一個模擬的mcp服務器，提供數學工具，支持簡單的加減乘除",
        "methods": ["add", "subtract", "multiply", "divide", "hi"]
      }
    ]
    ```

* **呼叫特定的 MCP 工具 (Call Tool)**
  - **URL**: `POST /stdio/call`
  - **Content-Type**: `application/json`
  - **請求 Body 參數**:
    - `mcpId` *(string)*: MCP 伺服器的 MD5 識別碼 (可從 `/stdio/list` 中取得)。
    - `method` *(string)*: 要呼叫的工具方法名稱。
    - `args` *(object)*: 傳遞給該工具的參數。
  - **請求範例**:
    ```json
    {
      "mcpId": "f96a398fec22c99936feaebc2a9bec6e",
      "method": "multiply",
      "args": {
        "a": 5,
        "b": 12
      }
    }
    ```
  - **回應範例**:
    ```json
    {
      "success": true,
      "result": 600
    }
    ```

---

## 擴充與自定義

### 1. 新增自定義工具函數
所有 Stdio MCP 伺服器的功能均定義於 `tools.js`。如果您想擴充新工具，只需在 `tools.js` 中導出（export）一個新的 JavaScript 函數。
例如，新增一個計算 BMI 的工具：
```javascript
// tools.js
export function calculateBMI({ weight, height }) {
    // height 單位：公尺，weight 單位：公斤
    return weight / (height * height);
}
```
重啟伺服器後，`stdioserver.js` 會自動載入並註冊此方法，您即可透過 `POST /stdio/call`（指定 `method: "calculateBMI"`）進行呼叫。

### 2. 註冊多個 MCP 伺服器
如果您有多個不同的 Stdio MCP 伺服器，可以在 `mcps.js` 中進行配置：
```javascript
// mcps.js
export const mcps = [
    {
        path: "stdioserver.js",
        description: "一個模擬的mcp服務器，提供數學工具，支持簡單的加減乘除",
    },
    // 您可以在此添加其他 stdio 服務器，例如：
    // {
    //     path: "another_server.js",
    //     description: "另一個提供資料庫檢索的 MCP 伺服器"
    // }
];
```
系統會自動為每個伺服器的檔案路徑計算出唯一的 MD5 `mcpId`，並為其開啟獨立的子進程。

---

## 測試與除錯

本專案附帶 `index.http` 檔案，推薦安裝 VS Code 的 **REST Client** 擴充套件。
安裝後，您可以直接在 VS Code 中打開 `index.http` 並點擊各請求上方的 `Send Request` 按鈕，即可快速測試各種 HTTP 介面與 MCP 工具通訊，無需使用 Postman。

---

## 授權條款 (License)
本專案採用 [MIT License](LICENSE) 進行授權。
