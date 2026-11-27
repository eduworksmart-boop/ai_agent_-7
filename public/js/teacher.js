import { APP_CONFIG, LOCAL_FIREBASE_STORAGE_KEY } from "./config.js";
import { downloadCsvFile, formatSubmissionsCsv } from "./csv-export.js";
import { formatBytes } from "./image-utils.js";

const SESSION_API_KEY_PREFIX = "math_teacher_apikey_";

export function initTeacherView({ adapter, rootEl, onSwitchToStudent, onConfigSaved }) {
  const state = {
    user: null,
    activeTab: "exams", // 'exams' | 'create' | 'grading'
    exams: [],
    selectedExamId: null,
    submissions: [],
    selectedSubmissionId: null,
    provider: "gemini",
    model: APP_CONFIG.aiProviders.gemini.models[0].id,
    customPrompt: APP_CONFIG.gradingPromptTemplate,
    onlyReviewFilter: false,
    gradingBusyId: null,
    batchGrading: false,
  };

  adapter.onAuthChange(async (user) => {
    state.user = user;
    if (user) {
      await refreshExams();
    } else {
      state.exams = [];
      state.submissions = [];
    }
    render();
  });

  async function refreshExams() {
    if (!state.user) return;
    state.exams = await adapter.listTeacherExams(state.user.uid);
    if (!state.selectedExamId && state.exams.length > 0) {
      state.selectedExamId = state.exams[0].id;
    }
    if (state.selectedExamId) {
      await refreshSubmissions(state.selectedExamId);
    }
  }

  async function refreshSubmissions(examId) {
    if (!examId) {
      state.submissions = [];
      return;
    }
    state.submissions = await adapter.listSubmissions(examId);
    if (state.submissions.length > 0 && !state.submissions.some((s) => s.id === state.selectedSubmissionId)) {
      state.selectedSubmissionId = state.submissions[0].id;
    }
  }

  function getStoredApiKey(provider) {
    return sessionStorage.getItem(`${SESSION_API_KEY_PREFIX}${provider}`) || "";
  }

  function setStoredApiKey(provider, key) {
    if (!key) sessionStorage.removeItem(`${SESSION_API_KEY_PREFIX}${provider}`);
    else sessionStorage.setItem(`${SESSION_API_KEY_PREFIX}${provider}`, key);
  }

  function render() {
    if (!state.user) {
      rootEl.innerHTML = `
        <section class="panel auth-gate-panel">
          <div class="auth-gate-body">
            <span class="meta-line">${adapter.mode === "demo" ? "單機展示模式（無須 Firebase 即可試用完整流程）" : "Firebase 雲端模式"}</span>
            <h2>教師管理與批改後台</h2>
            <p class="muted">
              ${
                adapter.mode === "demo"
                  ? "目前尚未設定 Firebase 連線，可直接以「展示教師」身分體驗派題、學生手寫／拍照與 AI 模擬批改。"
                  : "請使用您的 Google 帳號登入以建立測驗、取得學生手寫考卷，並呼叫多模型 AI 自動批改。"
              }
            </p>
            <div class="form-actions">
              <button type="button" class="btn btn-primary" id="teacher-signin-btn">
                ${adapter.mode === "demo" ? "以展示教師身分進入後台" : "使用 Google 帳號登入"}
              </button>
              <button type="button" class="btn btn-ghost" id="teacher-fb-config-btn">Firebase 專案連線設定</button>
            </div>
          </div>
        </section>
      `;
      rootEl.querySelector("#teacher-signin-btn").addEventListener("click", () => adapter.signInTeacher());
      rootEl.querySelector("#teacher-fb-config-btn").addEventListener("click", openFirebaseModal);
      return;
    }

    const currentExam = state.exams.find((e) => e.id === state.selectedExamId) || null;
    const filteredSubmissions = state.onlyReviewFilter
      ? state.submissions.filter((s) => s.status === "needs_review")
      : state.submissions;
    const currentSubmission =
      filteredSubmissions.find((s) => s.id === state.selectedSubmissionId) || filteredSubmissions[0] || null;

    rootEl.innerHTML = `
      <section class="teacher-shell">
        <div class="teacher-topbar panel">
          <div class="teacher-user-meta">
            <strong>${escapeHtml(state.user.displayName || "教師")}</strong>
            <span class="muted">${escapeHtml(state.user.email || "")}</span>
          </div>
          <div class="teacher-nav-tabs">
            <button type="button" class="tab-btn ${state.activeTab === "exams" ? "active" : ""}" data-tab="exams">我的派題與連結</button>
            <button type="button" class="tab-btn ${state.activeTab === "create" ? "active" : ""}" data-tab="create">＋ 派發新題目</button>
            <button type="button" class="tab-btn ${state.activeTab === "grading" ? "active" : ""}" data-tab="grading">AI 批改中心</button>
          </div>
          <div class="teacher-right-actions">
            <button type="button" class="btn btn-ghost btn-sm" id="teacher-fb-config-btn">Firebase 設定</button>
            <button type="button" class="btn btn-ghost btn-sm" id="teacher-signout-btn">登出</button>
          </div>
        </div>

        <div id="teacher-tab-content"></div>
      </section>
    `;

    rootEl.querySelectorAll(".teacher-nav-tabs .tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeTab = btn.dataset.tab;
        render();
      });
    });
    rootEl.querySelector("#teacher-fb-config-btn").addEventListener("click", openFirebaseModal);
    rootEl.querySelector("#teacher-signout-btn").addEventListener("click", () => adapter.signOutTeacher());

    const contentEl = rootEl.querySelector("#teacher-tab-content");
    if (state.activeTab === "exams") renderExamsTab(contentEl);
    else if (state.activeTab === "create") renderCreateTab(contentEl);
    else renderGradingTab(contentEl, currentExam, filteredSubmissions, currentSubmission);
  }

  function renderExamsTab(container) {
    if (state.exams.length === 0) {
      container.innerHTML = `
        <section class="panel empty-panel">
          <h3>尚未派發任何數學測驗</h3>
          <p class="muted">點擊上方「＋ 派發新題目」建立單題練習或整份考卷，系統會自動產生數位網址與 QR Code。</p>
        </section>
      `;
      return;
    }

    container.innerHTML = `
      <div class="exam-cards-grid">
        ${state.exams
          .map((exam) => {
            const shareUrl = buildStudentUrl(exam.id, exam.roomCode);
            return `
              <article class="panel exam-card">
                <div class="exam-card-top">
                  <span class="q-badge">${exam.mode === "exam" ? "整份考卷" : "單題練習"}</span>
                  <span class="code-pill">場次 ${escapeHtml(exam.roomCode)}</span>
                </div>
                <h3>${escapeHtml(exam.title)}</h3>
                <p class="muted">測驗代碼：<code>${escapeHtml(exam.id)}</code> · 題數：${(exam.questions || []).length || 1} · 滿分：${exam.maxScore || 100}</p>
                <div class="share-url-row">
                  <input type="text" readonly value="${escapeAttr(shareUrl)}" class="share-url-input" />
                </div>
                <div class="exam-card-actions">
                  <button type="button" class="btn btn-secondary btn-sm" data-copy-url="${escapeAttr(shareUrl)}">複製學生網址</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-qr-exam="${escapeAttr(exam.id)}">投影 QR Code</button>
                  <button type="button" class="btn btn-ghost btn-sm" data-test-student="${escapeAttr(exam.id)}">以學生視角開啟</button>
                  <button type="button" class="btn btn-primary btn-sm" data-open-grading="${escapeAttr(exam.id)}">進入批改</button>
                </div>
              </article>
            `;
          })
          .join("")}
      </div>
    `;

    container.querySelectorAll("[data-copy-url]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await navigator.clipboard?.writeText(btn.dataset.copyUrl);
        btn.textContent = "已複製網址";
        setTimeout(() => (btn.textContent = "複製學生網址"), 1500);
      });
    });

    container.querySelectorAll("[data-qr-exam]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const exam = state.exams.find((e) => e.id === btn.dataset.qrExam);
        if (exam) openQrModal(exam);
      });
    });

    container.querySelectorAll("[data-test-student]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const exam = state.exams.find((e) => e.id === btn.dataset.testStudent);
        if (exam) onSwitchToStudent(exam.id, exam.roomCode);
      });
    });

    container.querySelectorAll("[data-open-grading]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        state.selectedExamId = btn.dataset.openGrading;
        state.activeTab = "grading";
        await refreshSubmissions(state.selectedExamId);
        render();
      });
    });
  }

  function renderCreateTab(container) {
    const defaultRoomCode = Math.random().toString(36).slice(2, 8).toUpperCase();
    container.innerHTML = `
      <section class="panel create-exam-panel">
        <h2>派發新的數學題目</h2>
        <form id="create-exam-form" class="form-stack">
          <div class="form-row-2">
            <label class="field">
              <span>測驗名稱</span>
              <input type="text" id="new-exam-title" placeholder="例如：八上二次方根隨堂測驗" required />
            </label>
            <label class="field">
              <span>派題模式</span>
              <select id="new-exam-mode">
                <option value="single">單題／分題練習（每題獨立手寫／拍照區）</option>
                <option value="exam">整份考卷（上傳題卷圖片／PDF＋作答區）</option>
              </select>
            </label>
          </div>

          <div class="form-row-2">
            <label class="field">
              <span>場次代碼（防學生誤入或冒填）</span>
              <input type="text" id="new-exam-code" value="${defaultRoomCode}" required />
            </label>
            <label class="field">
              <span>總分滿分</span>
              <input type="number" id="new-exam-maxscore" value="100" min="1" max="1000" required />
            </label>
          </div>

          <div id="asset-upload-block" class="field hidden">
            <span>上傳整份考卷圖片或 PDF（選填，支援 JPG / PNG / PDF）</span>
            <input type="file" id="new-exam-asset" accept="image/*,application/pdf" />
          </div>

          <div class="questions-builder">
            <div class="builder-head">
              <span>題目清單</span>
              <button type="button" class="btn btn-ghost btn-sm" id="add-question-row-btn">＋ 新增一題</button>
            </div>
            <div id="question-rows" class="question-rows"></div>
          </div>

          <div class="form-row-2">
            <label class="field">
              <span>參考答案（僅教師與 AI 批改可見，學生端無法讀取）</span>
              <textarea id="new-exam-ref" rows="3" placeholder="例如：第1題 x = 12；第2題 15 元"></textarea>
            </label>
            <label class="field">
              <span>配分規準 Rubric（選填）</span>
              <textarea id="new-exam-rubric" rows="3" placeholder="例如：列式正確給一半分數，計算與單位完全正確給滿分"></textarea>
            </label>
          </div>

          <div class="form-actions">
            <button type="submit" class="btn btn-primary" id="create-exam-submit-btn">建立測驗並產生學生網址</button>
          </div>
          <p id="create-exam-error" class="inline-alert inline-alert-error hidden"></p>
        </form>
      </section>
    `;

    const modeSelect = container.querySelector("#new-exam-mode");
    const assetBlock = container.querySelector("#asset-upload-block");
    modeSelect.addEventListener("change", () => {
      assetBlock.classList.toggle("hidden", modeSelect.value !== "exam");
    });

    const rowsEl = container.querySelector("#question-rows");
    const addRow = (promptVal = "", scoreVal = 50) => {
      const idx = rowsEl.children.length + 1;
      const row = document.createElement("div");
      row.className = "question-builder-row";
      row.innerHTML = `
        <span class="q-num">第 ${idx} 題</span>
        <input type="text" class="q-prompt-input" value="${escapeAttr(promptVal)}" placeholder="輸入數學題目文字（整份考卷模式可簡寫題號如：第1大題計算區）" required />
        <input type="number" class="q-score-input" value="${scoreVal}" min="1" max="500" title="配分" />
        <button type="button" class="btn btn-ghost btn-sm q-remove-btn">移除</button>
      `;
      row.querySelector(".q-remove-btn").addEventListener("click", () => {
        if (rowsEl.children.length > 1) {
          row.remove();
          Array.from(rowsEl.children).forEach((r, i) => (r.querySelector(".q-num").textContent = `第 ${i + 1} 題`));
        }
      });
      rowsEl.appendChild(row);
    };

    addRow("", 50);
    container.querySelector("#add-question-row-btn").addEventListener("click", () => addRow("", 50));

    container.querySelector("#create-exam-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const submitBtn = container.querySelector("#create-exam-submit-btn");
      const errEl = container.querySelector("#create-exam-error");
      submitBtn.disabled = true;
      submitBtn.textContent = "建立中…";
      errEl.classList.add("hidden");

      try {
        const title = container.querySelector("#new-exam-title").value.trim();
        const mode = modeSelect.value;
        const roomCode = container.querySelector("#new-exam-code").value.trim().toUpperCase();
        const maxScore = Number(container.querySelector("#new-exam-maxscore").value) || 100;
        const referenceAnswer = container.querySelector("#new-exam-ref").value.trim();
        const rubric = container.querySelector("#new-exam-rubric").value.trim();
        const assetFile = container.querySelector("#new-exam-asset")?.files?.[0] || null;

        const questions = Array.from(rowsEl.children).map((row, idx) => ({
          id: `q${idx + 1}`,
          prompt: row.querySelector(".q-prompt-input").value.trim(),
          maxScore: Number(row.querySelector(".q-score-input").value) || 50,
        }));

        const created = await adapter.createExam(
          { title, mode, roomCode, maxScore, questions, referenceAnswer, rubric },
          assetFile,
          state.user
        );

        await refreshExams();
        state.selectedExamId = created.id;
        state.activeTab = "exams";
        render();
      } catch (err) {
        errEl.textContent = err.message || "建立測驗失敗";
        errEl.classList.remove("hidden");
        submitBtn.disabled = false;
        submitBtn.textContent = "建立測驗並產生學生網址";
      }
    });
  }

  function renderGradingTab(container, currentExam, filteredSubmissions, currentSubmission) {
    const providerCfg = APP_CONFIG.aiProviders[state.provider];
    const currentKey = getStoredApiKey(state.provider);

    container.innerHTML = `
      <section class="grading-controls panel">
        <div class="grading-control-grid">
          <label class="field">
            <span>選擇測驗</span>
            <select id="grading-exam-select">
              ${state.exams
                .map((e) => `<option value="${escapeAttr(e.id)}" ${e.id === state.selectedExamId ? "selected" : ""}>${escapeHtml(e.title)} (${escapeHtml(e.roomCode)})</option>`)
                .join("")}
            </select>
          </label>
          <label class="field">
            <span>AI 服務商</span>
            <select id="grading-provider-select">
              ${Object.entries(APP_CONFIG.aiProviders)
                .map(([k, v]) => `<option value="${k}" ${k === state.provider ? "selected" : ""}>${escapeHtml(v.label)}</option>`)
                .join("")}
            </select>
          </label>
          <label class="field">
            <span>模型選擇</span>
            <select id="grading-model-select">
              ${providerCfg.models
                .map((m) => `<option value="${escapeAttr(m.id)}" ${m.id === state.model ? "selected" : ""}>${escapeHtml(m.name)}</option>`)
                .join("")}
            </select>
          </label>
          <label class="field">
            <span>教師 API Key（僅暫存於本分頁 sessionStorage，絕不寫入資料庫）</span>
            <input type="password" id="grading-apikey-input" value="${escapeAttr(currentKey)}" placeholder="${adapter.mode === "demo" ? "展示模式可留空直接模擬批改" : "貼上您的 API Key"}" />
          </label>
        </div>

        <div class="grading-action-bar">
          <div class="tool-group">
            <label class="checkbox-inline">
              <input type="checkbox" id="filter-review-checkbox" ${state.onlyReviewFilter ? "checked" : ""} />
              <span>僅顯示「待教師複核」(${state.submissions.filter((s) => s.status === "needs_review").length})</span>
            </label>
            <button type="button" class="btn btn-ghost btn-sm" id="refresh-submissions-btn">重新整理繳交名單</button>
          </div>
          <div class="tool-group">
            <button type="button" class="btn btn-secondary btn-sm" id="export-csv-btn" ${state.submissions.length === 0 ? "disabled" : ""}>一鍵匯出 CSV</button>
            <button type="button" class="btn btn-primary btn-sm" id="batch-grade-btn" ${state.batchGrading || state.submissions.length === 0 ? "disabled" : ""}>
              ${state.batchGrading ? "批次批改中…" : "批改全部未批改考卷"}
            </button>
          </div>
        </div>
        <p id="grading-error-banner" class="inline-alert inline-alert-error hidden"></p>
      </section>

      <div class="grading-split">
        <aside class="panel submission-list-panel">
          <h3>學生繳交清單（${filteredSubmissions.length}）</h3>
          <div class="submission-list">
            ${
              filteredSubmissions.length === 0
                ? `<p class="muted">目前尚無符合條件的學生作答紀錄。</p>`
                : filteredSubmissions
                    .map((s) => {
                      const active = currentSubmission && currentSubmission.id === s.id ? "active" : "";
                      const statusMeta = getStatusBadge(s);
                      return `
                        <button type="button" class="submission-item ${active}" data-sub-id="${escapeAttr(s.id)}">
                          <div>
                            <strong>${escapeHtml(s.className)} 班 ${escapeHtml(s.seatNumber)} 號</strong>
                            <div class="muted">${(s.answers || []).length} 份圖檔</div>
                          </div>
                          <span class="status-pill ${statusMeta.cls}">${statusMeta.label}</span>
                        </button>
                      `;
                    })
                    .join("")
            }
          </div>
        </aside>

        <section class="panel submission-detail-panel">
          ${renderSubmissionDetail(currentExam, currentSubmission)}
        </section>
      </div>
    `;

    container.querySelector("#grading-exam-select").addEventListener("change", async (e) => {
      state.selectedExamId = e.target.value;
      await refreshSubmissions(state.selectedExamId);
      render();
    });

    container.querySelector("#grading-provider-select").addEventListener("change", (e) => {
      state.provider = e.target.value;
      state.model = APP_CONFIG.aiProviders[state.provider].models[0].id;
      render();
    });

    container.querySelector("#grading-model-select").addEventListener("change", (e) => {
      state.model = e.target.value;
    });

    container.querySelector("#grading-apikey-input").addEventListener("input", (e) => {
      setStoredApiKey(state.provider, e.target.value.trim());
    });

    container.querySelector("#filter-review-checkbox").addEventListener("change", (e) => {
      state.onlyReviewFilter = e.target.checked;
      render();
    });

    container.querySelector("#refresh-submissions-btn").addEventListener("click", async () => {
      await refreshSubmissions(state.selectedExamId);
      render();
    });

    container.querySelector("#export-csv-btn").addEventListener("click", () => {
      if (!currentExam) return;
      const csv = formatSubmissionsCsv(currentExam.title, state.submissions);
      downloadCsvFile(`${currentExam.title || "math-grading"}_成績匯出.csv`, csv);
    });

    container.querySelector("#batch-grade-btn").addEventListener("click", async () => {
      const pending = state.submissions.filter((s) => s.status === "submitted");
      if (pending.length === 0) return;
      state.batchGrading = true;
      render();
      try {
        for (const sub of pending) {
          await runAiGrading(sub.id);
        }
      } catch (err) {
        showGradingError(err.message);
      } finally {
        state.batchGrading = false;
        await refreshSubmissions(state.selectedExamId);
        render();
      }
    });

    container.querySelectorAll("[data-sub-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedSubmissionId = btn.dataset.subId;
        render();
      });
    });

    if (currentSubmission) {
      const gradeSingleBtn = container.querySelector("#grade-single-btn");
      gradeSingleBtn?.addEventListener("click", async () => {
        state.gradingBusyId = currentSubmission.id;
        render();
        try {
          await runAiGrading(currentSubmission.id);
          await refreshSubmissions(state.selectedExamId);
        } catch (err) {
          showGradingError(err.message);
        } finally {
          state.gradingBusyId = null;
          render();
        }
      });

      const manualForm = container.querySelector("#manual-review-form");
      manualForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const score = Number(container.querySelector("#manual-score-input").value);
        const teacherNote = container.querySelector("#manual-note-input").value.trim();
        await adapter.saveManualReview({
          examId: currentExam.id,
          submissionId: currentSubmission.id,
          score,
          teacherNote,
          needsReview: false,
        });
        await refreshSubmissions(state.selectedExamId);
        render();
      });
    }
  }

  function renderSubmissionDetail(exam, sub) {
    if (!exam || !sub) {
      return `<p class="muted">請從左側選擇一位學生檢視手寫作答圖檔與批改結果。</p>`;
    }

    const g = sub.grading;
    const isBusy = state.gradingBusyId === sub.id;

    return `
      <div class="detail-head">
        <div>
          <h3>${escapeHtml(sub.className)} 班 ${escapeHtml(sub.seatNumber)} 號</h3>
          <span class="muted">繳交時間：${sub.submittedAtIso ? new Date(sub.submittedAtIso).toLocaleString() : "剛剛"}</span>
        </div>
        <button type="button" class="btn btn-primary" id="grade-single-btn" ${isBusy ? "disabled" : ""}>
          ${isBusy ? "AI 閱卷中…" : g ? "重新執行 AI 批改" : "執行 AI 自動批改"}
        </button>
      </div>

      <div class="detail-images-grid">
        ${(sub.answers || [])
          .map(
            (ans, idx) => `
              <figure class="answer-figure">
                <figcaption>
                  <strong>${escapeHtml(ans.questionTitle || `第 ${idx + 1} 題`)}</strong>
                  <span class="muted">${ans.inputType === "photo" ? "紙本拍照" : "網頁手寫"} · ${formatBytes(ans.sizeBytes)}</span>
                </figcaption>
                ${
                  ans.previewUrl
                    ? `<a href="${escapeAttr(ans.previewUrl)}" target="_blank" rel="noopener"><img src="${escapeAttr(ans.previewUrl)}" alt="學生手寫作答圖" class="answer-img" /></a>`
                    : `<div class="muted">圖檔載入中或無預覽</div>`
                }
              </figure>
            `
          )
          .join("")}
      </div>

      ${
        g
          ? `
            <div class="grading-result-box ${g.needsReview ? "needs-review-box" : ""}">
              <div class="result-top">
                <div class="score-display">得分：<strong>${g.score}</strong> / ${g.maxScore}</div>
                <div class="confidence-display">AI 信心度：<strong>${Math.round((g.confidence || 0) * 100)}%</strong> · ${escapeHtml(g.provider || "")}/${escapeHtml(g.model || "")}</div>
              </div>
              ${
                g.needsReview
                  ? `<div class="inline-alert inline-alert-warn"><strong>待教師複核：</strong>${escapeHtml(g.reviewReason || "AI 對字跡或符號辨識信心不足，請教師確認分數。")}</div>`
                  : ""
              }
              <p><strong>AI 辨識算式：</strong>${escapeHtml(g.recognizedWork)}</p>
              ${
                (g.stepFeedback || []).length > 0
                  ? `<ul>${g.stepFeedback.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>`
                  : ""
              }
              <p><strong>總評與錯誤分析：</strong>${escapeHtml(g.errorAnalysis)}</p>

              <form id="manual-review-form" class="manual-review-form">
                <h4>教師人工覆核／調分</h4>
                <div class="form-row-2">
                  <label class="field">
                    <span>核定分數</span>
                    <input type="number" id="manual-score-input" value="${g.score}" min="0" max="${g.maxScore}" />
                  </label>
                  <label class="field">
                    <span>教師評語補充</span>
                    <input type="text" id="manual-note-input" value="${escapeAttr(g.teacherNote || "")}" placeholder="選填：補充給學生的提醒" />
                  </label>
                </div>
                <button type="submit" class="btn btn-secondary btn-sm">儲存覆核結果並標記已確認</button>
              </form>
            </div>
          `
          : `<div class="inline-alert inline-alert-info">尚未批改。請確認上方 AI 模型與 API Key 後點擊「執行 AI 自動批改」。</div>`
      }
    `;
  }

  async function runAiGrading(submissionId) {
    const apiKey = getStoredApiKey(state.provider);
    if (adapter.mode === "firebase" && !apiKey) {
      throw new Error(`請先在上方貼上您的 ${APP_CONFIG.aiProviders[state.provider].label} API Key。`);
    }
    return adapter.gradeSubmission({
      examId: state.selectedExamId,
      submissionId,
      provider: state.provider,
      model: state.model,
      apiKey,
      customPrompt: state.customPrompt,
    });
  }

  function showGradingError(msg) {
    const el = rootEl.querySelector("#grading-error-banner");
    if (el) {
      el.textContent = msg;
      el.classList.remove("hidden");
    }
  }

  function openQrModal(exam) {
    const url = buildStudentUrl(exam.id, exam.roomCode);
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.innerHTML = `
      <div class="modal-card">
        <div class="modal-head">
          <h3>投影給學生掃描作答</h3>
          <button type="button" class="btn btn-ghost btn-sm" id="close-qr-btn">關閉</button>
        </div>
        <p class="muted">${escapeHtml(exam.title)} · 場次代碼 <strong>${escapeHtml(exam.roomCode)}</strong></p>
        <div id="qr-svg-container" class="qr-box"></div>
        <p class="qr-url-text"><code>${escapeHtml(url)}</code></p>
      </div>
    `;
    document.body.appendChild(modal);
    if (typeof window.qrcode === "function") {
      const qr = window.qrcode(0, "M");
      qr.addData(url);
      qr.make();
      modal.querySelector("#qr-svg-container").innerHTML = qr.createSvgTag({ cellSize: 6, margin: 4 });
    } else {
      modal.querySelector("#qr-svg-container").textContent = "QR 元件未載入，請直接複製下方網址。";
    }
    modal.querySelector("#close-qr-btn").addEventListener("click", () => modal.remove());
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.remove();
    });
  }

  function openFirebaseModal() {
    const currentRaw = localStorage.getItem(LOCAL_FIREBASE_STORAGE_KEY) || "";
    const modal = document.createElement("div");
    modal.className = "modal-backdrop";
    modal.innerHTML = `
      <div class="modal-card modal-card-wide">
        <div class="modal-head">
          <h3>Firebase 專案連線設定</h3>
          <button type="button" class="btn btn-ghost btn-sm" id="close-fb-btn">關閉</button>
        </div>
        <p class="muted">若您尚未編輯 <code>public/js/config.js</code>，可直接在此貼上 Firebase Web App 設定 JSON（只存於本機瀏覽器）；清空儲存則切回「單機展示模式」。</p>
        <textarea id="fb-json-textarea" rows="8" placeholder='{"apiKey":"...","authDomain":"...","projectId":"...","storageBucket":"...","messagingSenderId":"...","appId":"..."}'>${escapeHtml(currentRaw)}</textarea>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" id="fb-reset-demo-btn">清除設定（切回展示模式）</button>
          <button type="button" class="btn btn-primary" id="fb-save-btn">儲存並套用</button>
        </div>
        <p id="fb-modal-err" class="inline-alert inline-alert-error hidden"></p>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector("#close-fb-btn").addEventListener("click", () => modal.remove());
    modal.querySelector("#fb-reset-demo-btn").addEventListener("click", () => {
      localStorage.removeItem(LOCAL_FIREBASE_STORAGE_KEY);
      modal.remove();
      onConfigSaved();
    });
    modal.querySelector("#fb-save-btn").addEventListener("click", () => {
      const val = modal.querySelector("#fb-json-textarea").value.trim();
      const errEl = modal.querySelector("#fb-modal-err");
      try {
        const parsed = JSON.parse(val);
        if (!parsed.apiKey || !parsed.projectId || !parsed.storageBucket) {
          throw new Error("JSON 需包含 apiKey、projectId 與 storageBucket");
        }
        localStorage.setItem(LOCAL_FIREBASE_STORAGE_KEY, JSON.stringify(parsed));
        modal.remove();
        onConfigSaved();
      } catch (err) {
        errEl.textContent = err.message || "JSON 格式不正確";
        errEl.classList.remove("hidden");
      }
    });
  }
}

function getStatusBadge(sub) {
  if (sub.status === "needs_review") return { label: `待複核 (${sub.grading?.score ?? "?"})`, cls: "pill-warn" };
  if (sub.status === "graded") return { label: `已批改 ${sub.grading?.score ?? 0}分`, cls: "pill-ok" };
  return { label: "待批改", cls: "pill-neutral" };
}

function buildStudentUrl(examId, roomCode) {
  const url = new URL(window.location.href);
  url.search = "";
  url.searchParams.set("mode", "student");
  url.searchParams.set("exam", examId);
  if (roomCode) url.searchParams.set("code", roomCode);
  return url.toString();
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
