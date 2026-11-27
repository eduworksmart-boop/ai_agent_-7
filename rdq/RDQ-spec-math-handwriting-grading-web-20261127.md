---
rdq_version: 1
task: 學生數學手寫與拍照作答、AI 自動批改網站
domain: dev
date: 2026-11-27
status: confirmed
telemetry:
  mode: full
  rounds: 2
  questions: 6
  q4_adopted: 5
  revisions: 0
downstream: web-app-development
---

# RDQ 需求規格：學生數學手寫作答與 AI 自動批改網站

## 一句話任務
建立一個以 **Firebase** 為後端的數學作答與 AI 批改網站：教師派題產生數位網址，學生以手機／平板手寫或拍照繳交並記錄班級座號與圖檔，教師於後台透過自備多模型 API Key 自動批改與匯出成績。

## ✅ 已確認
- **雙派題模式**：支援「**單題練習**（逐題手寫／拍照區）」與「**整份考卷**（題卷圖／**PDF**＋逐題或整張拍照）」（Ⅰ＋Ⅲ）
- **作答與儲存**：網頁提供觸控手寫畫布與拍照上傳；資料庫保存**班級**、**座號**與作答**圖片檔**（Ⅰ）
- **架構與規模**：沿用既有 **Firebase**（**Firestore**＋**Storage**＋**Cloud Functions** Blaze 代理）與靜態前端，支援單班約 **30** 人手機／平板同時使用（Ⅲ）
- **驗證與模型**：教師後台採 **Google 帳號登入**；批改支援切換 **Gemini／OpenAI／Claude**，由教師自備 API Key 經 Functions 代理呼叫（Ⅰ＋Ⅲ）

## ❓ 假設（未確認，已採預設值，隨時可推翻）
- **前端託管**：預設採 **Firebase Hosting**（與 Cloud Functions 同網域免額外 CORS 設定，亦相容靜態匯出）
- **Key 保管方式**：教師 API Key 僅存於教師端瀏覽器記憶體／`sessionStorage`，送批改時由 Cloud Functions 轉呼，**不寫入 Firestore**
- **手寫畫布工具**：提供筆刷、橡皮擦、復原／清空，預設不綁數學符號鍵盤
- **批改結果欄位**：AI 回傳「對錯判定、建議分數、逐步驟錯誤解析與辨識信心度」

## ➕ 已採納（象限Ⅳ）
- **A**：**`firestore.rules`**／**`storage.rules`** 防護、**場次代碼**防冒填，且僅存班級座號不存學生姓名
- **B**：前端上傳前自動壓縮為限寬 **1600px JPEG** 並限制單檔大小
- **C**：派題可選填**參考答案／配分規準（Rubric）**，AI 信心低時標記「**待教師複核**」
- **D**：教師端**一鍵匯出 CSV** ＋ 模型清單／批改 Prompt 抽成單一 `config` 檔
- **E**：學生草稿 **`localStorage` 自動暫存** ＋ 內建**單機展示模式**（未填 Firebase 設定前可試跑）

## ❌ 排除項（明確不做）
- 不建立學生個人帳號密碼登入流程（採場次代碼＋班級座號識別）；資料庫不儲存學生真實姓名
- 不將教師 API Key 寫死於程式碼或明文儲存於公開前端／Firestore

## 📋 一段式需求規格
為教師與單班約 **30** 位使用手機或平板的學生，建置「數學手寫作答與 AI 自動批改網站」。系統沿用使用者既有的 **Firebase** 專案（**Firestore**、**Storage**、**Firebase Auth Google 登入**、**Firebase Hosting** 與 **Cloud Functions**），並內建**單機展示模式**供綁定前離線驗收。教師以 **Google 帳號**登入後可建立「**單題練習**」或「**整份考卷（題卷圖／PDF）**」，選填**參考答案與配分規準（Rubric）**並產生含**場次代碼**的數位作答網址。學生免註冊開啟網址，輸入**班級**與**座號**（不收姓名）後，可於支援 **`localStorage` 自動暫存**的手寫畫布作答或使用手機拍照上傳；圖片於前端自動壓縮為限寬 **1600px JPEG** 後存入 **Firebase Storage**，搭配 **`firestore.rules`**／**`storage.rules`** 防止跨場次或他人誤覆寫。教師於批改後台輸入自備的 **Gemini、OpenAI 或 Claude API Key**（不存於資料庫），透過 **Cloud Functions** 代理批改並以單一 **`config`** 檔管理模型清單與提示詞，產出分數、解析與「**待教師複核**」標記，最後支援**一鍵匯出 CSV**。

## ✔ 驗收條件
- [ ] 教師可登入建立單題與整份考卷任務並產生數位網址；學生端可手寫與拍照壓縮上傳（含 `localStorage` 暫存）
- [ ] Firebase Firestore 與 Storage 正確寫入班級、座號、場次與圖片，且安全規則通過基本防冒填／防外洩檢查
- [ ] 教師後台可切換 Gemini／OpenAI／Claude（含單機展示模擬）批改手寫圖並標記低信心項目，且支援 CSV 匯出
