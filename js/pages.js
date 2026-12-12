function qmPageIntro(eyebrow, title, copy, action = '') {
  return `<section class="page-intro container page-fade">
    <div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1><p>${copy}</p></div>${action}
  </section>`;
}

function qmPageHistory() {
  return loadQuizHistory().filter((entry) => entry && typeof entry === 'object' && Number.isFinite(entry.date));
}

function qmDate(value, options = { dateStyle: 'medium' }) {
  return new Intl.DateTimeFormat(undefined, options).format(new Date(value));
}

function qmDuration(seconds) {
  const mins = Math.floor(Math.max(0, seconds || 0) / 60);
  const secs = Math.max(0, seconds || 0) % 60;
  return mins ? `${mins}m ${String(secs).padStart(2, '0')}s` : `${secs}s`;
}

function qmCategoryCard(category, compact = false) {
  const count = qmCountByCategory(category.name);
  const tones = ['coral', 'gold', 'sage', 'lilac', 'orange'];
  const tone = tones[Math.max(0, CATEGORIES.findIndex((item) => item.id === category.id)) % tones.length];
  return `<a class="cat-card card category-tone-${tone}" href="quiz.html?stage=difficulty&cat=${encodeURIComponent(category.id)}">
    <span class="cat-icon">${ICONS[category.icon] || ICONS.book}</span>
    <h3>${qmEscape(category.name)}</h3>
    <p>${qmEscape(category.desc)}</p>
    <div class="cat-meta"><span class="chip chip-neutral">${count} questions</span>
    ${compact ? '' : `<span class="chip chip-neutral">3 levels</span>`}</div>
    <span class="btn btn-ghost btn-sm">${ICONS.play} Start exploring</span>
  </a>`;
}

function qmRenderHome(root) {
  const questions = QUESTION_BANK.length;
  const totalAttempts = qmPageHistory().length;
  root.innerHTML = `
    <section class="hero page-fade"><div class="container hero-grid">
      <div class="hero-copy">
        <span class="eyebrow">${ICONS.zap} Learn something new today</span>
        <h1>Small challenges.<br><span>Big breakthroughs.</span></h1>
        <p>Make curiosity a habit. Pick a subject, take a focused quiz, and turn every answer into progress.</p>
        <div class="hero-cta"><a class="btn btn-primary" href="categories.html">${ICONS.play} Explore subjects</a>
          <a class="btn btn-ghost" href="dashboard.html">${ICONS.chart} View my progress</a></div>
        <div class="hero-mini-stats">
          <div><strong>${CATEGORIES.length}</strong><span>subjects to explore</span></div>
          <div><strong>${questions}</strong><span>thoughtful questions</span></div>
          <div><strong>${totalAttempts}</strong><span>quizzes completed here</span></div>
        </div>
      </div>
      <div class="hero-visual">
        <div class="hero-card card">
          <div class="hero-card-head"><span class="chip chip-neutral">${ICONS.code} JavaScript · Easy</span><span class="hero-kicker">A quick warm-up</span></div>
          <p class="hero-card-q">Which method adds an item to the end of a JavaScript array?</p>
          <div class="hero-opts">
            <div class="hero-opt correct"><span class="key">A</span><span>push()</span><span class="answer-check">${ICONS.check}</span></div>
            <div class="hero-opt"><span class="key">B</span><span>shift()</span></div>
            <div class="hero-opt"><span class="key">C</span><span>unshift()</span></div>
          </div>
          <div class="hero-card-foot"><span>${ICONS.clock} 30 minutes</span><span class="hero-feedback">${ICONS.check} Instant feedback</span></div>
        </div>
        <div class="float-badge badge-1">${ICONS.target}<span>Build confidence</span></div>
        <div class="float-badge badge-2">${ICONS.chart}<span>${totalAttempts ? `${totalAttempts} attempts logged` : 'Your own pace, always'}</span></div>
      </div>
    </div></section>
    <section class="section" id="subjects"><div class="container">
      <div class="section-head"><span class="eyebrow">${ICONS.grid} Find your next topic</span>
        <h2>Explore by curiosity</h2><p>From practical coding skills to the science of the world around us.</p></div>
      <div class="cat-grid home-categories">${CATEGORIES.slice(0, 6).map((category) => qmCategoryCard(category, true)).join('')}</div>
      <div class="section-action"><a class="btn btn-ghost" href="categories.html">Browse all ${CATEGORIES.length} subjects ${ICONS.arrowRight}</a></div>
    </div></section>
    <section class="section section-muted" id="how"><div class="container">
      <div class="section-head"><span class="eyebrow">${ICONS.chart} Made for progress</span>
        <h2>A better way to learn</h2><p>Clear feedback, useful explanations, and a record of how far you have come.</p></div>
      <div class="steps">
        <article class="step-card card"><span class="step-num">01</span><h3>Choose a subject</h3><p>Find a topic that sparks your interest and pick a comfortable level.</p></article>
        <article class="step-card card"><span class="step-num">02</span><h3>Think it through</h3><p>Work through a short, timed set of multiple-choice questions.</p></article>
        <article class="step-card card"><span class="step-num">03</span><h3>Learn from every answer</h3><p>Review explanations, celebrate wins, and spot what to practice next.</p></article>
        <article class="step-card card"><span class="step-num">04</span><h3>See your growth</h3><p>Your history and personal bests stay available on this device.</p></article>
      </div>
    </div></section>
    <section class="section"><div class="container"><div class="cta-band">
      <span class="eyebrow">${ICONS.rocket} Your next win starts here</span>
      <h2>Ready to put your curiosity to work?</h2>
      <p>Choose one of ${CATEGORIES.length} subjects and discover what you already know.</p>
      <a class="btn btn-primary" href="quiz.html">${ICONS.play} Start a quiz</a>
    </div></div></section>`;
  qmRenderChrome('home');
}

