import { compressImageSource, formatBytes } from "./image-utils.js";
import { HandwritingPad } from "./handwriting-canvas.js";

export function initStudentView({ adapter, rootEl, initialExamId = "", initialCode = "", onSwitchHome }) {
  const state = {
    exam: null,
    examId: initialExamId,
    roomCode: initialCode,
    className: localStorage.getItem("math_student_last_class") || "",
    seatNumber: localStorage.getItem("math_student_last_seat") || "",
    questionInputs: [], // [{ questionId, questionTitle, mode: 'canvas'|'photo', pad, photoResult, draftStatusEl }]
  };

  function render() {
    if (!state.exam) {
      rootEl.innerHTML = `
        <section class="panel student-lookup-panel">
          <div class="panel-header">
            <div>
              <h2>學生作答入口</h2>
              <p class="muted">輸入老師提供的測驗代碼與場次代碼即可開始作答，無須註冊帳號。</p>
            </div>
            <button type="button" class="btn btn-ghost" id="student-back-home-btn">返回首頁</button>
          </div>
          <form id="exam-lookup-form" class="form-grid">
            <label class="field">
              <span>測驗代碼 (Exam ID)</span>
              <input type="text" id="lookup-exam-id" value="${escapeAttr(state.examId)}" placeholder="例如：DEMO-801" required />
            </label>
            <label class="field">
              <span>場次代碼</span>
              <input type="text" id="lookup-room-code" value="${escapeAttr(state.roomCode)}" placeholder="例如：MATH88" required />
            </label>
            <div class="form-actions">
              <button type="submit" class="btn btn-primary" id="lookup-submit-btn">開啟數學題目</button>
            </div>
          </form>
          <p id="lookup-error" class="inline-alert inline-alert-error hidden"></p>
        </section>
      `;

      rootEl.querySelector("#student-back-home-btn").addEventListener("click", onSwitchHome);
      rootEl.querySelector("#exam-lookup-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const examId = rootEl.querySelector("#lookup-exam-id").value.trim();
        const roomCode = rootEl.querySelector("#lookup-room-code").value.trim();
        await loadExam(examId, roomCode);
      });
      return;
    }

    const exam = state.exam;
    const isFullExam = exam.mode === "exam";
    const questions =
      exam.questions && exam.questions.length > 0
        ? exam.questions
        : [{ id: "full-paper", prompt: "請依上方考卷題目作答，完成後可手寫或拍照上傳。", maxScore: exam.maxScore || 100 }];

    const assetHtml = exam.examAssetUrl
      ? exam.examAssetType === "application/pdf" || exam.examAssetUrl.startsWith("data:application/pdf")
        ? `<div class="exam-asset-box">
             <div class="asset-bar">
               <strong>整份考卷 PDF</strong>
               <a href="${escapeAttr(exam.examAssetUrl)}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm">新分頁開啟 PDF</a>
             </div>
             <iframe class="pdf-preview" src="${escapeAttr(exam.examAssetUrl)}" title="考卷 PDF"></iframe>
           </div>`
        : `<div class="exam-asset-box">
             <div class="asset-bar"><strong>考卷題目圖檔</strong><span class="muted">雙指可放大檢視</span></div>
             <img src="${escapeAttr(exam.examAssetUrl)}" alt="數學考卷題目" class="exam-asset-img" />
           </div>`
      : "";

    rootEl.innerHTML = `
      <section class="student-workspace">
        <div class="panel student-header-card">
          <div class="panel-header">
            <div>
              <span class="meta-line">${isFullExam ? "整份考卷模式" : "單題／分題練習"} · 滿分 ${exam.maxScore || 100} 分</span>
              <h2>${escapeHtml(exam.title)}</h2>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="student-change-exam-btn">切換測驗</button>
          </div>
          <div class="identity-grid">
            <label class="field">
              <span>班級（必填，請勿輸入姓名）</span>
              <input type="text" id="student-class-input" maxlength="20" value="${escapeAttr(state.className)}" placeholder="例如：801" required />
            </label>
            <label class="field">
              <span>座號（必填）</span>
              <input type="text" id="student-seat-input" maxlength="10" value="${escapeAttr(state.seatNumber)}" placeholder="例如：05" required />
            </label>
            <label class="field">
              <span>場次代碼</span>
              <input type="text" id="student-room-input" maxlength="16" value="${escapeAttr(state.roomCode)}" placeholder="例如：MATH88" required />
            </label>
          </div>
        </div>

        ${assetHtml}

        <div id="student-questions-list" class="questions-stack"></div>

        <div class="panel student-submit-bar">
          <div id="student-submit-status" class="muted">系統已自動暫存你的手寫草稿於本機瀏覽器。</div>
          <button type="button" class="btn btn-primary btn-lg" id="student-submit-all-btn">送出數學作答</button>
        </div>
        <div id="student-feedback-banner" class="hidden"></div>
      </section>
    `;

    rootEl.querySelector("#student-change-exam-btn").addEventListener("click", () => {
      state.exam = null;
      render();
    });

    const classEl = rootEl.querySelector("#student-class-input");
    const seatEl = rootEl.querySelector("#student-seat-input");
    const roomEl = rootEl.querySelector("#student-room-input");

    const updateDraftKeys = () => {
      state.className = classEl.value.trim();
      state.seatNumber = seatEl.value.trim();
      localStorage.setItem("math_student_last_class", state.className);
      localStorage.setItem("math_student_last_seat", state.seatNumber);
      state.questionInputs.forEach((qi) => {
        if (qi.pad) {
          qi.pad.setDraftKey(makeDraftKey(exam.id, qi.questionId, state.className, state.seatNumber));
        }
      });
    };
    classEl.addEventListener("change", updateDraftKeys);
    seatEl.addEventListener("change", updateDraftKeys);
    roomEl.addEventListener("input", () => {
      state.roomCode = roomEl.value.trim();
    });

    const listEl = rootEl.querySelector("#student-questions-list");
    state.questionInputs = questions.map((q, idx) =>
      mountQuestionCard(listEl, exam.id, q, idx, state.className, state.seatNumber)
    );

    rootEl.querySelector("#student-submit-all-btn").addEventListener("click", handleSubmitAll);
  }

  async function loadExam(examId, roomCode) {
    const errEl = rootEl.querySelector("#lookup-error");
    try {
      if (errEl) errEl.classList.add("hidden");
      const exam = await adapter.getExamForStudent(examId);
      if (roomCode && exam.roomCode && roomCode.toUpperCase() !== exam.roomCode.toUpperCase()) {
        throw new Error("場次代碼不相符，請再確認老師提供的代碼。");
      }
      state.examId = exam.id;
      state.roomCode = roomCode || exam.roomCode || "";
      state.exam = exam;
      render();
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message || "無法開啟測驗";
        errEl.classList.remove("hidden");
      }
    }
  }

  async function handleSubmitAll() {
    const className = rootEl.querySelector("#student-class-input").value.trim();
    const seatNumber = rootEl.querySelector("#student-seat-input").value.trim();
    const roomCode = rootEl.querySelector("#student-room-input").value.trim();
    const banner = rootEl.querySelector("#student-feedback-banner");
    const submitBtn = rootEl.querySelector("#student-submit-all-btn");

    if (!className || !seatNumber || !roomCode) {
      showBanner(banner, "error", "請先填寫「班級」、「座號」與「場次代碼」再送出。");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "壓縮圖片並上傳中…";
    banner.className = "hidden";

    try {
      const preparedAnswers = [];
      for (const qi of state.questionInputs) {
        if (qi.mode === "photo") {
          if (!qi.photoResult) {
            throw new Error(`「${qi.questionTitle}」選擇了拍照上傳，請先拍攝或選擇一張作答照片。`);
          }
          preparedAnswers.push({
            questionId: qi.questionId,
            questionTitle: qi.questionTitle,
            inputType: "photo",
            blob: qi.photoResult.blob,
            dataUrl: qi.photoResult.dataUrl,
            sizeBytes: qi.photoResult.sizeBytes,
          });
        } else {
          if (!qi.pad.hasInk) {
            throw new Error(`「${qi.questionTitle}」尚未作答，請在手寫區書寫或切換為拍照上傳。`);
          }
          const compressed = await compressImageSource(qi.pad.canvas);
          preparedAnswers.push({
            questionId: qi.questionId,
            questionTitle: qi.questionTitle,
            inputType: "canvas",
            blob: compressed.blob,
            dataUrl: compressed.dataUrl,
            sizeBytes: compressed.sizeBytes,
          });
        }
      }

      await adapter.submitStudentAnswers({
        examId: state.exam.id,
        roomCode,
        className,
        seatNumber,
        answers: preparedAnswers,
      });

      state.questionInputs.forEach((qi) => qi.pad?.clearDraft());
      showBanner(
        banner,
        "success",
        `已成功送出！班級 ${className} 座號 ${seatNumber} 的作答圖檔已儲存至老師的資料庫，請等待老師批改。`
      );
      submitBtn.textContent = "已完成送出";
    } catch (err) {
      showBanner(banner, "error", err.message || "送出失敗，請檢查網路後重試（你的手寫草稿已安全保留）。");
      submitBtn.disabled = false;
      submitBtn.textContent = "送出數學作答";
    }
  }

  render();
  if (initialExamId) {
    loadExam(initialExamId, initialCode);
  }
}

