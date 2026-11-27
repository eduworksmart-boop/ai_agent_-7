# ai_agent_基本功7 — 數學手寫作答與 AI 自動批改網站

> 結合 **Firebase（Firestore + Storage + Auth + Hosting + Cloud Functions）** 與 **單機展示模式** 的數學手寫／拍照作答與多模型 AI 自動批改系統。

## 主要功能
1. **教師派題與網址／QR Code 分享**：
   - 支援「單題／分題練習」與「整份考卷（題卷圖片或 PDF）」雙模式。
   - 可選填教師專用「參考答案」與「配分規準（Rubric）」（存於 `exams/{examId}/private/answerKey`，學生端無法讀取）。
   - 自動產生含場次代碼的數位網址與離線可投影 QR Code。
2. **學生手寫與拍照作答（手機／平板最佳化）**：
   - 免註冊輸入「班級」與「座號」（不收真實姓名），搭配場次代碼防冒填與防誤覆寫。
   - 提供觸控手寫畫布（支援 `localStorage` 草稿自動暫存、筆色切換、橡皮擦、復原與清空）。
   - 提供紙本拍照上傳選項，於前端自動壓縮為限寬 `1600px` JPEG（上限 `2MB`）。
3. **多模型 AI 自動批改與成績匯出**：
   - 教師以 Google 帳號登入後台，可切換 **Google Gemini / OpenAI / Anthropic Claude**，輸入自備 API Key（僅暫存於瀏覽器 `sessionStorage`，絕不寫入資料庫）透過 Cloud Functions 安全代理批改。
   - AI 辨識信心度低於 `75%` 自動標記「待教師複核」，並支援教師人工調分與一鍵匯出 UTF-8 BOM CSV。

---

## 本機試跑（單機展示模式 Demo Mode）

尚未設定 Firebase 前，直接以靜態網頁伺服器開啟 `public/` 即可試用完整流程（內建展示測驗 `DEMO-801`、場次代碼 `MATH88`）：

```bash
python3 -m http.server 8080 --directory public
```

開啟瀏覽器進入 `http://localhost:8080`。

---

## 連接既有 Firebase 專案並部署

1. **設定專案 ID 與 Web App 設定**：
   - 複製 `.firebaserc.example` 為 `.firebaserc`，填入您的 Firebase Project ID。
   - 將 Firebase Web App 設定填入 `public/js/config.js` 的 `APP_CONFIG.firebase`（或直接在網頁介面點擊「Firebase 專案連線設定」貼上 JSON）。
2. **確認 Firebase 服務已啟用**：
   - **Authentication**：啟用 **Google** 登入提供者。
   - **Firestore Database** 與 **Firebase Storage**。
   - **Blaze 計費方案**：部署 Cloud Functions v2（`gradeSubmission`）需使用 Blaze 方案。
3. **安裝 Cloud Functions 依賴並部署**：
   ```bash
   npm install --prefix functions
   firebase deploy
   ```

---

## 執行自動化測試

```bash
node --test tests/grading.test.mjs
```

---

## 核心文件索引
- RDQ 需求規格卡：[rdq/RDQ-spec-math-handwriting-grading-web-20261127.md](./rdq/RDQ-spec-math-handwriting-grading-web-20261127.md)
- 代理協同規範：[AGENTS.md](./AGENTS.md)
- 專案駕駛艙與進度紀錄：[專案工作流程.md](./專案工作流程.md)
- 跨階段交接筆記：[handoff.md](./handoff.md)