function qmRenderCategories(root) {
  root.innerHTML = `${qmPageIntro(`${ICONS.grid} The question library`, 'Find your next subject', 'Browse all available topics. Every category includes easy, medium, and hard challenges.')}
    <section class="container categories-tools">
      <label class="search-field">${ICONS.search || ICONS.grid}<span class="visually-hidden">Search subjects</span>
        <input id="categorySearch" type="search" placeholder="Search subjects…" autocomplete="off" /></label>
      <label class="select-field"><span class="visually-hidden">Filter by difficulty</span>
        <select id="categoryDifficulty"><option value="">All difficulty levels</option>${DIFFICULTIES.map((d) => `<option value="${d.id}">${d.id}</option>`).join('')}</select></label>
      <p id="categoryCount" class="muted-copy"></p>
    </section>
    <section class="container section-tight"><div class="cat-grid category-library" id="categoryGrid"></div>
      <div id="categoryEmpty" class="empty" hidden><h3>No matching subjects</h3><p>Try a different search or level.</p></div></section>`;
  qmRenderChrome('categories');
  const search = document.getElementById('categorySearch');
  const difficulty = document.getElementById('categoryDifficulty');
  const grid = document.getElementById('categoryGrid');
  const render = () => {
    const term = search.value.trim().toLocaleLowerCase();
    const level = difficulty.value;
    const items = CATEGORIES.filter((category) =>
      `${category.name} ${category.desc}`.toLocaleLowerCase().includes(term) &&
      (!level || qmCountByCategoryDifficulty(category.name, level) > 0));
    grid.innerHTML = items.map((category) => qmCategoryCard(category)).join('');
    document.getElementById('categoryCount').textContent = `${items.length} of ${CATEGORIES.length} subjects`;
    document.getElementById('categoryEmpty').hidden = items.length > 0;
  };
  search.addEventListener('input', render);
  difficulty.addEventListener('change', render);
  render();
}

