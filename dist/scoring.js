/* Achievements catalogue and evaluation */
const ACHIEVEMENTS = [
  { id: 'first-quiz', name: 'First Quiz', desc: 'Complete your very first quiz.', icon: 'star', check: (s, e, h) => h.length >= 1 },
  { id: 'quiz-master', name: 'Quiz Master', desc: 'Score 90% or higher on any quiz.', icon: 'trophy', check: (s, e) => e.percentage >= 90 },
  { id: 'perfect-score', name: 'Perfect Score', desc: 'Answer every question correctly.', icon: 'award', check: (s, e) => e.percentage === 100 },
  { id: 'ten-quizzes', name: '10 Quizzes Completed', desc: 'Finish 10 quizzes in total.', icon: 'target', check: (s, e, h) => h.length >= 10 },
  { id: 'speed-solver', name: 'Speed Solver', desc: 'Finish a quiz with 80%+ using under half the time.', icon: 'zap', check: (s, e) => e.percentage >= 80 && e.timeUsed <= e.timeLimit / 2 },
  { id: 'js-expert', name: 'JavaScript Expert', desc: 'Score 90%+ on a JavaScript quiz.', icon: 'code', check: (s, e) => e.category === 'JavaScript' && e.percentage >= 90 },
  { id: 'consistency', name: 'Consistency Champion', desc: 'Complete a 3-day quiz streak.', icon: 'fire', check: (s) => getStreak().count >= 3 },
];

/* Points bonus tied to level progression */
function levelFromPoints(points) {
  const level = Math.floor(points / 200) + 1;
  const into = points % 200;
  return { level, into, needed: 200, pct: Math.round((into / 200) * 100) };
}

/* Evaluate achievements after a quiz; returns list of newly unlocked */
function evaluateAchievements(entry, history) {
  const newly = [];
  ACHIEVEMENTS.forEach((a) => {
    let ok = false;
    try { ok = a.check(entry, entry, history); } catch { ok = false; }
    if (ok && unlockAchievement(a.id)) newly.push(a);
  });
  return newly;
}
