/* ===== STATE ===== */
let quiz = null;
let sections = [];
let activeQuestions = [];
let answers = new Map();
let questionsById = new Map();
let currentIndex = 0;
let streak = 0;
let bestStreak = 0;
let activeMode = null;
let activeSectionTitle = null;

const STORAGE_KEY = "cit-quiz-progress";

/* ===== DOM ===== */
const $ = (id) => document.getElementById(id);

const sectionScreen = $("section-screen");
const quizScreen = $("quiz-screen");
const sectionGrid = $("section-grid");
const landingSubtitle = $("landing-subtitle");
const landingStats = $("landing-stats");

const navSectionTitle = $("nav-section-title");
const navProgress = $("nav-progress");
const streakBadge = $("streak-badge");
const progressFill = $("progress-fill");
const questionCard = $("question-card");
const qNumber = $("q-number");
const questionTitle = $("question-title");
const optionList = $("option-list");
const feedbackEl = $("feedback");
const prevButton = $("prev-button");
const nextButton = $("next-button");
const cardCounter = $("card-counter");
const questionDots = $("question-dots");

/* ===== PERSISTENCE ===== */
function loadState() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); }
  catch { return {}; }
}

function persistState() {
  const payload = { answers: Object.fromEntries(answers), streak, bestStreak };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function restoreState() {
  const state = loadState();
  answers = new Map(Object.entries(state.answers || {}));
  streak = state.streak || 0;
  bestStreak = state.bestStreak || 0;
}

/* ===== SECTIONS ===== */
function buildSections() {
  const map = new Map();
  quiz.questions.forEach((q) => {
    if (!map.has(q.section_title)) map.set(q.section_title, []);
    map.get(q.section_title).push(q);
  });
  sections = Array.from(map.entries()).map(([title, questions]) => ({ title, questions }));
}

function getSectionStats(section) {
  let correct = 0, answered = 0;
  section.questions.forEach((q) => {
    const a = answers.get(q.id);
    if (a) { answered++; if (a.correct) correct++; }
  });
  return { total: section.questions.length, correct, answered };
}

function getOverallStats() {
  let correct = 0, answered = 0;
  quiz.questions.forEach((q) => {
    const a = answers.get(q.id);
    if (a) { answered++; if (a.correct) correct++; }
  });
  return { total: quiz.questions.length, correct, answered };
}

function getMistakes() {
  return quiz.questions.filter((q) => {
    const a = answers.get(q.id);
    return a && !a.correct;
  });
}

/* ===== RENDER: LANDING ===== */
function renderLanding() {
  sectionScreen.classList.remove("hidden");
  quizScreen.classList.add("hidden");

  const overall = getOverallStats();
  const mistakes = getMistakes();

  landingSubtitle.textContent = `${quiz.questions.length} questions across ${sections.length} chapters`;

  landingStats.innerHTML = `
    <div><strong>${overall.correct}</strong> correct</div>
    <div><strong>${overall.answered}</strong> answered</div>
    <div><strong>${mistakes.length}</strong> mistakes</div>
  `;

  $("mistakes-btn").textContent = `Mistakes Only (${mistakes.length})`;
  $("mistakes-btn").disabled = mistakes.length === 0;

  sectionGrid.innerHTML = "";
  sections.forEach((section) => {
    const stats = getSectionStats(section);
    const pct = stats.total ? Math.round((stats.correct / stats.total) * 100) : 0;
    const circumference = 2 * Math.PI * 20;
    const offset = circumference - (pct / 100) * circumference;
    const allCorrect = stats.correct === stats.total && stats.total > 0;

    const card = document.createElement("div");
    card.className = `section-card${allCorrect ? " completed" : ""}`;
    card.innerHTML = `
      <div class="section-card-body">
        <div class="section-card-title">${section.title}</div>
        <div class="section-card-meta">${stats.correct}/${stats.total} correct &middot; ${stats.total - stats.answered} remaining</div>
      </div>
      <div class="section-card-actions">
        <div class="section-card-ring">
          <svg viewBox="0 0 48 48">
            <circle class="ring-bg" cx="24" cy="24" r="20"/>
            <circle class="ring-fill" cx="24" cy="24" r="20"
              stroke-dasharray="${circumference}"
              stroke-dashoffset="${offset}"/>
          </svg>
          <div class="ring-label">${pct}%</div>
        </div>
        ${stats.answered > 0 ? `<button class="section-reset-btn" aria-label="Reset ${section.title}">↻</button>` : ""}
      </div>
    `;
    card.querySelector(".section-card-body").addEventListener("click", () => startSection(section.title));
    const resetBtn = card.querySelector(".section-reset-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        resetSection(section);
      });
    }
    sectionGrid.appendChild(card);
  });
}