function qmRenderDashboard(root) {
  const history = qmPageHistory();
  const stats = getUserStats();
  const streak = getStreak();
  const points = stats.totalPoints;
  const level = levelFromPoints(points);
  const achievements = getAchievements();
  const recent = history.slice(0, 5);
  const bestByCategory = CATEGORIES.map((category) => {
    const attempts = history.filter((entry) => entry.categoryId === category.id || entry.category === category.name);
    return { category, best: attempts.reduce((max, entry) => Math.max(max, entry.percentage || 0), 0), attempts: attempts.length };
  }).filter((item) => item.attempts).sort((a, b) => b.best - a.best);

  root.innerHTML = `${qmPageIntro(`${ICONS.chart} Your learning space`, `Welcome${getUser() ? ` back, ${qmEscape(getUser().name.split(' ')[0])}` : ' to your dashboard'}`, 'A clear picture of your learning, one quiz at a time.', `<a class="btn btn-primary" href="quiz.html">${ICONS.play} Take a quiz</a>`)}
    <section class="container stats-grid dashboard-stats">
      <article class="stat-card card"><span class="stat-icon">${ICONS.book}</span><strong>${stats.total}</strong><span>quizzes completed</span></article>
      <article class="stat-card card"><span class="stat-icon">${ICONS.target}</span><strong>${stats.avg}%</strong><span>average score</span></article>
      <article class="stat-card card"><span class="stat-icon">${ICONS.trophy}</span><strong>${stats.best}%</strong><span>personal best</span></article>
      <article class="stat-card card"><span class="stat-icon">${ICONS.fire}</span><strong>${streak.count}</strong><span>day streak</span></article>
    </section>
    <section class="container dash-grid dashboard-content">
      <div class="card panel-card">
        <div class="panel-heading"><div><span class="eyebrow">${ICONS.chart} Skill map</span><h2>Your strongest subjects</h2></div><a href="categories.html">Explore more ${ICONS.arrowRight}</a></div>
        ${bestByCategory.length ? `<div class="skill-list">${bestByCategory.slice(0, 6).map(({ category, best, attempts }) => `<div class="skill-row">
          <div class="skill-label"><span>${qmEscape(category.name)}</span><strong>${best}%</strong></div>
          <div class="progress-track"><div class="progress-fill" style="width:${best}%"></div></div>
          <small>${attempts} ${attempts === 1 ? 'attempt' : 'attempts'}</small>
        </div>`).join('')}</div>` : `<div class="empty empty-compact"><span class="empty-icon">${ICONS.target}</span><h3>Your progress starts with one quiz</h3><p>Complete a quiz to see your scores and strongest subjects here.</p><a class="btn btn-primary btn-sm" href="quiz.html">Choose a subject</a></div>`}
      </div>
      <aside class="card panel-card level-card">
        <span class="eyebrow">${ICONS.zap} Your journey</span><div class="level-orb"><span>LVL</span><strong>${level.level}</strong></div>
        <h2>${points.toLocaleString()} points</h2><p>${level.needed - level.into} points to your next level</p>
        <div class="progress-track"><div class="progress-fill" style="width:${level.pct}%"></div></div>
        <div class="level-meta"><span>${level.into} / ${level.needed} XP</span><span>${streak.count ? `${streak.count}-day streak` : 'Start a streak today'}</span></div>
        <a class="btn btn-ghost btn-block" href="profile.html">Manage profile</a>
      </aside>
    </section>
    <section class="container card panel-card recent-panel">
      <div class="panel-heading"><div><span class="eyebrow">${ICONS.clock} Recently played</span><h2>Your quiz history</h2></div>
        <a href="leaderboard.html">See all attempts ${ICONS.arrowRight}</a></div>
      ${recent.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Subject</th><th>Level</th><th>Score</th><th>When</th><th></th></tr></thead><tbody>${recent.map((entry) => {
        const categoryId = entry.categoryId || (CATEGORIES.find((category) => category.name === entry.category) || {}).id;
        return `<tr>
        <td><strong>${qmEscape(entry.category)}</strong><small>${entry.correct}/${entry.total} correct</small></td>
        <td><span class="chip ${qmDifficultyChip(entry.difficulty)}">${qmEscape(entry.difficulty)}</span></td>
        <td><strong class="score-pill">${entry.percentage}%</strong></td><td>${qmDate(entry.date)}</td>
        <td><a class="btn btn-ghost btn-sm replay-button" href="${categoryId ? `quiz.html?stage=difficulty&cat=${encodeURIComponent(categoryId)}` : 'quiz.html'}">${ICONS.refresh} Replay</a></td>
      </tr>`;
      }).join('')}</tbody></table></div>` : `<div class="empty empty-compact"><p>No attempts yet. Your completed quizzes will appear here.</p><a class="btn btn-ghost btn-sm" href="quiz.html">Take your first quiz</a></div>`}
      <div class="achievement-strip"><div><strong>${Object.keys(achievements).length}</strong><span>achievements unlocked</span></div>
        <a class="btn btn-ghost btn-sm" href="profile.html">View profile ${ICONS.arrowRight}</a></div>
    </section>`;
  qmRenderChrome('dashboard');
}

function qmDifficultyChip(difficulty) {
  return ({ Easy: 'chip-easy', Medium: 'chip-medium', Hard: 'chip-hard' })[difficulty] || 'chip-neutral';
}

function qmRenderLeaderboard(root) {
  const history = qmPageHistory();
  root.innerHTML = `${qmPageIntro(`${ICONS.trophy} Personal records`, 'Your best attempts', 'A personal leaderboard built from your completed quizzes. No sample players or shared-account claims.')}
    <section class="container card panel-card records-panel">
      <div class="panel-heading"><div><span class="eyebrow">${ICONS.medal} Your records</span><h2>Quiz performance</h2></div>
        <label class="select-field"><span class="visually-hidden">Filter records by subject</span><select id="recordFilter">
          <option value="">All subjects</option>${CATEGORIES.map((category) => `<option value="${qmEscape(category.name)}">${qmEscape(category.name)}</option>`).join('')}</select></label></div>
      <div id="recordsContent"></div>
    </section>`;
  qmRenderChrome('leaderboard');
  const select = document.getElementById('recordFilter');
  const content = document.getElementById('recordsContent');
  const render = () => {
    const selected = history.filter((entry) => !select.value || entry.category === select.value)
      .sort((a, b) => b.percentage - a.percentage || b.date - a.date);
    const learner = getUser();
    content.innerHTML = selected.length ? `<div class="table-wrap"><table class="data-table">
      <thead><tr><th>Rank</th><th>Learner</th><th>Subject</th><th>Difficulty</th><th>Score</th><th>Points</th><th>Completed</th></tr></thead>
      <tbody>${selected.map((entry, index) => `<tr>
        <td><span class="rank-badge ${index < 3 ? `rank-${index + 1}` : ''}">${String(index + 1).padStart(2, '0')}</span></td>
        <td><span class="learner-cell"><span class="table-avatar">${qmInitials(learner ? learner.name : 'You')}</span><strong>${learner ? qmEscape(learner.name) : 'You'}</strong></span></td>
        <td><strong>${qmEscape(entry.category)}</strong><small>${entry.correct}/${entry.total} correct</small></td>
        <td><span class="chip ${qmDifficultyChip(entry.difficulty)}">${qmEscape(entry.difficulty)}</span></td>
        <td><strong class="score-pill record-score">${entry.percentage}%</strong></td><td>${entry.score} pts</td><td>${qmDate(entry.date)}</td>
      </tr>`).join('')}</tbody></table></div>`
      : `<div class="empty"><span class="empty-icon">${ICONS.trophy}</span><h3>${history.length ? 'No attempts in this subject yet' : 'Your records start here'}</h3>
        <p>${history.length ? 'Choose another subject filter, or take a quiz to add a personal best.' : 'Finish a quiz to create your first entry on this personal leaderboard.'}</p>
        <a class="btn btn-primary btn-sm" href="quiz.html">Find a quiz</a></div>`;
  };
  select.addEventListener('change', render);
  render();
}

function qmRenderProfile(root) {
  const user = getUser();
  const prefs = getPrefs();
  const stats = getUserStats();
  const unlocked = getAchievements();
  root.innerHTML = `${qmPageIntro(`${ICONS.user} Your account`, 'Profile & preferences', 'Your profile and learning data are stored only in this browser.')}
    <section class="container profile-grid">
      <div class="card panel-card profile-main">
        <div class="profile-banner"><span class="profile-avatar">${qmInitials(user ? user.name : 'Learner')}</span>
          <div><span class="eyebrow">Local learner profile</span><h2>${user ? qmEscape(user.name) : 'Your learning profile'}</h2><p>${user ? qmEscape(user.email) : 'Add a name to personalize your experience.'}</p></div></div>
        <form id="profileForm" class="profile-form">
          <div class="field"><label for="profileName">Display name</label><input id="profileName" name="name" type="text" maxlength="60" required autocomplete="name" value="${user ? qmEscape(user.name) : ''}" placeholder="How should we address you?" /></div>
          <div class="field"><label for="profileEmail">Email address <span class="optional-label">optional</span></label><input id="profileEmail" name="email" type="email" maxlength="254" autocomplete="email" value="${user ? qmEscape(user.email || '') : ''}" placeholder="you@example.com" /></div>
          <p class="hint">No password is collected. This profile is a label for your data on this device, not a secure online account.</p>
          <button class="btn btn-primary" type="submit">${ICONS.check} Save profile</button>
        </form>
        <div class="profile-metrics"><span><strong>${stats.total}</strong> quizzes</span><span><strong>${stats.best}%</strong> best score</span><span><strong>${Object.keys(unlocked).length}</strong> achievements</span></div>
      </div>
      <aside class="card panel-card preference-card"><span class="eyebrow">${ICONS.grid} Preferences</span><h2>Your experience</h2>
        <label class="setting-row"><span><strong>Reduce motion</strong><small>Use simpler transitions throughout the app.</small></span>
          <input type="checkbox" id="reduceMotion" ${prefs.reductions ? 'checked' : ''} /><span class="switch" aria-hidden="true"></span></label>
        <button class="btn btn-ghost btn-block" id="exportData">${ICONS.share} Export my data</button>
        ${user ? `<button class="btn btn-ghost btn-block" id="signOut">${ICONS.user} Clear profile name</button>` : ''}
        <hr class="panel-divider" />
        <h3>Data controls</h3><p>Quiz history, points, and achievements belong to this browser only.</p>
        <button class="btn btn-danger btn-block" id="clearHistory">Clear quiz history</button>
        <a class="profile-reset-link" href="#" id="resetFromProfile">Reset all local data</a>
      </aside>
    </section>
    <section class="container card panel-card achievements-panel"><div class="panel-heading"><div><span class="eyebrow">${ICONS.award} Keep going</span><h2>Achievements</h2></div><span>${Object.keys(unlocked).length} / ${ACHIEVEMENTS.length} unlocked</span></div>
      <div class="achievement-grid">${ACHIEVEMENTS.map((item) => `<article class="achievement-item ${unlocked[item.id] ? 'unlocked' : ''}">
        <span class="achievement-icon">${ICONS[item.icon] || ICONS.award}</span><div><h3>${qmEscape(item.name)}</h3><p>${qmEscape(item.desc)}</p></div>
        <span class="achievement-status">${unlocked[item.id] ? 'Unlocked' : 'Locked'}</span>
      </article>`).join('')}</div>
    </section>`;
  qmRenderChrome('profile');

  document.getElementById('profileForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = document.getElementById('profileName').value.trim();
    const email = document.getElementById('profileEmail').value.trim();
    if (!name) return;
    saveUser({ name, email, updatedAt: Date.now() });
    qmToast('Your local profile has been saved.', 'success');
    window.setTimeout(() => window.location.reload(), 450);
  });
  document.getElementById('reduceMotion').addEventListener('change', (event) => {
    const next = { ...getPrefs(), reductions: event.target.checked };
    savePrefs(next);
    document.body.classList.toggle('reduce-motion', next.reductions);
  });
  document.getElementById('exportData').addEventListener('click', qmExportData);
  const signOut = document.getElementById('signOut');
  if (signOut) signOut.addEventListener('click', () => qmConfirm('Clear your profile name?', 'Your quiz history stays on this device. You can add a profile name again any time.', () => {
    saveUser(null);
    window.location.reload();
  }));
  document.getElementById('clearHistory').addEventListener('click', () => qmConfirm('Clear quiz history?', 'This removes your saved attempts, points, and streak. Your profile and preferences will remain.', () => {
    clearQuizHistory();
    lsSet(STORAGE_KEYS.points, 0);
    lsSet(STORAGE_KEYS.streak, { count: 0, last: null });
    lsSet(STORAGE_KEYS.achievements, {});
    window.location.reload();
  }));
  document.getElementById('resetFromProfile').addEventListener('click', (event) => {
    event.preventDefault();
    qmConfirm('Reset all local data?', 'This permanently clears your profile, history, preferences, points, streak, and achievements from this browser.', () => {
      resetAllData();
      window.location.href = 'index.html';
    });
  });
  document.body.classList.toggle('reduce-motion', Boolean(prefs.reductions));
}

function qmExportData() {
  const data = {
    exportedAt: new Date().toISOString(),
    profile: getUser(),
    quizHistory: qmPageHistory(),
    preferences: getPrefs(),
    achievements: getAchievements(),
    points: lsGet(STORAGE_KEYS.points, 0),
    streak: getStreak(),
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `quizmaster-progress-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  qmToast('Your progress export has been downloaded.', 'success');
}

