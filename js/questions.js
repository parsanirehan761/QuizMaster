/* Question bank aggregator: flattens all parts and provides selection logic */
const QUESTION_BANK = [...QM_BANK_1, ...QM_BANK_2, ...QM_BANK_3, ...QM_BANK_4].map((q, i) => ({ id: i + 1, ...q }));

function qmCategories() { return CATEGORIES; }

function qmDifficulties() { return DIFFICULTIES; }

function qmCategoryById(id) { return CATEGORIES.find((c) => c.id === id) || null; }

function qmCountByCategory(categoryName) {
  return QUESTION_BANK.filter((q) => q.category === categoryName).length;
}

function qmCountByCategoryDifficulty(categoryName, difficulty) {
  return QUESTION_BANK.filter((q) => q.category === categoryName && q.difficulty === difficulty).length;
}

function qmShuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/* Loads a randomized quiz with shuffled questions and choices. */
function loadQuestions(categoryName, difficulty, count) {
  const pool = QUESTION_BANK.filter((q) => q.category === categoryName && q.difficulty === difficulty);
  const picked = qmShuffle(pool).slice(0, Math.min(count, pool.length));
  return picked.map((q) => ({
    ...q,
    options: qmShuffle(q.options),
  }));
}
