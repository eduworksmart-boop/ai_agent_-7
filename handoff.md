# 專案交接筆記 (handoff.md)

- **更新時間**：2026-11-27
- **專案名稱**：`ai_agent_基本功7`
- **目前分支**：`main`
- **GitHub 遠端儲存庫**：`https://github.com/eduworksmart-boop/ai_agent_-7` (Private)
- **Google Drive 資料夾**：`https://drive.google.com/drive/folders/1J5n0H1KdVdVNeHZXqkxIALozWKXsCP6Y`

## 本次完成進度（2026-11-27）
1. **RDQ 需求探索與規格確認**：
   - 依 `rdq` 技能完成 2 輪訪談（6 題）＋ 象限Ⅳ 5 條建議採納，規格卡已確認（`status: confirmed`）：
     `rdq/RDQ-spec-math-handwriting-grading-web-20261127.md`
2. **網站前後端與 Firebase 安全規則建置**：
   - **前端（`public/`）**：
     - 首頁／路由（`index.html`, `js/app.js`, `css/styles.css`）
     - 集中設定檔（`js/config.js`）：管理模型清單、批改 Prompt、1600px 壓縮參數與 Firebase 設定
     - 學生端（`js/student.js`, `js/handwriting-canvas.js`, `js/image-utils.js`）：支援單題／整份考卷、場次代碼驗證、班級座號記錄（不含姓名）、觸控手寫畫布（`localStorage` 自動暫存）與手機拍照壓縮上傳
     - 教師端（`js/teacher.js`, `js/csv-export.js`）：Google 登入、雙模式派題、離線 QR Code 分享、多模型 AI 批改與低信心標記「待教師複核」、人工調分與 UTF-8 BOM CSV 匯出
     - 儲存適配層（`js/storage-adapter.js`）：支援「Firebase 雲端模式」與「單機展示模式（Demo Mode）」
   - **後端與規則（`functions/`, `firestore.rules`, `storage.rules`, `firebase.json`）**：
     - Cloud Functions v2 `gradeSubmission`（`functions/index.js`, `functions/grading-core.js`）代理呼叫 Gemini / OpenAI / Claude，教師 API Key 僅隨單次請求傳送、不寫入資料庫
     - Firestore 與 Storage 安全規則限制場次代碼、防誤覆寫、圖檔上限 2MB 與教師專用參考答案隔離
3. **測試驗證**：
   - `node --check` 全部 JS 語法通過，`node --test tests/grading.test.mjs` 5/5 項全數通過。

## 下次開工建議
- 依使用者確認提交並推送本次網站程式碼至 GitHub。
- 若要連上正式 Firebase：填入 `.firebaserc` 與 `public/js/config.js`（或於網頁右上角設定），執行 `npm install --prefix functions && firebase deploy`。
