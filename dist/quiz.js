/* Quiz engine: state, rendering, navigation, timer and submission */

const QUIZ_STATE_KEY = 'qm_active_quiz';

const quizState = {
  category: null,
  categoryName: '',
  difficulty: null,
  questions: [],
  answers: [],
  current: 0,
  timer: null,
  timeLimit: 0,
  startTime: 0,
  submitted: false,
  confirming: false,
};

function selectCategory(id) {
  const cat = qmCategoryById(id);
  if (!cat) return;
  quizState.category = id;
  quizState.categoryName = cat.name;
  window.location.href = `quiz.html?stage=difficulty&cat=${encodeURIComponent(id)}`;
}

function selectDifficulty(diff) {
  const d = DIFFICULTIES.find((x) => x.id === diff);
  const cat = qmCategoryById(new URLSearchParams(window.location.search).get('cat'));
  if (!d || !cat) return;
  quizState.category = cat.id;
  quizState.difficulty = diff;
  quizState.timeLimit = d.time;
  window.location.href = `quiz.html?stage=quiz&cat=${encodeURIComponent(cat.id)}&diff=${encodeURIComponent(diff)}`;
}

/* ---- boot on quiz page ---- */
function bootQuizPage() {
  const params = new URLSearchParams(window.location.search);
  const stage = params.get('stage');

  if (stage === 'difficulty') return renderDifficultySelect();
  if (stage === 'quiz') return startQuiz(params.get('cat'), params.get('diff'));
  return renderQuizLauncher();
}

function renderQuizLauncher() {
  const root = document.getElementById('quizRoot');
  root.innerHTML = `
    <div class="section"><div class="container" style="max-width:760px">
      <div class="section-head">
        <span class="eyebrow">${icon('rocket')} Quiz Setup</span>
        <h2 style="margin-top:14px">Choose a Category</h2>
        <p>Pick a subject to begin. You will choose a difficulty next.</p>
      </div>
      <div class="cat-grid" id="launcherCats"></div>
    </div></div>`;
  const grid = document.getElementById('launcherCats');
  CATEGORIES.forEach((c) => {
    const card = document.createElement('button');
    card.className = 'cat-card card';
    card.innerHTML = `
      <span class="cat-icon">${ICONS[c.icon]}</span>
      <h3>${c.name}</h3>
      <p>${qmCountByCategory(c.name)} questions available</p>
      <span class="btn btn-primary btn-sm">${ICONS.play} Start</span>`;
    card.addEventListener('click', () => selectCategory(c.id));
    grid.appendChild(card);
  });
}

function renderDifficultySelect() {
  const params = new URLSearchParams(window.location.search);
  const cat = qmCategoryById(params.get('cat'));
  if (!cat) { window.location.href = 'quiz.html'; return; }
  document.title = `${cat.name} Quiz — QuizMaster`;
  const root = document.getElementById('quizRoot');
  root.innerHTML = `
    <div class="section"><div class="container" style="max-width:820px">
      <button class="btn btn-ghost btn-sm" id="backBtn">${ICONS.arrowLeft} All Categories</button>
      <div class="section-head" style="margin-top:22px">
        <span class="eyebrow">${icon(cat.icon)} ${cat.name}</span>
        <h2 style="margin-top:14px">Select Difficulty</h2>
        <p>${cat.desc}</p>
      </div>
      <div class="diff-grid" id="diffGrid"></div>
    </div></div>`;
  document.getElementById('backBtn').addEventListener('click', () => { window.location.href = 'quiz.html'; });

  const grid = document.getElementById('diffGrid');
  DIFFICULTIES.forEach((d) => {
    const card = document.createElement('button');
    card.className = 'card diff-card';
    card.innerHTML = `
      <div class="diff-head">
        <span class="chip ${d.chip}">${d.id}</span>
        <span class="chip chip-neutral">${icon('clock')} ${d.time / 60} min</span>
      </div>
      <h3>${d.id}</h3>
      <p>${d.desc}</p>
      <div class="diff-meta">
        <span>${icon('book')} ${qmCountByCategoryDifficulty(cat.name, d.id)} questions</span>
        <span>${icon('zap')} +${d.points} pts / correct</span>
      </div>
      <span class="btn btn-primary btn-block">${ICONS.play} Start ${d.id} Quiz</span>`;
    card.addEventListener('click', () => selectDifficulty(d.id));
    grid.appendChild(card);
  });
}

