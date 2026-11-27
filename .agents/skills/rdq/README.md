# RDQ Method — 需求探索四象限法（AntiGravity 版）

**Requirements Discovery Quadrant Method**
一個適用於 **AntiGravity**（雲端版與桌面版）的需求訪談 Skill。

> 在執行之前，先把真正的問題找出來。

> 改編來源：OpenCode 版 [rdq-skill-opencode](https://github.com/mathruffian-dot/rdq-skill-opencode) ／ 原始 Claude Code 版 [rdq-skill](https://github.com/mathruffian-dot/rdq-skill)

---

## AntiGravity 版改編重點

相較於 OpenCode 版，本版針對 AntiGravity 做了以下調整：

| 項目 | OpenCode 版 | AntiGravity 版 |
|---|---|---|
| Skill 名稱 | `rdq-opencode` | `rdq` |
| 互動提問工具 | `question`（`multiple: true`） | `ask_question`（`is_multi_select: true`） |
| 選項格式 | 手動附「不確定／其他」 | UI 已內建 Other 輸入，僅附「不確定」與逃生項 |
| 網路查證工具 | `webfetch` | `google_search` / `google:browse` |
| 環境掃描檔案 | `AGENTS.md` / `CLAUDE.md` / `handoff.md` | 補入 `ANTIGRAVITY.md` 與 `專案工作流程.md` |
| 下游交棒對照 | 本機自訂技能名稱 | 同時支援內建技能（`web-app-development`、`generative_ui`、`generate_image`）與本機自訂技能 |

---

## 安裝方式

### 1. 專案層級（本專案已內建）
位於專案目錄下的 `.agents/skills/rdq/`。

### 2. Windows 本機 AntiGravity 全域技能
將本資料夾複製到：
```powershell
%USERPROFILE%\.gemini\config\skills\rdq\
```

### 3. 雲端 AntiGravity 個人自訂技能
透過內建 `save_skill` 工具將 `.agents/skills/rdq/` 註冊為全域可用技能。

---

## 使用方式

講人話即可觸發：
- 「用 RDQ」
- 「先訪談我再做」
- 「幫我釐清需求」
- 「我還沒想清楚要什麼，你先問我」

不會觸發的情況：小任務、需求已完整、「直接做」、純查詢、「開工」「收工」「初始化專案」，以及正在製作 RDQ 方法論本身內容時。

---

## 授權與來源

- 採用 MIT License（見 `LICENSE`），原作者：[mathruffian-dot](https://github.com/mathruffian-dot)。
- 實驗性方法定位、四象限原創性聲明與 `telemetry` 單臂資料限制，請參閱 `SKILL.md` 與原專案說明。
