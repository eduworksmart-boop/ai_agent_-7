const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const {
  buildGradingPrompt,
  parseGradingResponse,
  validateProviderRequest,
} = require("./grading-core");

admin.initializeApp();

const db = admin.firestore();
const storage = admin.storage();

async function downloadImageAsBase64(storagePath) {
  const bucket = storage.bucket();
  const file = bucket.file(storagePath);
  const [exists] = await file.exists();
  if (!exists) {
    throw new HttpsError("not-found", `找不到學生作答圖檔：${storagePath}`);
  }
  const [metadata] = await file.getMetadata();
  const [buffer] = await file.download();
  return {
    mimeType: metadata.contentType || "image/jpeg",
    base64: buffer.toString("base64"),
  };
}

async function callGemini({ apiKey, model, prompt, images }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const parts = [{ text: prompt }];
  for (const img of images) {
    parts.push({
      inline_data: {
        mime_type: img.mimeType,
        data: img.base64,
      },
    });
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new HttpsError("internal", `Gemini API 呼叫失敗 (${res.status})：${errText.slice(0, 300)}`);
  }

  const data = await res.json();
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

async function callOpenAI({ apiKey, model, prompt, images }) {
  const content = [{ type: "text", text: prompt }];
  for (const img of images) {
    content.push({
      type: "image_url",
      image_url: {
        url: `data:${img.mimeType};base64,${img.base64}`,
        detail: "high",
      },
    });
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [{ role: "user", content }],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new HttpsError("internal", `OpenAI API 呼叫失敗 (${res.status})：${errText.slice(0, 300)}`);
  }

  const data = await res.json();
  return data?.choices?.[0]?.message?.content || "";
}

async function callClaude({ apiKey, model, prompt, images }) {
  const content = [];
  for (const img of images) {
    content.push({
      type: "image",
      source: {
        type: "base64",
        media_type: img.mimeType,
        data: img.base64,
      },
    });
  }
  content.push({ type: "text", text: prompt });

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 1500,
      temperature: 0.1,
      messages: [{ role: "user", content }],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new HttpsError("internal", `Claude API 呼叫失敗 (${res.status})：${errText.slice(0, 300)}`);
  }

  const data = await res.json();
  const textBlock = (data?.content || []).find((b) => b.type === "text");
  return textBlock?.text || "";
}

exports.gradeSubmission = onCall({ region: "asia-east1", cors: true, timeoutSeconds: 120 }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "請先以教師 Google 帳號登入");
  }

  const { examId, submissionId, provider, model, apiKey, customPrompt } = request.data || {};
  if (!examId || !submissionId) {
    throw new HttpsError("invalid-argument", "缺少 examId 或 submissionId");
  }

  let validated;
  try {
    validated = validateProviderRequest({ provider, model, apiKey });
  } catch (err) {
    throw new HttpsError("invalid-argument", err.message);
  }

  const examRef = db.collection("exams").doc(examId);
  const examSnap = await examRef.get();
  if (!examSnap.exists) {
    throw new HttpsError("not-found", "找不到該測驗");
  }
  const exam = examSnap.data();
  if (exam.teacherUid !== request.auth.uid) {
    throw new HttpsError("permission-denied", "僅測驗建立者可執行 AI 批改");
  }

  const subRef = examRef.collection("submissions").doc(submissionId);
  const subSnap = await subRef.get();
  if (!subSnap.exists) {
    throw new HttpsError("not-found", "找不到該學生作答紀錄");
  }
  const submission = subSnap.data();

  const answerKeySnap = await examRef.collection("private").doc("answerKey").get();
  const answerKey = answerKeySnap.exists ? answerKeySnap.data() : {};

  const imagePaths = (submission.answers || [])
    .map((ans) => ans.storagePath)
    .filter((p) => typeof p === "string" && p.startsWith(`submissions/${examId}/`));

  if (imagePaths.length === 0) {
    throw new HttpsError("failed-precondition", "此筆繳交沒有可批改的圖檔");
  }

  const images = await Promise.all(imagePaths.map(downloadImageAsBase64));
  const maxScore = Number(exam.maxScore) || 100;
  const prompt = buildGradingPrompt({
    examTitle: exam.title,
    examMode: exam.mode,
    questions: exam.questions,
    referenceAnswer: answerKey.referenceAnswer,
    rubric: answerKey.rubric,
    maxScore,
    customPrompt,
  });

  let rawText = "";
  if (validated.provider === "gemini") {
    rawText = await callGemini({ apiKey: validated.apiKey, model: validated.model, prompt, images });
  } else if (validated.provider === "openai") {
    rawText = await callOpenAI({ apiKey: validated.apiKey, model: validated.model, prompt, images });
  } else if (validated.provider === "claude") {
    rawText = await callClaude({ apiKey: validated.apiKey, model: validated.model, prompt, images });
  }

  let parsed;
  try {
    parsed = parseGradingResponse(rawText, maxScore);
  } catch (err) {
    throw new HttpsError("internal", `AI 回應 JSON 解析失敗：${err.message}`);
  }

  const gradingRecord = {
    ...parsed,
    provider: validated.provider,
    model: validated.model,
    gradedAt: new Date().toISOString(),
  };

  await subRef.update({
    grading: gradingRecord,
    status: gradingRecord.needsReview ? "needs_review" : "graded",
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  return gradingRecord;
});
