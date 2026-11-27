import { APP_CONFIG, isFirebaseConfigured, resolveFirebaseConfig } from "./config.js";

const DEMO_EXAMS_KEY = "math_grader_demo_exams_v1";
const DEMO_SUBMISSIONS_KEY = "math_grader_demo_submissions_v1";
const DEMO_AUTH_KEY = "math_grader_demo_teacher_v1";

function makeSampleHandwritingSvg(lines) {
  const tspans = lines
    .map(
      (line, idx) =>
        `<text x="64" y="${96 + idx * 72}" font-family="'Segoe Script', 'Comic Sans MS', cursive, sans-serif" font-size="38" fill="#1b2a4a">${escapeXml(line)}</text>`
    )
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="420" viewBox="0 0 800 420">
    <rect width="800" height="420" fill="#ffffff"/>
    <line x1="40" y1="56" x2="760" y2="56" stroke="#e5e7eb" stroke-width="1"/>
    <line x1="40" y1="128" x2="760" y2="128" stroke="#e5e7eb" stroke-width="1"/>
    <line x1="40" y1="200" x2="760" y2="200" stroke="#e5e7eb" stroke-width="1"/>
    <line x1="40" y1="272" x2="760" y2="272" stroke="#e5e7eb" stroke-width="1"/>
    <line x1="40" y1="344" x2="760" y2="344" stroke="#e5e7eb" stroke-width="1"/>
    ${tspans}
  </svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function seedDemoDataIfEmpty() {
  if (!localStorage.getItem(DEMO_EXAMS_KEY)) {
    const sampleExam = {
      id: "DEMO-801",
      title: "八年級一元一次方程式小考（展示範例）",
      mode: "single",
      roomCode: "MATH88",
      maxScore: 100,
      active: true,
      teacherUid: "demo-teacher",
      teacherEmail: "teacher.demo@example.edu.tw",
      createdAtIso: new Date(Date.now() - 3600 * 1000).toISOString(),
      questions: [
        { id: "q1", prompt: "解一元一次方程式：3x - 7 = 2x + 5，請寫出完整移項步驟。", maxScore: 50 },
        { id: "q2", prompt: "小明買了 4 枝鉛筆和 1 個 25 元的橡皮擦，共付 85 元，請問 1 枝鉛筆多少元？", maxScore: 50 },
      ],
      referenceAnswer: "第1題：3x - 2x = 5 + 7，x = 12。\n第2題：設鉛筆每枝 x 元，4x + 25 = 85，4x = 60，x = 15 元。",
      rubric: "每題 50 分：列式或移項觀念正確給 25 分，計算與答案正確再給 25 分。",
      examAssetUrl: "",
      examAssetType: "",
    };
    localStorage.setItem(DEMO_EXAMS_KEY, JSON.stringify([sampleExam]));
  }

  if (!localStorage.getItem(DEMO_SUBMISSIONS_KEY)) {
    const sampleSubs = [
      {
        id: "DEMO-801_801_05",
        examId: "DEMO-801",
        roomCode: "MATH88",
        className: "801",
        seatNumber: "05",
        status: "submitted",
        submittedAtIso: new Date(Date.now() - 1800 * 1000).toISOString(),
        answers: [
          {
            questionId: "q1",
            questionTitle: "第 1 題",
            inputType: "canvas",
            previewUrl: makeSampleHandwritingSvg([
              "3x - 7 = 2x + 5",
              "3x - 2x = 5 + 7",
              "x = 12  (Ans)",
            ]),
            sizeBytes: 18420,
          },
          {
            questionId: "q2",
            questionTitle: "第 2 題",
            inputType: "canvas",
            previewUrl: makeSampleHandwritingSvg([
              "設鉛筆 x 元",
              "4x + 25 = 85",
              "4x = 60  =>  x = 15 元",
            ]),
            sizeBytes: 17910,
          },
        ],
        grading: null,
      },
      {
        id: "DEMO-801_801_12",
        examId: "DEMO-801",
        roomCode: "MATH88",
        className: "801",
        seatNumber: "12",
        status: "submitted",
        submittedAtIso: new Date(Date.now() - 900 * 1000).toISOString(),
        answers: [
          {
            questionId: "q1",
            questionTitle: "第 1 題",
            inputType: "photo",
            previewUrl: makeSampleHandwritingSvg([
              "3x - 7 = 2x + 5",
              "3x + 2x = 5 - 7  (字跡略模糊)",
              "5x = -2  x = ?",
            ]),
            sizeBytes: 42300,
          },
          {
            questionId: "q2",
            questionTitle: "第 2 題",
            inputType: "photo",
            previewUrl: makeSampleHandwritingSvg([
              "85 - 25 = 60",
              "60 / 4 = 15",
            ]),
            sizeBytes: 39100,
          },
        ],
        grading: null,
      },
    ];
    localStorage.setItem(DEMO_SUBMISSIONS_KEY, JSON.stringify(sampleSubs));
  }
}

class DemoAdapter {
  constructor() {
    this.mode = "demo";
    seedDemoDataIfEmpty();
  }

  onAuthChange(cb) {
    const saved = localStorage.getItem(DEMO_AUTH_KEY);
    cb(saved ? JSON.parse(saved) : null);
    this._authCb = cb;
    return () => {};
  }

  async signInTeacher() {
    const user = {
      uid: "demo-teacher",
      displayName: "展示教師",
      email: "teacher.demo@example.edu.tw",
    };
    localStorage.setItem(DEMO_AUTH_KEY, JSON.stringify(user));
    if (this._authCb) this._authCb(user);
    return user;
  }

  async signOutTeacher() {
    localStorage.removeItem(DEMO_AUTH_KEY);
    if (this._authCb) this._authCb(null);
  }

  async listTeacherExams(uid) {
    const exams = JSON.parse(localStorage.getItem(DEMO_EXAMS_KEY) || "[]");
    return exams
      .filter((e) => e.teacherUid === uid || e.teacherUid === "demo-teacher")
      .sort((a, b) => (b.createdAtIso || "").localeCompare(a.createdAtIso || ""));
  }

  async createExam(examInput, assetFile, user) {
    const exams = JSON.parse(localStorage.getItem(DEMO_EXAMS_KEY) || "[]");
    const id = examInput.id || `EX-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    let examAssetUrl = "";
    let examAssetType = "";
    if (assetFile) {
      examAssetUrl = await fileToDataUrl(assetFile);
      examAssetType = assetFile.type || "";
    }
    const newExam = {
      id,
      title: examInput.title,
      mode: examInput.mode,
      roomCode: examInput.roomCode,
      maxScore: Number(examInput.maxScore) || 100,
      active: true,
      teacherUid: user.uid,
      teacherEmail: user.email || "",
      createdAtIso: new Date().toISOString(),
      questions: examInput.questions,
      referenceAnswer: examInput.referenceAnswer || "",
      rubric: examInput.rubric || "",
      examAssetUrl,
      examAssetType,
    };
    exams.unshift(newExam);
    localStorage.setItem(DEMO_EXAMS_KEY, JSON.stringify(exams));
    return newExam;
  }

  async getExamForStudent(examId) {
    const exams = JSON.parse(localStorage.getItem(DEMO_EXAMS_KEY) || "[]");
    const exam = exams.find((e) => e.id === examId && e.active);
    if (!exam) throw new Error("找不到此測驗，請確認網址或測驗代碼是否正確。");
    return {
      id: exam.id,
      title: exam.title,
      mode: exam.mode,
      roomCode: exam.roomCode,
      maxScore: exam.maxScore,
      questions: exam.questions,
      examAssetUrl: exam.examAssetUrl,
      examAssetType: exam.examAssetType,
    };
  }

  async submitStudentAnswers({ examId, roomCode, className, seatNumber, answers }) {
    const exam = await this.getExamForStudent(examId);
    if (roomCode.trim().toUpperCase() !== exam.roomCode.trim().toUpperCase()) {
      throw new Error("場次代碼錯誤，請向老師確認後再試。");
    }

    const subs = JSON.parse(localStorage.getItem(DEMO_SUBMISSIONS_KEY) || "[]");
    const subId = `${examId}_${sanitizeKey(className)}_${sanitizeKey(seatNumber)}`;
    if (subs.some((s) => s.id === subId)) {
      throw new Error(`班級 ${className} 座號 ${seatNumber} 已有作答紀錄，為防止誤覆寫他人考卷，請聯繫老師處理。`);
    }

    const record = {
      id: subId,
      examId,
      roomCode: exam.roomCode,
      className: className.trim(),
      seatNumber: seatNumber.trim(),
      status: "submitted",
      submittedAtIso: new Date().toISOString(),
      answers: answers.map((a) => ({
        questionId: a.questionId,
        questionTitle: a.questionTitle,
        inputType: a.inputType,
        previewUrl: a.dataUrl,
        sizeBytes: a.sizeBytes,
      })),
      grading: null,
    };
    subs.unshift(record);
    localStorage.setItem(DEMO_SUBMISSIONS_KEY, JSON.stringify(subs));
    return record;
  }

  async listSubmissions(examId) {
    const subs = JSON.parse(localStorage.getItem(DEMO_SUBMISSIONS_KEY) || "[]");
    return subs
      .filter((s) => s.examId === examId)
      .sort((a, b) => {
        const cls = a.className.localeCompare(b.className, "zh-Hant");
        return cls !== 0 ? cls : a.seatNumber.localeCompare(b.seatNumber, undefined, { numeric: true });
      });
  }

  async gradeSubmission({ examId, submissionId, provider, model }) {
    const exams = JSON.parse(localStorage.getItem(DEMO_EXAMS_KEY) || "[]");
    const subs = JSON.parse(localStorage.getItem(DEMO_SUBMISSIONS_KEY) || "[]");
    const exam = exams.find((e) => e.id === examId);
    const idx = subs.findIndex((s) => s.id === submissionId);
    if (!exam || idx === -1) throw new Error("找不到測驗或學生作答紀錄");

    const sub = subs[idx];
    const maxScore = Number(exam.maxScore) || 100;
    const isAmbiguousDemo = sub.seatNumber === "12" || (sub.answers || []).some((a) => a.inputType === "photo");

    const grading = isAmbiguousDemo
      ? {
          recognizedWork: "第1題：3x + 2x = 5 - 7，5x = -2，x = ?（字跡模糊）；第2題：85 - 25 = 60，60 / 4 = 15",
          isCorrect: false,
          score: Math.round(maxScore * 0.65),
          maxScore,
          confidence: 0.68,
          needsReview: true,
          reviewReason: "AI 辨識信心度 (68%) 低於 75% 門檻：第 1 題移項符號模糊，建議教師人工複核。",
          stepFeedback: [
            "第 1 題：移項時正負號變號錯誤（2x 移到左側應為 -2x，-7 移到右側應為 +7）。",
            "第 2 題：算式 85 - 25 = 60、60 ÷ 4 = 15 完全正確。",
          ],
          errorAnalysis: "【展示模式模擬結果】一元一次方程式移項變號觀念需再加強；因部分筆跡模糊已自動標記待複核。",
          provider,
          model,
          gradedAt: new Date().toISOString(),
        }
      : {
          recognizedWork: "第1題：3x - 2x = 5 + 7 => x = 12；第2題：4x + 25 = 85 => 4x = 60 => x = 15",
          isCorrect: true,
          score: maxScore,
          maxScore,
          confidence: 0.94,
          needsReview: false,
          reviewReason: "",
          stepFeedback: [
            "第 1 題：移項正確（3x - 2x = 5 + 7），求得 x = 12。",
            "第 2 題：假設未知數與列式 4x + 25 = 85 清楚，解得 15 元。",
          ],
          errorAnalysis: "【展示模式模擬結果】步驟完整清楚、計算正確，表現優異！",
          provider,
          model,
          gradedAt: new Date().toISOString(),
        };

    sub.grading = grading;
    sub.status = grading.needsReview ? "needs_review" : "graded";
    subs[idx] = sub;
    localStorage.setItem(DEMO_SUBMISSIONS_KEY, JSON.stringify(subs));
    return grading;
  }

  async saveManualReview({ examId, submissionId, score, teacherNote, needsReview }) {
    const subs = JSON.parse(localStorage.getItem(DEMO_SUBMISSIONS_KEY) || "[]");
    const idx = subs.findIndex((s) => s.id === submissionId && s.examId === examId);
    if (idx === -1) throw new Error("找不到作答紀錄");
    const sub = subs[idx];
    sub.grading = {
      ...(sub.grading || { maxScore: 100, stepFeedback: [], recognizedWork: "" }),
      score: Number(score),
      teacherNote: teacherNote || "",
      needsReview: Boolean(needsReview),
      reviewedAt: new Date().toISOString(),
    };
    sub.status = needsReview ? "needs_review" : "graded";
    subs[idx] = sub;
    localStorage.setItem(DEMO_SUBMISSIONS_KEY, JSON.stringify(subs));
    return sub;
  }
}

class FirebaseAdapter {
  constructor(firebaseConfig) {
    this.mode = "firebase";
    this.firebaseConfig = firebaseConfig;
    this._readyPromise = null;
  }

  async _init() {
    if (this._readyPromise) return this._readyPromise;
    this._readyPromise = (async () => {
      const [
        { initializeApp, getApps },
        authMod,
        fsMod,
        stMod,
        fnMod,
      ] = await Promise.all([
        import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"),
        import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js"),
        import("https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js"),
        import("https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js"),
      ]);

      const app = getApps().length ? getApps()[0] : initializeApp(this.firebaseConfig);
      this.authMod = authMod;
      this.fsMod = fsMod;
      this.stMod = stMod;
      this.fnMod = fnMod;

      this.auth = authMod.getAuth(app);
      this.db = fsMod.getFirestore(app);
      this.storage = stMod.getStorage(app);
      this.functions = fnMod.getFunctions(app, "asia-east1");
    })();
    return this._readyPromise;
  }

  onAuthChange(cb) {
    let unsub = () => {};
    this._init().then(() => {
      unsub = this.authMod.onAuthStateChanged(this.auth, (user) => cb(user));
    });
    return () => unsub();
  }

  async signInTeacher() {
    await this._init();
    const provider = new this.authMod.GoogleAuthProvider();
    const cred = await this.authMod.signInWithPopup(this.auth, provider);
    return cred.user;
  }

  async signOutTeacher() {
    await this._init();
    await this.authMod.signOut(this.auth);
  }

  async listTeacherExams(uid) {
    await this._init();
    const { collection, query, where, orderBy, getDocs, doc, getDoc } = this.fsMod;
    const q = query(
      collection(this.db, "exams"),
      where("teacherUid", "==", uid),
      orderBy("createdAt", "desc")
    );
    const snap = await getDocs(q);
    const list = [];
    for (const d of snap.docs) {
      const data = d.data();
      let privateData = {};
      try {
        const privSnap = await getDoc(doc(this.db, "exams", d.id, "private", "answerKey"));
        if (privSnap.exists()) privateData = privSnap.data();
      } catch (_) {}
      list.push({ id: d.id, ...data, ...privateData });
    }
    return list;
  }

  async createExam(examInput, assetFile, user) {
    await this._init();
    const { doc, setDoc, serverTimestamp } = this.fsMod;
    const { ref, uploadBytes, getDownloadURL } = this.stMod;

    const examId = examInput.id || `EX-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const examRef = doc(this.db, "exams", examId);

    await setDoc(examRef, {
      title: examInput.title,
      mode: examInput.mode,
      roomCode: examInput.roomCode,
      maxScore: Number(examInput.maxScore) || 100,
      active: true,
      teacherUid: user.uid,
      teacherEmail: user.email || "",
      questions: examInput.questions,
      examAssetUrl: "",
      examAssetType: "",
      createdAt: serverTimestamp(),
      createdAtIso: new Date().toISOString(),
    });

    if (assetFile) {
      const storageRef = ref(this.storage, `exams/${examId}/${assetFile.name}`);
      await uploadBytes(storageRef, assetFile, { contentType: assetFile.type });
      const examAssetUrl = await getDownloadURL(storageRef);
      await setDoc(examRef, { examAssetUrl, examAssetType: assetFile.type || "" }, { merge: true });
    }

    await setDoc(doc(this.db, "exams", examId, "private", "answerKey"), {
      referenceAnswer: examInput.referenceAnswer || "",
      rubric: examInput.rubric || "",
      updatedAt: serverTimestamp(),
    });

    return {
      id: examId,
      ...examInput,
      teacherUid: user.uid,
      createdAtIso: new Date().toISOString(),
    };
  }

  async getExamForStudent(examId) {
    await this._init();
    const { doc, getDoc } = this.fsMod;
    const snap = await getDoc(doc(this.db, "exams", examId));
    if (!snap.exists() || !snap.data().active) {
      throw new Error("找不到此測驗，或測驗尚未開放作答。");
    }
    return { id: snap.id, ...snap.data() };
  }

  async submitStudentAnswers({ examId, roomCode, className, seatNumber, answers }) {
    await this._init();
    const { doc, setDoc, serverTimestamp } = this.fsMod;
    const { ref, uploadBytes } = this.stMod;

    const studentKey = `${sanitizeKey(className)}_${sanitizeKey(seatNumber)}`;
    const uploadedAnswers = [];

    for (let i = 0; i < answers.length; i++) {
      const a = answers[i];
      const storagePath = `submissions/${examId}/${studentKey}/q${i + 1}_${Date.now()}.jpg`;
      const storageRef = ref(this.storage, storagePath);
      await uploadBytes(storageRef, a.blob, { contentType: "image/jpeg" });
      uploadedAnswers.push({
        questionId: a.questionId,
        questionTitle: a.questionTitle,
        inputType: a.inputType,
        storagePath,
        sizeBytes: a.sizeBytes,
      });
    }

    const subRef = doc(this.db, "exams", examId, "submissions", studentKey);
    try {
      await setDoc(subRef, {
        examId,
        roomCode: roomCode.trim(),
        className: className.trim(),
        seatNumber: seatNumber.trim(),
        status: "submitted",
        answers: uploadedAnswers,
        submittedAt: serverTimestamp(),
        submittedAtIso: new Date().toISOString(),
      });
    } catch (err) {
      if (String(err.code || "").includes("permission-denied")) {
        throw new Error("送出失敗：請確認「場次代碼」是否正確，或該班級座號是否已繳交過考卷。");
      }
      throw err;
    }

    return { id: studentKey, examId, className, seatNumber, status: "submitted" };
  }

  async listSubmissions(examId) {
    await this._init();
    const { collection, getDocs } = this.fsMod;
    const { ref, getDownloadURL } = this.stMod;
    const snap = await getDocs(collection(this.db, "exams", examId, "submissions"));
    const items = await Promise.all(
      snap.docs.map(async (d) => {
        const data = d.data();
        const answersWithUrls = await Promise.all(
          (data.answers || []).map(async (a) => {
            if (a.previewUrl) return a;
            if (!a.storagePath) return a;
            try {
              const previewUrl = await getDownloadURL(ref(this.storage, a.storagePath));
              return { ...a, previewUrl };
            } catch (_) {
              return a;
            }
          })
        );
        return { id: d.id, ...data, answers: answersWithUrls };
      })
    );

    return items.sort((a, b) => {
      const cls = (a.className || "").localeCompare(b.className || "", "zh-Hant");
      return cls !== 0 ? cls : (a.seatNumber || "").localeCompare(b.seatNumber || "", undefined, { numeric: true });
    });
  }

  async gradeSubmission({ examId, submissionId, provider, model, apiKey, customPrompt }) {
    await this._init();
    const callable = this.fnMod.httpsCallable(this.functions, "gradeSubmission");
    const result = await callable({ examId, submissionId, provider, model, apiKey, customPrompt });
    return result.data;
  }

  async saveManualReview({ examId, submissionId, score, teacherNote, needsReview }) {
    await this._init();
    const { doc, updateDoc, serverTimestamp } = this.fsMod;
    const subRef = doc(this.db, "exams", examId, "submissions", submissionId);
    await updateDoc(subRef, {
      "grading.score": Number(score),
      "grading.teacherNote": teacherNote || "",
      "grading.needsReview": Boolean(needsReview),
      "grading.reviewedAt": new Date().toISOString(),
      status: needsReview ? "needs_review" : "graded",
      updatedAt: serverTimestamp(),
    });
  }
}

export function createStorageAdapter() {
  const cfg = resolveFirebaseConfig();
  if (isFirebaseConfigured(cfg)) {
    return new FirebaseAdapter(cfg);
  }
  return new DemoAdapter();
}

function sanitizeKey(str) {
  return String(str || "").trim().replace(/[^a-zA-Z0-9_-]/g, "_");
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("檔案讀取失敗"));
    reader.readAsDataURL(file);
  });
}