function mountQuestionCard(container, examId, q, index, className, seatNumber) {
  const questionTitle = `第 ${index + 1} 題`;
  const card = document.createElement("article");
  card.className = "panel question-card";
  card.innerHTML = `
    <div class="question-head">
      <div>
        <span class="q-badge">${questionTitle} · ${q.maxScore || 50} 分</span>
        <p class="question-prompt">${escapeHtml(q.prompt || "請寫出完整解題過程")}</p>
      </div>
      <div class="mode-tabs" role="tablist">
        <button type="button" class="tab-btn active" data-mode="canvas">網頁手寫區</button>
        <button type="button" class="tab-btn" data-mode="photo">紙本拍照上傳</button>
      </div>
    </div>

    <div class="canvas-pane">
      <div class="canvas-toolbar">
        <div class="tool-group">
          <button type="button" class="tool-chip active" data-pen="black">黑筆</button>
          <button type="button" class="tool-chip" data-pen="blue">藍筆</button>
          <button type="button" class="tool-chip" data-pen="eraser">橡皮擦</button>
        </div>
        <div class="tool-group">
          <button type="button" class="btn btn-ghost btn-sm" data-action="undo">復原</button>
          <button type="button" class="btn btn-ghost btn-sm" data-action="clear">清空</button>
        </div>
      </div>
      <div class="canvas-stage">
        <canvas class="math-canvas" aria-label="${questionTitle}手寫作答區"></canvas>
      </div>
      <div class="draft-indicator muted">尚未書寫（將自動暫存草稿）</div>
    </div>

    <div class="photo-pane hidden">
      <div class="photo-upload-zone">
        <label class="btn btn-secondary upload-btn">
          開啟相機拍照或選取照片
          <input type="file" accept="image/*" capture="environment" class="sr-only photo-file-input" />
        </label>
        <p class="muted">系統會自動壓縮為限寬 1600px JPEG，省流量且確保清晰辨識。</p>
      </div>
      <div class="photo-preview-wrap hidden">
        <img class="photo-preview-img" alt="學生拍照作答預覽" />
        <div class="photo-meta muted"></div>
      </div>
    </div>
  `;

  container.appendChild(card);

  const canvasEl = card.querySelector(".math-canvas");
  const draftStatusEl = card.querySelector(".draft-indicator");
  const pad = new HandwritingPad(canvasEl, {
    draftKey: makeDraftKey(examId, q.id, className, seatNumber),
    onChange: ({ hasInk, restored, savedAt }) => {
      if (!hasInk) {
        draftStatusEl.textContent = "尚未書寫（將自動暫存草稿）";
      } else if (restored) {
        draftStatusEl.textContent = "已恢復上次自動暫存的手寫草稿";
      } else {
        draftStatusEl.textContent = `已自動暫存草稿（${savedAt.toLocaleTimeString()}）`;
      }
    },
  });

  const itemState = {
    questionId: q.id,
    questionTitle,
    mode: "canvas",
    pad,
    photoResult: null,
  };

  const canvasPane = card.querySelector(".canvas-pane");
  const photoPane = card.querySelector(".photo-pane");
  card.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      card.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      itemState.mode = btn.dataset.mode;
      canvasPane.classList.toggle("hidden", itemState.mode !== "canvas");
      photoPane.classList.toggle("hidden", itemState.mode !== "photo");
    });
  });

  card.querySelectorAll("[data-pen]").forEach((btn) => {
    btn.addEventListener("click", () => {
      card.querySelectorAll("[data-pen]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const kind = btn.dataset.pen;
      if (kind === "eraser") pad.setTool({ isEraser: true });
      else if (kind === "blue") pad.setTool({ isEraser: false, color: "#1D4ED8" });
      else pad.setTool({ isEraser: false, color: "#17212B" });
    });
  });

  card.querySelector('[data-action="undo"]').addEventListener("click", () => pad.undo());
  card.querySelector('[data-action="clear"]').addEventListener("click", () => pad.clear());

  const fileInput = card.querySelector(".photo-file-input");
  const previewWrap = card.querySelector(".photo-preview-wrap");
  const previewImg = card.querySelector(".photo-preview-img");
  const photoMeta = card.querySelector(".photo-meta");

  fileInput.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    photoMeta.textContent = "正在壓縮圖片…";
    previewWrap.classList.remove("hidden");
    try {
      const compressed = await compressImageSource(file);
      itemState.photoResult = compressed;
      previewImg.src = compressed.dataUrl;
      photoMeta.textContent = `壓縮完成：${compressed.width}×${compressed.height} px · ${formatBytes(compressed.sizeBytes)}（原始 ${formatBytes(file.size)}）`;
    } catch (err) {
      itemState.photoResult = null;
      photoMeta.textContent = err.message || "圖片處理失敗";
    }
  });

  return itemState;
}

function makeDraftKey(examId, questionId, className, seatNumber) {
  return `math_draft_${examId}_${questionId}_${className || "anon"}_${seatNumber || "0"}`;
}

function showBanner(el, kind, message) {
  el.className = `inline-alert ${kind === "success" ? "inline-alert-success" : "inline-alert-error"}`;
  el.textContent = message;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/'/g, "&#39;");
}
