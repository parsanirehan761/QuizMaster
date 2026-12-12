/* LocalStorage layer. QuizMaster is a demo: data lives only in this browser. */
const STORAGE_KEYS = {
  user: 'qm_user',
  history: 'qm_history',
  prefs: 'qm_prefs',
  achievements: 'qm_achievements',
  points: 'qm_points',
  streak: 'qm_streak',
};

function lsGet(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function lsSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/* ---------- user ---------- */
function getUser() {
  const user = lsGet(STORAGE_KEYS.user, null);
  return user && typeof user.name === 'string' ? user : null;
}
function saveUser(user) { lsSet(STORAGE_KEYS.user, user); }

/* ---------- quiz history ---------- */
function loadQuizHistory() {
  const history = lsGet(STORAGE_KEYS.history, []);
  return Array.isArray(history) ? history.filter((entry) => entry && typeof entry === 'object' && !Array.isArray(entry)) : [];
}

function saveQuizHistory(entry) {
  const history = loadQuizHistory();
  history.unshift(entry);
  lsSet(STORAGE_KEYS.history, history.slice(0, 100));
}

function clearQuizHistory() { lsSet(STORAGE_KEYS.history, []); }

/* ---------- aggregate stats ---------- */
function getUserStats() {
  const history = loadQuizHistory();
  const total = history.length;
  const totalPoints = history.reduce((s, h) => s + (Number(h.score) || 0), 0);
  const bonusPoints = Number(lsGet(STORAGE_KEYS.points, 0)) || 0;
  const best = history.reduce((m, h) => Math.max(m, Number(h.percentage) || 0), 0);
  const avg = total ? Math.round(history.reduce((s, h) => s + (Number(h.percentage) || 0), 0) / total) : 0;
  return {
    total,
    totalPoints: totalPoints + bonusPoints,
    best,
    avg,
    categories: new Set(history.map((h) => h.category)).size,
  };
}

/* ---------- points / streak ---------- */
function addBonusPoints(pts) { lsSet(STORAGE_KEYS.points, (Number(lsGet(STORAGE_KEYS.points, 0)) || 0) + pts); }

function getStreak() {
  const streak = lsGet(STORAGE_KEYS.streak, { count: 0, last: null });
  return streak && Number.isFinite(streak.count) ? streak : { count: 0, last: null };
}

function updateStreak() {
  const streak = getStreak();
  const today = new Date().toDateString();
  if (streak.last === today) return streak.count;
  const yesterday = new Date(Date.now() - 864e5).toDateString();
  streak.count = streak.last === yesterday ? streak.count + 1 : 1;
  streak.last = today;
  lsSet(STORAGE_KEYS.streak, streak);
  return streak.count;
}

/* ---------- achievements ---------- */
function getAchievements() { return lsGet(STORAGE_KEYS.achievements, {}); }

function unlockAchievement(id) {
  const all = getAchievements();
  if (all[id]) return false;
  all[id] = { unlockedAt: Date.now() };
  lsSet(STORAGE_KEYS.achievements, all);
  return true;
}

/* ---------- preferences ---------- */
function getPrefs() {
  const prefs = lsGet(STORAGE_KEYS.prefs, { sound: false, reductions: false });
  return prefs && typeof prefs === 'object' ? { sound: false, reductions: false, ...prefs } : { sound: false, reductions: false };
}
function savePrefs(prefs) { lsSet(STORAGE_KEYS.prefs, prefs); }

/* ---------- reset ---------- */
function resetAllData() {
  Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
}