function qmRenderResults(root) {
  const history = qmPageHistory();
  const result = history[0];
  if (!result || !Array.isArray(result.questions)) {
    root.innerHTML = `${qmPageIntro(`${ICONS.award} Quiz report`, 'No results to show yet', 'Complete a quiz and your detailed result will be waiting here.')}
      <section class="container card panel-card empty-results"><span class="empty-icon">${ICONS.book}</span><a class="btn btn-primary" href="quiz.html">Choose your first quiz</a></section>`;
    qmRenderChrome('');
    return;
  }
  const chip = qmDifficultyChip(result.difficulty);
  const correctCount = Number(result.correct) || 0;
  root.innerHTML = `<section class="container results-page page-fade">
    <div class="results-hero card">
      <span class="eyebrow">${ICONS.award} Quiz complete</span>
      <div class="result-score-ring" style="--score:${Math.max(0, Math.min(100, result.percentage || 0))}%"><div><strong>${result.percentage}%</strong><span>overall score</span></div></div>
      <h1>${qmEscape(result.level || performanceLevel(result.percentage || 0).label)}</h1>
      <p>${qmEscape(result.category)} · <span class="chip ${chip}">${qmEscape(result.difficulty)}</span></p>
      <div class="result-metrics">
        <div><strong>${correctCount}<small>/${result.total}</small></strong><span>correct</span></div>
        <div><strong>${result.score}<small> pts</small></strong><span>earned</span></div>
        <div><strong>${qmDuration(result.timeUsed)}</strong><span>time used</span></div>
        <div><strong>${result.accuracy}%</strong><span>answered accuracy</span></div>
      </div>
      ${result.autoSubmitted ? `<p class="result-notice">${ICONS.clock} Time ran out, so your answers were submitted automatically.</p>` : ''}
      <div class="review-actions"><a class="btn btn-primary" href="quiz.html?stage=difficulty&cat=${encodeURIComponent(result.categoryId)}">${ICONS.refresh} Try this subject again</a>
        <a class="btn btn-ghost" href="categories.html">${ICONS.grid} Choose another subject</a>
        <button class="btn btn-ghost" id="shareResult">${ICONS.share} Share result</button></div>
    </div>
    <div class="review-header"><div><span class="eyebrow">${ICONS.book} Learn from the details</span><h2>Answer review</h2></div><span>${result.questions.length} questions</span></div>
    <div class="review-list">${result.questions.map((question, index) => {
      const correct = question.selected === question.correctAnswer;
      const skipped = !question.selected;
      const status = correct ? 'Correct' : skipped ? 'Skipped' : 'Review';
      return `<article class="card review-item ${correct ? 'review-correct' : 'review-incorrect'}">
        <div class="review-item-head"><span class="review-number">Q${index + 1}</span><span class="review-status">${correct ? ICONS.check : skipped ? ICONS.clock : ICONS.x} ${status}</span></div>
        <h3>${qmEscape(question.question)}</h3>
        <div class="review-answer-grid"><p><span>Your answer</span><strong>${question.selected ? qmEscape(question.selected) : 'Not answered'}</strong></p>
          <p><span>Correct answer</span><strong>${qmEscape(question.correctAnswer)}</strong></p></div>
        ${question.explanation ? `<p class="explanation">${qmEscape(question.explanation)}</p>` : ''}
      </article>`;
    }).join('')}</div>
  </section>`;
  qmRenderChrome('');
  const share = document.getElementById('shareResult');
  share.addEventListener('click', async () => {
    const text = `I scored ${result.percentage}% on ${result.category} (${result.difficulty}) with QuizMaster.`;
    try {
      if (navigator.share) await navigator.share({ title: 'My QuizMaster result', text });
      else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        qmToast('Result copied to clipboard.', 'success');
      } else {
        qmToast('Sharing is not available in this browser.', 'error');
      }
    } catch (error) {
      if (error.name !== 'AbortError') qmToast('Could not share this result. Please try again.', 'error');
    }
  });
  if (result.percentage >= 90) qmConfetti(2200);
}

