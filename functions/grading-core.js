/**
 * 純函式批改邏輯模組（供 Cloud Functions 與單元測試共用）
 * 嚴禁在此記錄或保存任何使用者 API Key。
 */

const DEFAULT_CONFIDENCE_THRESHOLD = 0.75;

const PROVIDER_CONFIG = {
  gemini: {
    label: "Google Gemini",
    allowedModels: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"],
  },
  openai: {
    label: "OpenAI",
    allowedModels: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini"],
  },
  claude: {
    label: "Anthropic Claude",
    allowedModels: ["claude-sonnet-4-20250514", "claude-3-5-sonnet-latest", "claude-3-5-haiku-latest"],
  },
};

function buildGradingPrompt({ examTitle, examMode, questions, referenceAnswer, rubric, maxScore, customPrompt }) {
  const questionSummary = (questions || [])
    .map((q, idx) => `第 ${idx + 1} 題（配分 ${q.maxScore ?? 10} 分）：${q.prompt || "請見題卷圖檔"}`)
    .join("\n");

  const baseInstruction = customPrompt || [
    "你是一位專業且細心的台灣國中／國小數學閱卷老師。",
    "請根據題目、教師參考答案與配分規準，仔細辨識圖片中的學生手寫算式或紙本拍照作答內容。",
    "若字跡過於潦草、反光遮擋、跳步驟或數學符號模糊無法確信，請務必誠實調降 confidence（0~1），並在 needsReview 設為 true。",
  ].join("\n");

  return `${baseInstruction}

【測驗資訊】
- 測驗名稱：${examTitle || "數學測驗"}
- 派題模式：${examMode === "exam" ? "整份考卷" : "單題／分題練習"}
- 總分滿分：${maxScore || 100}

【題目內容】
${questionSummary || "（依教師上傳題卷為準）"}

【教師參考答案】
${referenceAnswer || "未提供固定答案，請依正確數學邏輯自行驗算評分"}

【配分規準 (Rubric)】
${rubric || "列式正確給部分分數，計算正確給滿分"}

請「只輸出純 JSON 物件」（不要加 Markdown 程式碼圍欄以外的多餘說明），格式如下：
{
  "recognizedWork": "辨識出的學生手寫算式與最終答案摘要（繁體中文）",
  "isCorrect": true,
  "score": 85,
  "maxScore": ${maxScore || 100},
  "confidence": 0.92,
  "needsReview": false,
  "reviewReason": "",
  "stepFeedback": [
    "步驟一：...",
    "步驟二：..."
  ],
  "errorAnalysis": "若有錯誤或扣分，說明具體觀念或計算問題；全對則給予簡短鼓勵。"
}`;
}

function parseGradingResponse(rawText, fallbackMaxScore = 100, confidenceThreshold = DEFAULT_CONFIDENCE_THRESHOLD) {
  if (!rawText || typeof rawText !== "string") {
    throw new Error("AI 回應內容為空");
  }

  let cleaned = rawText.trim();
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced) {
    cleaned = fenced[1].trim();
  } else {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      cleaned = cleaned.slice(firstBrace, lastBrace + 1);
    }
  }

  const parsed = JSON.parse(cleaned);
  const maxScore = Number.isFinite(Number(parsed.maxScore)) && Number(parsed.maxScore) > 0
    ? Number(parsed.maxScore)
    : Number(fallbackMaxScore) || 100;

  let score = Number(parsed.score);
  if (!Number.isFinite(score)) score = 0;
  score = Math.max(0, Math.min(maxScore, score));

  let confidence = Number(parsed.confidence);
  if (!Number.isFinite(confidence)) confidence = 0.5;
  confidence = Math.max(0, Math.min(1, confidence));

  const needsReview = Boolean(parsed.needsReview) || confidence < confidenceThreshold;

  return {
    recognizedWork: String(parsed.recognizedWork || "（未能完整辨識手寫內容）"),
    isCorrect: Boolean(parsed.isCorrect),
    score,
    maxScore,
    confidence: Number(confidence.toFixed(2)),
    needsReview,
    reviewReason: String(
      parsed.reviewReason ||
      (needsReview ? `AI 辨識信心度 (${Math.round(confidence * 100)}%) 低於門檻，建議教師人工複核` : "")
    ),
    stepFeedback: Array.isArray(parsed.stepFeedback) ? parsed.stepFeedback.map(String) : [],
    errorAnalysis: String(parsed.errorAnalysis || ""),
  };
}

function validateProviderRequest({ provider, model, apiKey }) {
  if (!provider || !PROVIDER_CONFIG[provider]) {
    throw new Error(`不支援的 AI 服務商：${provider}`);
  }
  if (!apiKey || typeof apiKey !== "string" || apiKey.trim().length < 10) {
    throw new Error("請提供有效的 API Key");
  }
  const chosenModel = model || PROVIDER_CONFIG[provider].allowedModels[0];
  return {
    provider,
    model: chosenModel,
    apiKey: apiKey.trim(),
  };
}

module.exports = {
  DEFAULT_CONFIDENCE_THRESHOLD,
  PROVIDER_CONFIG,
  buildGradingPrompt,
  parseGradingResponse,
  validateProviderRequest,
};
