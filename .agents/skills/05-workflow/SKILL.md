---
name: antigravity-workflow
description: AntiGravity 開工/收工/新專案初始化流程。說「開工」「收工」「初始化專案」或「專案初始化」時載入。
---

# 開工 / 收工 / 專案初始化

## 開工
1. 讀取 `AGENTS.md`（若有 `ANTIGRAVITY.md`、`handoff.md`、`專案工作流程.md` 一併讀）。
2. 確認 Google Drive 專案資料夾與本機筆記重點。
3. 執行 `git status` + 最近 commit（`git log -n 3 --oneline`）。
4. 回報現況與建議下一步。
5. **安全禁令**：未經確認前不自動執行 `git pull`、`git commit` 或 `git push`。

## 收工
1. 檢查敏感資料（API key、token、密碼、學生真名等）。
2. 更新 `專案工作流程.md`（完成事項、下一步、踩坑）。
3. 只在規則改變時更新 `AGENTS.md`；日常進度交接寫 `handoff.md`。
4. 檢查 `git status` + `git diff`。
5. 只 stage 本次相關檔案（**禁用 `git add .`**）。
6. 經確認後 commit + push，並視需要同步筆記至 Google Drive 專案資料夾。
7. 回報同步結果（Commit Hash 與遠端狀態）。

## 新專案初始化
1. 先問：名稱、用途、資料夾、是否 GitHub repo、公開/私有、是否部署。
2. 盤點現場環境（已存在者只補缺口，不覆蓋）。
3. 建立：`AGENTS.md`、`README.md`、`.gitignore`、`handoff.md`、`專案工作流程.md`、Git 本地 repo（分支 `main`）、GitHub repo；`ANTIGRAVITY.md` 只作為指向 `AGENTS.md` 的精簡入口。
