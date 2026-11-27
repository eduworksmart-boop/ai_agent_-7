/**
 * 系統集中設定檔 (config.js)
 * ----------------------------------------------------
 * 1. 若尚未填入真實 Firebase 設定，系統會自動以「單機展示模式 (Demo Mode)」運作。
 * 2. 教師可直接在這裡修改預設模型清單、圖片壓縮限制與批改提示詞。
 */

export const APP_CONFIG = {
  appName: "數筆批改｜數學手寫作答與 AI 自動批改",
  version: "1.0.0",

  // 請填入您現有 Firebase 專案的 Web App 設定（留空則啟用單機展示模式）
  firebase: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: "",
  },

  // 學生上傳圖片前端自動壓縮設定（限寬 1600px JPEG，上限 2MB）
  imageLimits: {
    maxWidth: 1600,
    jpegQuality: 0.82,
    minQuality: 0.5,
    maxFileBytes: 2 * 1024 * 1024,
  },

  // AI 辨識信心度門檻：低於此值自動標記「待教師複核」
  confidenceThreshold: 0.75,

  // 支援切換的 AI 模型清單
  aiProviders: {
    gemini: {
      label: "Google Gemini",
      models: [
        { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash（快速、推薦）" },
        { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro（複雜推導）" },
        { id: "gemini-2.0-flash", name: "Gemini 2.0 Flash" },
      ],
    },
    openai: {
      label: "OpenAI",
      models: [
        { id: "gpt-4o-mini", name: "GPT-4o mini（經濟快速）" },
        { id: "gpt-4o", name: "GPT-4o（高精度視覺）" },
        { id: "gpt-4.1-mini", name: "GPT-4.1 mini" },
      ],
    },
    claude: {
      label: "Anthropic Claude",
      models: [
        { id: "claude-sonnet-4-20250514", name: "Claude Sonnet 4（推薦）" },
        { id: "claude-3-5-sonnet-latest", name: "Claude 3.5 Sonnet" },
        { id: "claude-3-5-haiku-latest", name: "Claude 3.5 Haiku" },
      ],
    },
  },

  // 教師批改預設提示詞範本
  gradingPromptTemplate: [
    "你是一位專業且細心的台灣國中／國小數學閱卷老師。",
    "請根據題目、教師參考答案與配分規準，仔細辨識圖片中的學生手寫算式或紙本拍照作答內容。",
    "若字跡過於潦草、反光遮擋、跳步驟或數學符號模糊無法確信，請誠實調降 confidence（0~1），並在 needsReview 設為 true。",
  ].join("\n"),
};

export const LOCAL_FIREBASE_STORAGE_KEY = "math_grader_firebase_override_v1";

export function resolveFirebaseConfig() {
  try {
    const raw = localStorage.getItem(LOCAL_FIREBASE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.apiKey && parsed.projectId) {
        return parsed;
      }
    }
  } catch (_) {
    // 忽略本機覆寫讀取失敗
  }
  return APP_CONFIG.firebase;
}

export function isFirebaseConfigured(cfg = resolveFirebaseConfig()) {
  return Boolean(cfg && cfg.apiKey && cfg.projectId && cfg.storageBucket);
}
