import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  buildGradingPrompt,
  parseGradingResponse,
  validateProviderRequest,
} = require("../functions/grading-core.js");

import { escapeCsvCell, formatSubmissionsCsv } from "../public/js/csv-export.js";
import { APP_CONFIG } from "../public/js/config.js";

test("buildGradingPrompt 包含測驗名稱、題目、參考答案與 Rubric", () => {
  const prompt = buildGradingPrompt({
    examTitle: "一元一次方程式小考",
    examMode: "single",
    questions: [{ prompt: "3x - 7 = 2x + 5", maxScore: 50 }],
    referenceAnswer: "x = 12",
    rubric: "移項正確 25 分，答案正確 25 分",
    maxScore: 50,
  });

  assert.match(prompt, /一元一次方程式小考/);
  assert.match(prompt, /3x - 7 = 2x \+ 5/);
  assert.match(prompt, /x = 12/);
  assert.match(prompt, /移項正確 25 分/);
});

test("parseGradingResponse 正確解析 Markdown fenced JSON 並強制信心門檻", () => {
  const raw = "```json\n" + JSON.stringify({
    recognizedWork: "3x + 2x = 5 - 7",
    isCorrect: false,
    score: 120,
    maxScore: 100,
    confidence: 0.62,
    needsReview: false,
    stepFeedback: ["步驟一：移項變號錯誤"],
    errorAnalysis: "筆跡較潦草",
  }) + "\n```";

  const parsed = parseGradingResponse(raw, 100);
  assert.equal(parsed.score, 100);
  assert.equal(parsed.confidence, 0.62);
  assert.equal(parsed.needsReview, true);
  assert.match(parsed.reviewReason, /62%/);
});

test("validateProviderRequest 拒絕無效服務商或過短 API Key", () => {
  assert.throws(() => validateProviderRequest({ provider: "unknown", apiKey: "123456789012" }));
  assert.throws(() => validateProviderRequest({ provider: "gemini", apiKey: "short" }));
  const valid = validateProviderRequest({ provider: "claude", model: "claude-sonnet-4-20250514", apiKey: "sk-ant-valid-key-12345" });
  assert.equal(valid.provider, "claude");
});

test("CSV 匯出具備 UTF-8 BOM、防公式注入與引號跳脫", () => {
  assert.equal(escapeCsvCell("=CMD()"), "'=CMD()");
  assert.equal(escapeCsvCell('a,"b"'), '"a,""b"""');

  const csv = formatSubmissionsCsv("數學小考", [
    {
      className: "801",
      seatNumber: "05",
      status: "needs_review",
      submittedAtIso: "2026-11-27T06:00:00Z",
      answers: [{ inputType: "canvas" }],
      grading: {
        score: 75,
        maxScore: 100,
        confidence: 0.7,
        needsReview: true,
        recognizedWork: "x = 12",
        stepFeedback: ["步驟清楚"],
        errorAnalysis: "符號略模糊",
        provider: "gemini",
        model: "gemini-2.5-flash",
      },
    },
  ]);

  assert.ok(csv.startsWith("\uFEFF測驗名稱,班級,座號"));
  assert.match(csv, /801,05,網頁手寫,待教師複核,75,100,70,是/);
});

test("APP_CONFIG 預設包含三家模型與 1600px JPEG 壓縮參數", () => {
  assert.equal(APP_CONFIG.imageLimits.maxWidth, 1600);
  assert.ok(APP_CONFIG.aiProviders.gemini.models.length >= 1);
  assert.ok(APP_CONFIG.aiProviders.openai.models.length >= 1);
  assert.ok(APP_CONFIG.aiProviders.claude.models.length >= 1);
});