/* ===== RESET HELPERS ===== */
function resetSection(section) {
  if (!confirm(`Reset progress for "${section.title}"?`)) return;
  section.questions.forEach((q) => answers.delete(q.id));
  persistState();
  renderLanding();
}

function resetSession() {
  if (!confirm("Reset progress for this session?")) return;
  activeQuestions.forEach((q) => answers.delete(q.id));
  streak = 0;
  currentIndex = 0;
  persistState();
  renderQuestion();
  renderDots();
}

/* ===== START QUIZ MODES ===== */
function startSection(title) {
  const section = sections.find((s) => s.title === title);
  if (!section) return;
  activeMode = "section";
  activeSectionTitle = title;
  activeQuestions = section.questions;
  currentIndex = findFirstUnanswered(activeQuestions);
  showQuizScreen(title);
}

function startAll() {
  activeMode = "all";
  activeSectionTitle = null;
  activeQuestions = quiz.questions;
  currentIndex = findFirstUnanswered(activeQuestions);
  showQuizScreen("All Questions");
}

function startMistakes() {
  const mistakes = getMistakes();
  if (!mistakes.length) return;
  mistakes.forEach((q) => answers.delete(q.id));
  persistState();
  activeMode = "mistakes";
  activeSectionTitle = null;
  activeQuestions = mistakes;
  currentIndex = 0;
  streak = 0;
  showQuizScreen("Mistakes Only");
}

function findFirstUnanswered(questions) {
  const idx = questions.findIndex((q) => !answers.has(q.id));
  return idx === -1 ? 0 : idx;
}

function showQuizScreen(title) {
  sectionScreen.classList.add("hidden");
  quizScreen.classList.remove("hidden");
  navSectionTitle.textContent = title;
  renderQuestion();
  renderDots();
  window.scrollTo(0, 0);
}

/* ===== RENDER: QUESTION ===== */
function renderQuestion() {
  if (!activeQuestions.length) return;
  const q = activeQuestions[currentIndex];
  const record = answers.get(q.id);

  qNumber.textContent = `Q${q.question_number}`;
  questionTitle.textContent = q.question;

  // Progress bar
  const correctCount = activeQuestions.filter((q) => answers.get(q.id)?.correct).length;
  const pct = activeQuestions.length ? (correctCount / activeQuestions.length) * 100 : 0;
  progressFill.style.width = `${pct}%`;
  navProgress.textContent = `${correctCount}/${activeQuestions.length} correct`;
  cardCounter.textContent = `${currentIndex + 1} / ${activeQuestions.length}`;

  // Streak
  updateStreakDisplay();

  // Options
  optionList.innerHTML = "";
  q.options.forEach((opt) => {
    const label = document.createElement("label");
    label.className = "option";

    const input = document.createElement("input");
    input.type = "radio";
    input.name = "choice";
    input.value = opt.id;

    const marker = document.createElement("div");
    marker.className = "option-marker";
    marker.textContent = opt.id;

    const text = document.createElement("div");
    text.className = "option-text";
    text.textContent = opt.text;

    label.appendChild(input);
    label.appendChild(marker);
    label.appendChild(text);

    if (record) {
      // Already answered — show result state
      label.classList.add("locked");
      input.disabled = true;
      if (opt.id === q.correct_option_id) {
        label.classList.add("correct");
      } else if (record.selectedOptionId === opt.id && !record.correct) {
        label.classList.add("incorrect");
      } else {
        label.classList.add("dimmed");
      }
    } else {
      // Tap to answer immediately
      label.addEventListener("click", (e) => {
        e.preventDefault();
        answerQuestion(opt.id);
      });
    }

    optionList.appendChild(label);
  });

  // Feedback
  if (record) {
    feedbackEl.className = `feedback ${record.correct ? "good" : "bad"}`;
    feedbackEl.innerHTML = `<strong>${record.correct ? "Correct!" : "Incorrect"}</strong> ${q.explanation || ""}`;
  } else {
    feedbackEl.className = "feedback";
    feedbackEl.innerHTML = "";
  }

  // Update dots
  updateDotStates();
}

/* ===== ANSWER (tap to answer — no check button) ===== */
function answerQuestion(optionId) {
  const q = activeQuestions[currentIndex];
  if (answers.has(q.id)) return;

  const correct = optionId === q.correct_option_id;
  answers.set(q.id, { selectedOptionId: optionId, correct });

  if (correct) {
    streak++;
    if (streak > bestStreak) bestStreak = streak;
    questionCard.classList.add("pop");
  } else {
    streak = 0;
    questionCard.classList.add("shake");
  }

  setTimeout(() => questionCard.classList.remove("pop", "shake"), 400);

  persistState();
  renderQuestion();

  // Auto-advance on correct after a short pause
  if (correct && currentIndex < activeQuestions.length - 1) {
    setTimeout(() => {
      if (answers.get(q.id)?.correct) moveNext();
    }, 1000);
  }
}