function qmRenderLocalAuth(root, isSignup) {
  const user = getUser();
  root.innerHTML = `<section class="auth-page container page-fade">
    <div class="auth-art card"><span class="eyebrow">${ICONS.star} Your learning, your way</span><h1>${isSignup ? 'Start a learning streak.' : 'Welcome back.'}</h1>
      <p>Save your quiz progress locally and keep a record of every new personal best.</p>
      <div class="auth-facts"><span>${ICONS.check} No password required</span><span>${ICONS.check} Stored on this device only</span><span>${ICONS.check} Export or erase your data anytime</span></div>
    </div>
    <div class="card auth-card"><span class="eyebrow">${isSignup ? ICONS.user : ICONS.refresh} Local profile</span>
      <h2>${isSignup ? 'Create your profile' : 'Continue to QuizMaster'}</h2>
      <p>${isSignup ? 'A name is all you need to get started.' : 'Enter the email saved with your local profile.'}</p>
      <form id="authForm">
        ${isSignup ? `<div class="field"><label for="authName">Your name</label><input id="authName" name="name" type="text" maxlength="60" required autocomplete="name" placeholder="Alex Morgan" /></div>` : ''}
        <div class="field"><label for="authEmail">Email address <span class="optional-label">used for this device only</span></label>
          <input id="authEmail" name="email" type="email" maxlength="254" required autocomplete="email" value="${!isSignup && user ? qmEscape(user.email || '') : ''}" placeholder="you@example.com" /></div>
        <button class="btn btn-primary btn-block" type="submit">${isSignup ? 'Create local profile' : 'Continue'} ${ICONS.arrowRight}</button>
      </form>
      <p class="auth-switch">${isSignup ? 'Already have a profile?' : 'New to QuizMaster?'} <a href="${isSignup ? 'login.html' : 'signup.html'}">${isSignup ? 'Continue with it' : 'Create a local profile'}</a></p>
      <p class="auth-disclaimer">This is not an online account service. Your data never leaves this browser.</p>
    </div>
  </section>`;
  qmRenderChrome('');
  document.getElementById('authForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const email = document.getElementById('authEmail').value.trim().toLowerCase();
    const nameInput = document.getElementById('authName');
    if (isSignup) {
      const name = nameInput.value.trim();
      if (name.length < 2) {
        qmToast('Please enter a name with at least two characters.', 'error');
        nameInput.focus();
        return;
      }
      saveUser({ name, email, createdAt: Date.now() });
    } else {
      const current = getUser();
      if (!current || !current.email || current.email.toLowerCase() !== email) {
        qmToast('No matching profile was found on this device. Create a local profile first.', 'error');
        return;
      }
    }
    window.location.href = 'dashboard.html';
  });
}

