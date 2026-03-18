const body = document.body;
const notice = document.getElementById("app-notice");
const titleNode = document.getElementById("quiz-title");
const descriptionNode = document.getElementById("quiz-description");
const grid = document.getElementById("question-grid");
const chapterFilter = document.getElementById("chapter-filter");
const statusFilter = document.getElementById("status-filter");
const questionSearch = document.getElementById("question-search");
const visibleCount = document.getElementById("visible-count");
const questionBadge = document.getElementById("question-badge");
const questionTitle = document.getElementById("question-title");
const sectionLabel = document.getElementById("section-label");
const optionList = document.getElementById("option-list");
const statusBadge = document.getElementById("status-badge");
const feedback = document.getElementById("feedback");
const totalValue = document.getElementById("total-value");
const scoreValue = document.getElementById("score-value");
const answeredValue = document.getElementById("answered-value");
const progressBar = document.getElementById("progress-bar");
const summary = document.getElementById("summary");
const summaryText = document.getElementById("summary-text");
const checkButton = document.getElementById("check-button");
const nextButton = document.getElementById("next-button");
const prevButton = document.getElementById("prev-button");
const restartButton = document.getElementById("restart-button");
const jumpFirstButton = document.getElementById("jump-first");

let quiz = null;
let storageKey = null;
let answers = new Map();
let questionsById = new Map();
let currentQuestionId = null;

function setControlsDisabled(disabled) {
  chapterFilter.disabled = disabled;
  statusFilter.disabled = disabled;
  questionSearch.disabled = disabled;
  checkButton.disabled = disabled;
  nextButton.disabled = disabled;
  prevButton.disabled = disabled;
  restartButton.disabled = disabled;
  jumpFirstButton.disabled = disabled;
}

function loadState() {
  try {
    return JSON.parse(localStorage.getItem(storageKey) || "{}");
  } catch (_error) {
    return {};
  }
}

function persistState() {
  if (!storageKey) {
    return;
  }
  const payload = {
    currentQuestionId,
    answers: Object.fromEntries(answers),
  };
  localStorage.setItem(storageKey, JSON.stringify(payload));
}

function getScore() {
  return quiz.questions.filter((question) => answers.get(question.id)?.correct).length;
}

function getVisibleQuestions() {
  const chapterValue = chapterFilter.value || "all";
  const statusValue = statusFilter.value || "all";
  const query = questionSearch.value.trim().toLowerCase();

  return quiz.questions.filter((question) => {
    if (chapterValue !== "all" && question.section_title !== chapterValue) {
      return false;
    }

    const record = answers.get(question.id);
    if (statusValue === "unanswered" && record) {
      return false;
    }
    if (statusValue === "correct" && !record?.correct) {
      return false;
    }
    if (statusValue === "incorrect" && (!record || record.correct)) {
      return false;
    }

    if (!query) {
      return true;
    }

    if (/^\d+$/.test(query)) {
      return String(question.question_number) === query;
    }

    const haystack = [
      question.question,
      question.section_title,
      ...question.options.map((option) => option.text),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });
}

function getCurrentQuestion(visibleQuestions) {
  const visible = visibleQuestions.length ? visibleQuestions : quiz.questions;
  if (!visible.length) {
    return null;
  }
  const current = visible.find((question) => question.id === currentQuestionId);
  if (current) {
    return current;
  }
  currentQuestionId = visible[0].id;
  persistState();
  return visible[0];
}

function updateSummary() {
  const answeredCount = answers.size;
  const score = getScore();
  const percent = quiz.questions.length === 0
    ? 0
    : Math.round((score / quiz.questions.length) * 100);

  totalValue.textContent = String(quiz.questions.length);
  scoreValue.textContent = String(score);
  answeredValue.textContent = String(answeredCount);
  progressBar.style.width = `${(answeredCount / quiz.questions.length) * 100 || 0}%`;
  summary.classList.toggle("hidden", answeredCount !== quiz.questions.length);
  summaryText.textContent =
    answeredCount === quiz.questions.length
      ? `You answered ${score} of ${quiz.questions.length} correctly (${percent}%).`
      : "";
}

function renderFilters() {
  const chapters = Array.from(new Set(quiz.questions.map((question) => question.section_title)));
  chapterFilter.innerHTML = "";

  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = "All chapters";
  chapterFilter.appendChild(allOption);

  chapters.forEach((chapter) => {
    const option = document.createElement("option");
    option.value = chapter;
    option.textContent = chapter;
    chapterFilter.appendChild(option);
  });

  chapterFilter.value = "all";
}

function renderGrid(visibleQuestions) {
  grid.innerHTML = "";
  visibleCount.textContent = `${visibleQuestions.length} visible`;

  visibleQuestions.forEach((question) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "question-chip";
    if (question.id === currentQuestionId) {
      button.classList.add("active");
    }
    const record = answers.get(question.id);
    if (record?.correct) {
      button.classList.add("correct");
    } else if (record && !record.correct) {
      button.classList.add("incorrect");
    }
    button.textContent = String(question.question_number);
    button.title = question.question;
    button.addEventListener("click", () => {
      currentQuestionId = question.id;
      persistState();
      renderQuestion();
    });
    grid.appendChild(button);
  });
}

