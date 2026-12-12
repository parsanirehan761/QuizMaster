/* Countdown timer with low-time warning and auto-submit callback */
function createTimer(onTick, onExpire) {
  let remaining = 0;
  let interval = null;
  let deadline = 0;
  let expired = false;

  function emit() { onTick(remaining); }

  function tick() {
    const next = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (next !== remaining) {
      remaining = next;
      emit();
    }
    if (remaining === 0 && !expired) {
      expired = true;
      stopTimer();
      onExpire();
    }
  }

  function start(seconds) {
    stopTimer();
    remaining = Math.max(0, Math.floor(seconds));
    deadline = Date.now() + remaining * 1000;
    expired = false;
    emit();
    if (remaining === 0) {
      tick();
      return;
    }
    interval = setInterval(tick, 250);
  }

  function stopTimer() {
    if (interval) { clearInterval(interval); interval = null; }
  }

  function elapsed(totalSeconds) { return totalSeconds - remaining; }

  function getRemaining() {
    if (interval) {
      remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    }
    return remaining;
  }

  return { start, stopTimer, elapsed, getRemaining, isRunning: () => interval !== null };
}

function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/* Scoring: easy 5, medium 10, hard 15 points per correct answer */
const SCORING = { Easy: 5, Medium: 10, Hard: 15 };

function calculateScore(questions, answers, difficulty) {
  const perPoint = SCORING[difficulty] || 5;
  let correct = 0, incorrect = 0, unanswered = 0;
  questions.forEach((q, i) => {
    const sel = answers[i];
    if (!sel) unanswered++;
    else if (sel === q.correctAnswer) correct++;
    else incorrect++;
  });
  const total = questions.length;
  const percentage = total ? Math.round((correct / total) * 100) : 0;
  return {
    correct, incorrect, unanswered, total,
    score: correct * perPoint,
    maxScore: total * perPoint,
    percentage,
    accuracy: (correct + incorrect) ? Math.round((correct / (correct + incorrect)) * 100) : 0,
    pointsPer: perPoint,
  };
}

function performanceLevel(percentage) {
  if (percentage >= 90) return { label: 'Excellent', chip: 'chip-easy' };
  if (percentage >= 75) return { label: 'Very Good', chip: 'chip-easy' };
  if (percentage >= 50) return { label: 'Good', chip: 'chip-medium' };
  if (percentage >= 30) return { label: 'Needs Improvement', chip: 'chip-medium' };
  return { label: 'Keep Practicing', chip: 'chip-hard' };
}