function startQuiz(categoryId, diff) {
  const cat = qmCategoryById(categoryId);
  const d = DIFFICULTIES.find((x) => x.id === diff);
  if (!cat || !d) { window.location.href = 'quiz.html'; return; }

  quizState.category = cat.id;
  quizState.categoryName = cat.name;
  quizState.difficulty = d.id;
  quizState.timeLimit = d.time;
  quizState.questions = loadQuestions(cat.name, d.id, QUESTIONS_PER_QUIZ);
  if (!quizState.questions.length) {
    qmToast('There are no questions available for this quiz yet.', 'error');
    window.location.href = 'quiz.html';
    return;
  }
  quizState.answers = new Array(quizState.questions.length).fill(null);
  quizState.current = 0;
  quizState.submitted = false;
  quizState.confirming = false;
  quizState.startTime = Date.now();
  document.title = `${cat.name} — ${d.id} Quiz — QuizMaster`;

  quizState.timer = createTimer(updateTimerDisplay, () => submitQuiz(true));
  renderQuizShell();
  displayQuestion(0);
  quizState.timer.start(quizState.timeLimit);
}

function renderQuizShell() {
  const root = document.getElementById('quizRoot');
  const cat = qmCategoryById(quizState.category);
  root.innerHTML = `
    <div class="quiz-wrap container">
      <div class="quiz-top card">
        <div class="quiz-top-info">
          <span class="chip chip-neutral">${icon(cat.icon)} ${cat.name}</span>
          <span class="chip chip-${quizState.difficulty.toLowerCase()}">${quizState.difficulty}</span>
        </div>
        <div id="timerBox" class="timer" role="timer" aria-live="off">
          ${ICONS.clock}<span id="timerText">--:--</span>
        </div>
      </div>
      <p class="quiz-count-note">${quizState.questions.length} questions · Your progress stays on this device.</p>
      <div class="quiz-layout">
        <div class="quiz-main">
          <div class="card quiz-card" id="quizCard"></div>
          <div class="quiz-nav">
            <button class="btn btn-ghost" id="prevBtn">${ICONS.arrowLeft} Previous</button>
            <button class="btn btn-ghost" id="jumpEndBtn">Jump to Submit</button>
            <button class="btn btn-primary" id="nextBtn">Next ${ICONS.arrowRight}</button>
          </div>
        </div>
        <aside class="quiz-side card" aria-label="Question navigation">
          <h3>Questions</h3>
          <div class="q-dots" id="qDots" aria-label="Jump to question"></div>
          <div class="side-legend">
            <span><i class="dot answered"></i> Answered</span>
            <span><i class="dot"></i> Unanswered</span>
          </div>
          <button class="btn btn-primary btn-block" id="submitBtn">${ICONS.check} Submit Quiz</button>
          <button class="btn btn-ghost btn-block" id="quitBtn">Quit Quiz</button>
        </aside>
      </div>
    </div>`;

  document.getElementById('prevBtn').addEventListener('click', previousQuestion);
  document.getElementById('nextBtn').addEventListener('click', nextQuestion);
  document.getElementById('submitBtn').addEventListener('click', () => submitQuiz(false));
  document.getElementById('quitBtn').addEventListener('click', quitQuiz);
  document.getElementById('jumpEndBtn').addEventListener('click', () => {
    const last = quizState.questions.length - 1;
    if (quizState.current === last) submitQuiz(false);
    else { navigateToQuestion(last); qmToast('Review your answers, then submit.', 'info'); }
  });
  document.addEventListener('keydown', quizKeyNav);
}

function quizKeyNav(e) {
  if (quizState.submitted || quizState.confirming) return;
  if (e.key === 'ArrowRight') nextQuestion();
  if (e.key === 'ArrowLeft') previousQuestion();
  if (['1', '2', '3', '4'].includes(e.key)) {
    const opts = document.querySelectorAll('.answer-opt');
    const idx = Number(e.key) - 1;
    if (opts[idx]) opts[idx].click();
  }
}

function displayQuestion(index) {
  quizState.current = index;
  const q = quizState.questions[index];
  const card = document.getElementById('quizCard');
  const total = quizState.questions.length;

  card.innerHTML = `
    <div class="quiz-qhead">
      <span class="q-count">Question ${index + 1} <em>of ${total}</em></span>
      <span class="chip chip-neutral">${q.difficulty}</span>
    </div>
    <div class="progress-track" role="progressbar" aria-valuenow="${index + 1}" aria-valuemin="1" aria-valuemax="${total}">
      <div class="progress-fill" style="width:${((index + 1) / total) * 100}%"></div>
    </div>
    <p class="answer-progress" id="progressLabel"></p>
    <h2 class="quiz-qtext">${qmEscape(q.question)}</h2>
    <div class="answers" id="answerList" role="radiogroup" aria-label="Answer options"></div>`;

  const list = document.getElementById('answerList');
  const letters = ['A', 'B', 'C', 'D'];
  q.options.forEach((opt, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'answer-opt';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(quizState.answers[index] === opt));
    btn.innerHTML = `<span class="opt-key">${letters[i]}</span><span class="opt-text">${qmEscape(opt)}</span>`;
    if (quizState.answers[index] === opt) btn.classList.add('selected');
    btn.addEventListener('click', () => selectAnswer(opt));
    list.appendChild(btn);
  });

  document.getElementById('prevBtn').disabled = index === 0;
  const nextBtn = document.getElementById('nextBtn');
  nextBtn.innerHTML = index === total - 1 ? `Review &amp; Finish ${ICONS.check}` : `Next ${ICONS.arrowRight}`;

  renderDots();
  updateProgress();
}