function renderQuestion() {
  const visibleQuestions = getVisibleQuestions();
  const question = getCurrentQuestion(visibleQuestions);
  renderGrid(visibleQuestions);
  updateSummary();

  if (!question) {
    questionBadge.textContent = "No questions match this filter";
    sectionLabel.textContent = "";
    questionTitle.textContent = "Adjust the chapter, status, or search filters.";
    optionList.innerHTML = "";
    statusBadge.textContent = "Filtered out";
    feedback.className = "feedback";
    feedback.textContent = "";
    return;
  }

  const record = answers.get(question.id);
  const visibleIndex = visibleQuestions.findIndex((item) => item.id === question.id);
  questionBadge.textContent = `Question ${question.question_number} • visible ${visibleIndex + 1} of ${visibleQuestions.length}`;
  sectionLabel.textContent = question.section_title;
  questionTitle.textContent = question.question;
  statusBadge.textContent = record
    ? (record.correct ? "Answered correctly" : "Answered incorrectly")
    : "Choose an answer";

  optionList.innerHTML = "";
  question.options.forEach((option) => {
    const label = document.createElement("label");
    label.className = "option";

    const input = document.createElement("input");
    input.type = "radio";
    input.name = "choice";
    input.value = option.id;
    input.checked = record?.selectedOptionId === option.id;
    input.disabled = Boolean(record);

    const copy = document.createElement("div");
    copy.innerHTML = `<strong>${option.id}.</strong> ${option.text}`;

    label.appendChild(input);
    label.appendChild(copy);

    if (record) {
      if (option.id === question.correct_option_id) {
        label.classList.add("correct");
      } else if (record.selectedOptionId === option.id) {
        label.classList.add("incorrect");
      }
    }

    optionList.appendChild(label);
  });

  if (record) {
    feedback.className = `feedback ${record.correct ? "good" : "bad"}`;
    feedback.innerHTML = `
      <strong>${record.correct ? "Correct." : "Not quite."}</strong>
      <div>${question.explanation || "No explanation available."}</div>
    `;
  } else {
    feedback.className = "feedback";
    feedback.textContent = "";
  }
}

function moveQuestion(direction) {
  const visibleQuestions = getVisibleQuestions();
  if (!visibleQuestions.length) {
    return;
  }
  const currentIndex = visibleQuestions.findIndex((question) => question.id === currentQuestionId);
  const safeIndex = currentIndex === -1 ? 0 : currentIndex;
  const nextIndex = (safeIndex + direction + visibleQuestions.length) % visibleQuestions.length;
  currentQuestionId = visibleQuestions[nextIndex].id;
  persistState();
  renderQuestion();
}

function wireEvents() {
  checkButton.addEventListener("click", () => {
    const question = questionsById.get(currentQuestionId);
    if (!question || answers.has(question.id)) {
      return;
    }

    const selected = document.querySelector('input[name="choice"]:checked');
    if (!selected) {
      statusBadge.textContent = "Pick one option first";
      return;
    }

    answers.set(question.id, {
      selectedOptionId: selected.value,
      correct: selected.value === question.correct_option_id,
    });
    persistState();
    renderQuestion();
  });

  nextButton.addEventListener("click", () => moveQuestion(1));
  prevButton.addEventListener("click", () => moveQuestion(-1));
  jumpFirstButton.addEventListener("click", () => {
    const visibleQuestions = getVisibleQuestions();
    if (!visibleQuestions.length) {
      return;
    }
    currentQuestionId = visibleQuestions[0].id;
    persistState();
    renderQuestion();
  });

  restartButton.addEventListener("click", () => {
    answers.clear();
    currentQuestionId = quiz.questions[0]?.id ?? null;
    persistState();
    renderQuestion();
  });

  chapterFilter.addEventListener("change", renderQuestion);
  statusFilter.addEventListener("change", renderQuestion);
  questionSearch.addEventListener("input", renderQuestion);

  window.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") {
      moveQuestion(1);
    }
    if (event.key === "ArrowLeft") {
      moveQuestion(-1);
    }
  });
}

function showError(message) {
  notice.classList.remove("hidden");
  notice.classList.add("error");
  notice.textContent = message;
  statusBadge.textContent = "Load failed";
  questionBadge.textContent = "Unable to load quiz";
  questionTitle.textContent = "Serve the project locally and try again.";
  sectionLabel.textContent = "";
}

async function loadQuiz() {
  const quizSrc = body.dataset.quizSrc;
  if (!quizSrc) {
    showError("Missing data-quiz-src on the page.");
    return;
  }

  try {
    const response = await fetch(quizSrc);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    quiz = await response.json();
  } catch (error) {
    showError(
      `Failed to load quiz JSON from ${quizSrc}. Use "uv run main.py serve" and open /frontend/index.html.`
    );
    console.error(error);
    return;
  }

  document.title = quiz.title;
  titleNode.textContent = quiz.title;
  descriptionNode.textContent = quiz.description;
  notice.classList.add("hidden");
  statusBadge.textContent = "Choose an answer";

  storageKey = `quiz-progress:${quiz.title}`;
  questionsById = new Map(quiz.questions.map((question) => [question.id, question]));
  const state = loadState();
  answers = new Map(Object.entries(state.answers || {}));
  currentQuestionId = state.currentQuestionId || (quiz.questions[0]?.id ?? null);

  renderFilters();
  setControlsDisabled(false);
  renderQuestion();
}

wireEvents();
loadQuiz();
