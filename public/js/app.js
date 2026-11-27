import { createStorageAdapter } from "./storage-adapter.js";
import { initStudentView } from "./student.js";
import { initTeacherView } from "./teacher.js";

function bootstrap() {
  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get("mode");
  const examParam = params.get("exam") || "";
  const codeParam = params.get("code") || "";

  let adapter = createStorageAdapter();
  const modeBadgeEl = document.getElementById("runtime-mode-badge");
  const appRootEl = document.getElementById("app-root");

  function updateHeaderMode() {
    modeBadgeEl.textContent = adapter.mode === "firebase" ? "Firebase 雲端連線" : "單機展示模式 (Demo)";
    modeBadgeEl.className = `mode-badge ${adapter.mode === "firebase" ? "mode-firebase" : "mode-demo"}`;
  }

  function renderHome() {
    updateHeaderMode();
    appRootEl.innerHTML = `
      <section class="landing-grid">
        <article class="panel hero-panel">
          <h1>數學手寫作答與 AI 自動批改工作台</h1>
          <p class="hero-lead">
            教師派發單題或整份數學考卷產生專屬網址；學生用手機或平板直接手寫或拍照繳交，系統自動壓縮存檔並記錄班級座號，教師後台可使用自備 Gemini、OpenAI 或 Claude API Key 完成批改與 CSV 成績匯出。
          </p>
          <div class="hero-actions">
            <button type="button" class="btn btn-primary btn-lg" id="enter-teacher-btn">進入教師派題與批改後台</button>
            <button type="button" class="btn btn-secondary btn-lg" id="enter-student-btn">進入學生作答入口</button>
          </div>
        </article>

        <aside class="panel quick-guide-panel">
          <h2>快速試用流程</h2>
          <ol class="guide-steps">
            <li><strong>教師派題</strong>：建立單題練習或上傳整份題卷（圖片／PDF），產生含場次代碼的數位網址與 QR Code。</li>
            <li><strong>學生作答</strong>：免註冊輸入班級與座號，使用觸控手寫畫布（自動暫存草稿）或紙本拍照上傳（限寬 1600px JPEG 壓縮）。</li>
            <li><strong>多模型 AI 批改</strong>：教師貼上自備 API Key 經 Cloud Functions 代理批改，低信心度題目自動標記「待教師複核」，最後一鍵匯出 CSV。</li>
          </ol>
          <div class="demo-tip">
            內建展示範例：測驗代碼 <code>DEMO-801</code>，場次代碼 <code>MATH88</code>。
            <button type="button" class="btn btn-ghost btn-sm" id="quick-demo-student-btn">直接試寫範例考卷</button>
          </div>
        </aside>
      </section>
    `;

    document.getElementById("enter-teacher-btn").addEventListener("click", openTeacher);
    document.getElementById("enter-student-btn").addEventListener("click", () => openStudent("", ""));
    document.getElementById("quick-demo-student-btn").addEventListener("click", () => openStudent("DEMO-801", "MATH88"));
  }

  function openStudent(examId = "", code = "") {
    updateHeaderMode();
    initStudentView({
      adapter,
      rootEl: appRootEl,
      initialExamId: examId,
      initialCode: code,
      onSwitchHome: renderHome,
    });
  }

  function openTeacher() {
    updateHeaderMode();
    initTeacherView({
      adapter,
      rootEl: appRootEl,
      onSwitchToStudent: (examId, code) => openStudent(examId, code),
      onConfigSaved: () => {
        adapter = createStorageAdapter();
        openTeacher();
      },
    });
  }

  document.getElementById("brand-home-link").addEventListener("click", (e) => {
    e.preventDefault();
    window.history.replaceState({}, "", window.location.pathname);
    renderHome();
  });

  if (modeParam === "student" || examParam) {
    openStudent(examParam, codeParam);
  } else if (modeParam === "teacher") {
    openTeacher();
  } else {
    renderHome();
  }
}

document.addEventListener("DOMContentLoaded", bootstrap);