function selectAnswer(option) {
  if (quizState.submitted) return;
  quizState.answers[quizState.current] = option;
  document.querySelectorAll('.answer-opt').forEach((btn) => {
    const isSel = btn.querySelector('.opt-text').textContent === option;
    btn.classList.toggle('selected', isSel);
    btn.setAttribute('aria-checked', String(isSel));
  });
  renderDots();
  updateProgress();
}

function nextQuestion() {
  if (quizState.current < quizState.questions.length - 1) displayQuestion(quizState.current + 1);
}

function previousQuestion() {
  if (quizState.current > 0) displayQuestion(quizState.current - 1);
}

function navigateToQuestion(i) {
  if (i >= 0 && i < quizState.questions.length) displayQuestion(i);
}

function renderDots() {
  const wrap = document.getElementById('qDots');
  if (!wrap) return;
  wrap.innerHTML = '';
  quizState.questions.forEach((_, i) => {
    const dot = document.createElement('button');
    dot.className = 'q-dot' + (quizState.answers[i] ? ' answered' : '') + (i === quizState.current ? ' current' : '');
    dot.textContent = String(i + 1);
    dot.setAttribute('aria-label', `Go to question ${i + 1}${quizState.answers[i] ? ' (answered)' : ''}`);
    if (i === quizState.current) dot.setAttribute('aria-current', 'step');
    dot.addEventListener('click', () => navigateToQuestion(i));
    wrap.appendChild(dot);
  });
}

function updateProgress() {
  const answered = quizState.answers.filter(Boolean).length;
  const total = quizState.questions.length;
  const pct = Math.round((answered / total) * 100);
  const label = document.getElementById('progressLabel');
  if (label) label.textContent = `${answered}/${total} answered`;
  return pct;
}

function updateTimerDisplay(remaining) {
  const text = document.getElementById('timerText');
  const box = document.getElementById('timerBox');
  if (!text || !box) return;
  text.textContent = formatTime(remaining);
  const low = remaining <= 300;
  const critical = remaining <= 60;
  box.classList.toggle('low', low);
  box.classList.toggle('critical', critical);
  if (critical && remaining > 0) {
    box.setAttribute('aria-live', 'assertive');
  }
  if (remaining === 300) qmToast('5 minutes remaining!', 'error');
  else if (remaining === 60) qmToast('Only 1 minute left!', 'error');
}

function quitQuiz() {
  qmConfirm('Quit this quiz?', 'Your progress in this attempt will be discarded and nothing will be saved.', () => {
    if (quizState.timer) quizState.timer.stopTimer();
    window.location.href = 'categories.html';
  });
}

function submitQuiz(autoSubmitted) {
  if (quizState.submitted || (quizState.confirming && !autoSubmitted)) return;

  const run = () => {
    if (quizState.submitted) return;
    quizState.submitted = true;
    quizState.confirming = false;
    quizState.timer.stopTimer();
    const timeUsed = Math.max(0, quizState.timeLimit - quizState.timer.getRemaining());
    const result = buildResult(timeUsed, autoSubmitted);
    saveQuizHistory(result);
    const history = loadQuizHistory();
    updateStreak();
    const unlocked = evaluateAchievements(result, history);
    const bonus = result.percentage >= 90 ? 25 : result.percentage >= 70 ? 10 : 0;
    if (bonus) addBonusPoints(bonus);
    window.location.href = `results.html?last=1${unlocked.length ? '&unlocked=' + unlocked.map((a) => a.id).join(',') : ''}`;
  };

  if (autoSubmitted) { run(); return; }

  const unanswered = quizState.answers.filter((a) => !a).length;
  const detail = unanswered
    ? `You have ${unanswered} unanswered question${unanswered > 1 ? 's' : ''}. Unanswered questions score 0 points.`
    : 'All questions have been answered. You can still review and change answers.';
  quizState.confirming = true;
  qmConfirm('Submit this quiz?', detail, run, () => { quizState.confirming = false; });
}

function buildResult(timeUsed, autoSubmitted) {
  const res = calculateScore(quizState.questions, quizState.answers, quizState.difficulty);
  const lvl = performanceLevel(res.percentage);
  return {
    date: Date.now(),
    category: quizState.categoryName,
    categoryId: quizState.category,
    difficulty: quizState.difficulty,
    score: res.score,
    maxScore: res.maxScore,
    percentage: res.percentage,
    correct: res.correct,
    incorrect: res.incorrect,
    unanswered: res.unanswered,
    total: res.total,
    accuracy: res.accuracy,
    timeUsed,
    timeLimit: quizState.timeLimit,
    autoSubmitted,
    level: lvl.label,
    questions: quizState.questions.map((q, i) => ({
      question: q.question,
      options: q.options,
      selected: quizState.answers[i],
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
    })),
  };
}
