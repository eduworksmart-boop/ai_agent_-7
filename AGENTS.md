# AGENTS.md - 專案規則與 AI 協同規範

## 專案概述
- **專案名稱**：`ai_agent_基本功7`
- **GitHub 儲存庫**：`eduworksmart-boop/ai_agent_-7`（Private，預設分支 `main`）
- **主要目的**：教學備課與 AI Agent 基本功實戰（支援跨電腦與雲端 VM 協同工作流）。
- **雲端工作目錄**：`/home/antigravity/eduworksmart-boop/ai_agent_-7`
- **關聯 Google Drive 資料夾**：`ai_agent_基本功7`（ID: `1J5n0H1KdVdVNeHZXqkxIALozWKXsCP6Y`）
- **本機 Obsidian 駕駛艙參考路徑（Windows 本機環境適用）**：`%USERPROFILE%\iCloudDrive\iCloud~md~obsidian\MD\ai_agent_基本功7\專案工作流程.md`

## 執行規範
1. **語言偏好**：所有對話、回報、專案筆記與產出文件，**一律使用繁體中文**。
2. **語音輸入容錯**：
   - 依上下文自然理解使用者語音轉文字可能出現的同音錯字或英文音譯，明顯小錯字直接順過，關鍵路徑或指令不確定時先確認。
3. **安全與隱私規範**：
   - 敏感金鑰、Token、密碼、`credentials.json`、`token.json` 等嚴禁寫死在程式碼或提交至 Git。
   - 學生個人資料一律去識別化。
4. **跨環境路徑與同步原則**：
   - 專案內文件一律使用相對路徑，確保在 Windows 本機與 Linux 雲端 VM 皆可通用。
   - 在雲端 VM 無法直接存取本機 Windows iCloud 路徑時，以專案內的 [`專案工作流程.md`](./專案工作流程.md) 與 [`handoff.md`](./handoff.md) 作為專案駕駛艙，並同步至 Google Drive `ai_agent_基本功7` 資料夾。
5. **工作流規範（開工 / 收工）**：
   - **開工**：讀取 `AGENTS.md`、`ANTIGRAVITY.md`、`handoff.md`、`專案工作流程.md`，檢查 `git status` 與最近 3 筆 commit，回報現況並建議下一步；未經確認不自動執行 `git pull`、`git commit` 或 `git push`。
   - **收工**：掃描敏感資料 → 更新 `專案工作流程.md` 與 `handoff.md` → 檢查 `git status` 與 `git diff` → 精準 `git add <file>`（禁用 `git add .`）→ 確認後 commit & push。