/* ===== NAVIGATION ===== */
function moveNext() {
  if (currentIndex < activeQuestions.length - 1) {
    currentIndex++;
    animateSwipe("left");
  }
}

function movePrev() {
  if (currentIndex > 0) {
    currentIndex--;
    animateSwipe("right");
  }
}

function goToQuestion(idx) {
  if (idx === currentIndex) return;
  const dir = idx > currentIndex ? "left" : "right";
  currentIndex = idx;
  animateSwipe(dir);
}

function animateSwipe(dir) {
  questionCard.classList.add(`swipe-${dir}`);
  setTimeout(() => {
    questionCard.classList.remove(`swipe-${dir}`);
    renderQuestion();
    questionCard.scrollIntoView({ behavior: "smooth", block: "start" });
  }, 140);
}

/* ===== STREAK ===== */
function updateStreakDisplay() {
  if (streak >= 2) {
    streakBadge.classList.remove("hidden");
    streakBadge.textContent = `${streak} streak`;
  } else {
    streakBadge.classList.add("hidden");
  }
}

/* ===== DOTS ===== */
function renderDots() {
  questionDots.innerHTML = "";
  activeQuestions.forEach((q, i) => {
    const dot = document.createElement("button");
    dot.className = "dot";
    dot.setAttribute("aria-label", `Question ${q.question_number}`);
    dot.addEventListener("click", () => goToQuestion(i));
    questionDots.appendChild(dot);
  });
  updateDotStates();
}

function updateDotStates() {
  const dots = questionDots.querySelectorAll(".dot");
  dots.forEach((dot, i) => {
    dot.classList.remove("active", "correct", "incorrect");
    if (i === currentIndex) dot.classList.add("active");
    const record = answers.get(activeQuestions[i].id);
    if (record?.correct) dot.classList.add("correct");
    else if (record && !record.correct) dot.classList.add("incorrect");
  });
}

/* ===== SWIPE GESTURE ===== */
function setupSwipe() {
  let startX = 0, startY = 0, tracking = false;

  questionCard.addEventListener("touchstart", (e) => {
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    tracking = true;
  }, { passive: true });

  questionCard.addEventListener("touchend", (e) => {
    if (!tracking) return;
    tracking = false;
    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0) moveNext();
      else movePrev();
    }
  }, { passive: true });
}

/* ===== KEYBOARD NAV ===== */
function setupKeyboard() {
  window.addEventListener("keydown", (e) => {
    if (quizScreen.classList.contains("hidden")) return;
    if (e.key === "ArrowRight") moveNext();
    else if (e.key === "ArrowLeft") movePrev();
    else if (e.key >= "1" && e.key <= "4") {
      const q = activeQuestions[currentIndex];
      if (!answers.has(q.id)) {
        const optId = ["A", "B", "C", "D"][parseInt(e.key) - 1];
        answerQuestion(optId);
      }
    }
    else if (e.key === "Escape") {
      renderLanding();
    }
  });
}

/* ===== WIRE EVENTS ===== */
function wireEvents() {
  nextButton.addEventListener("click", moveNext);
  prevButton.addEventListener("click", movePrev);
  $("back-to-sections").addEventListener("click", renderLanding);
  $("all-questions-btn").addEventListener("click", startAll);
  $("mistakes-btn").addEventListener("click", startMistakes);
  $("reset-session").addEventListener("click", resetSession);
  $("reset-all-btn").addEventListener("click", () => {
    if (!confirm("Reset all progress? This cannot be undone.")) return;
    answers.clear();
    streak = 0;
    bestStreak = 0;
    persistState();
    renderLanding();
  });
  setupSwipe();
  setupKeyboard();
}

/* ===== LOAD QUIZ ===== */
async function loadQuiz() {
  const src = document.body.dataset.quizSrc;
  if (!src) return;
  try {
    const res = await fetch(src);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    quiz = await res.json();
  } catch (err) {
    document.body.innerHTML = `<div style="padding:2rem;text-align:center;color:var(--bad)">
      Failed to load quiz. Run <code>uv run main.py serve</code> and open /frontend/</div>`;
    console.error(err);
    return;
  }

  questionsById = new Map(quiz.questions.map((q) => [q.id, q]));
  restoreState();
  buildSections();
  renderLanding();
}

/* ===== INIT ===== */
wireEvents();
loadQuiz();
