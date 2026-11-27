/**
 * CSV 匯出工具模組（含 UTF-8 BOM 以確保 Excel 開啟繁體中文不亂碼）
 */

export function escapeCsvCell(value) {
  const str = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function formatSubmissionsCsv(examTitle, submissions) {
  const headers = [
    "測驗名稱",
    "班級",
    "座號",
    "作答方式",
    "批改狀態",
    "得分",
    "滿分",
    "AI信心度(%)",
    "是否待複核",
    "AI辨識算式",
    "AI批改評語與解析",
    "使用模型",
    "提交時間",
  ];

  const statusMap = {
    submitted: "待批改",
    graded: "已批改",
    needs_review: "待教師複核",
  };

  const rows = (submissions || []).map((sub) => {
    const g = sub.grading || {};
    const modes = Array.from(
      new Set((sub.answers || []).map((a) => (a.inputType === "photo" ? "拍照上傳" : "網頁手寫")))
    ).join("＋");
    const confidencePct = typeof g.confidence === "number" ? Math.round(g.confidence * 100) : "";
    const feedback = [
      ...(Array.isArray(g.stepFeedback) ? g.stepFeedback : []),
      g.errorAnalysis || "",
      g.teacherNote ? `[教師補充] ${g.teacherNote}` : "",
    ]
      .filter(Boolean)
      .join(" | ");

    return [
      examTitle || "",
      sub.className || "",
      sub.seatNumber || "",
      modes || "手寫",
      statusMap[sub.status] || sub.status || "待批改",
      g.score ?? "",
      g.maxScore ?? "",
      confidencePct,
      g.needsReview ? "是" : g.score !== undefined ? "否" : "",
      g.recognizedWork || "",
      feedback,
      g.model ? `${g.provider || ""}/${g.model}` : "",
      sub.submittedAtIso || "",
    ].map(escapeCsvCell);
  });

  const lines = [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.join(","))];
  return "\uFEFF" + lines.join("\r\n");
}

export function downloadCsvFile(filename, csvContent) {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