function qmRenderAuth(root, isSignup) {
  if (typeof qmRenderSecureAuth === 'function') return qmRenderSecureAuth(root, isSignup);
  return qmRenderLocalAuth(root, isSignup);
}

function qmRenderApp() {
  const root = document.getElementById('app');
  if (!root) return;
  const path = window.location.pathname.split('/').pop() || 'index.html';
  const page = path.toLowerCase();
  if (page === 'index.html' || page === '') return qmRenderHome(root);
  if (page === 'categories.html') return qmRenderCategories(root);
  if (page === 'dashboard.html') return qmRenderDashboard(root);
  if (page === 'leaderboard.html') return qmRenderLeaderboard(root);
  if (page === 'profile.html') return qmRenderProfile(root);
  if (page === 'pdfs.html') return qmRenderPdfLibrary(root);
  if (page === 'results.html') return qmRenderResults(root);
  if (page === 'login.html') return qmRenderAuth(root, false);
  if (page === 'signup.html') return qmRenderAuth(root, true);
  if (page === 'quiz.html') {
    root.innerHTML = '<main id="quizRoot"></main>';
    qmRenderChrome('');
    const params = new URLSearchParams(window.location.search);
    if (params.get('uploaded')) return qmStartUploadedQuiz(params.get('uploaded'));
    if (params.get('stage') !== 'quiz' && params.get('stage') !== 'difficulty' && params.get('cat')) {
      window.location.replace(`quiz.html?stage=difficulty&cat=${encodeURIComponent(params.get('cat'))}`);
      return;
    }
    bootQuizPage();
    return;
  }
  window.location.replace('index.html');
}

