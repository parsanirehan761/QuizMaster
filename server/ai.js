import { normalizeSourceText } from './pdf-processing.js';

const LANGUAGES = new Set(['English', 'Hindi', 'Gujarati']);
const DIFFICULTIES = new Set(['Easy', 'Medium', 'Hard']);

export async function generateQuestions({ source, count, difficulty, language }) {
  const apiKey = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL;
  if (!apiKey || !model) {
    const error = new Error('AI generation is not configured. Set AI_API_KEY and AI_MODEL on the server.');
    error.status = 503;
    throw error;
  }
  if (!LANGUAGES.has(language) || !DIFFICULTIES.has(difficulty) || !Number.isInteger(count) || count < 1 || count > 20) {
    const error = new Error('Choose a supported language, difficulty, and a question count from 1 to 20.');
    error.status = 400;
    throw error;
  }
  if (source.length < 180) {
    const error = new Error('There is not enough readable chapter text to create reliable questions. Select another page range or upload a clearer PDF.');
    error.status = 422;
    throw error;
  }

  const baseUrl = (process.env.AI_API_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  let response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${apiKey}`,
        'content-type': 'application/json',
      },
      signal: AbortSignal.timeout(90000),
      body: JSON.stringify({
        model,
        temperature: 0.15,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: `Create exactly ${count} high-quality ${difficulty} multiple-choice questions in ${language} using only the supplied chapter text. Do not use prior knowledge, infer facts not stated, or add outside context. Each question must have exactly four distinct options and exactly one correct option. Include an explanation and a verbatim evidence quote copied from the chapter that directly supports the correct answer. If the chapter cannot support all requested questions, return fewer; the incomplete set will be rejected rather than filled with invented material. Return only a JSON object with a "questions" array. Each item must have: "question" (string), "options" (array of 4 strings), "correctIndex" (integer 0 to 3), "explanation" (string), and "evidence" (verbatim source quote).`,
          },
          {
            role: 'user',
            content: `Difficulty: ${difficulty}\nLanguage: ${language}\nRequested count: ${count}\n\nCHAPTER SOURCE:\n${source}`,
          },
        ],
      }),
    });
  } catch {
    const error = new Error('The AI provider could not be reached. Check the provider settings and try again.');
    error.status = 502;
    throw error;
  }

  if (!response.ok) {
    const error = new Error(`The AI provider returned HTTP ${response.status}. Check the server provider configuration and try again.`);
    error.status = 502;
    throw error;
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    const error = new Error('The AI provider returned an unreadable response. Please regenerate the questions.');
    error.status = 502;
    throw error;
  }
  const content = payload.choices?.[0]?.message?.content;
  let result;
  try {
    result = JSON.parse(content);
  } catch {
    const error = new Error('The AI provider returned an unreadable response. Please regenerate the questions.');
    error.status = 502;
    throw error;
  }

  const rawQuestions = result && Array.isArray(result.questions) ? result.questions : [];
  const normalizedSource = normalizeSourceText(source);
  const questions = [];
  for (const item of rawQuestions) {
    if (!item || typeof item.question !== 'string' || typeof item.explanation !== 'string' ||
        typeof item.evidence !== 'string' || !Array.isArray(item.options) || item.options.length !== 4 ||
        !Number.isInteger(item.correctIndex) || item.correctIndex < 0 || item.correctIndex > 3) continue;
    const options = item.options.map((option) => typeof option === 'string' ? option.trim() : '');
    if (item.question.trim().length > 500 || item.explanation.trim().length > 600 ||
        item.evidence.trim().length > 1200 || options.some((option) => !option || option.length > 240) ||
        new Set(options.map((option) => option.toLocaleLowerCase())).size !== 4) continue;
    if (!normalizeSourceText(item.evidence) || !normalizedSource.includes(normalizeSourceText(item.evidence))) continue;
    questions.push({
      question: item.question.trim(),
      options,
      correctIndex: item.correctIndex,
      explanation: item.explanation.trim(),
      evidence: item.evidence.trim(),
    });
  }

  if (questions.length !== count) {
    const error = new Error(`Only ${questions.length} of ${count} questions passed the source-evidence checks. Try fewer questions or a wider page range.`);
    error.status = 422;
    throw error;
  }
  return questions;
}

export function validateSavedQuestions(questions, sourcePages) {
  if (!Array.isArray(questions) || !questions.length || questions.length > 20) return false;
  if (!Array.isArray(sourcePages) || !sourcePages.length) return false;
  return questions.every((item) => item && typeof item.question === 'string' &&
    typeof item.explanation === 'string' && typeof item.evidence === 'string' &&
    item.question.trim().length > 0 && item.question.trim().length <= 500 &&
    item.explanation.trim().length > 0 && item.explanation.trim().length <= 600 &&
    item.evidence.trim().length > 0 && item.evidence.trim().length <= 1200 &&
    Array.isArray(item.options) && item.options.length === 4 &&
    Number.isInteger(item.correctIndex) && item.correctIndex >= 0 && item.correctIndex <= 3 &&
    Number.isInteger(item.sourcePage) &&
    item.options.every((option) => typeof option === 'string' && option.trim() && option.trim().length <= 240) &&
    new Set(item.options.map((option) => option.trim().toLocaleLowerCase())).size === 4 &&
    sourcePages.some((page) => page.pageNumber === item.sourcePage &&
      normalizeSourceText(page.text).includes(normalizeSourceText(item.evidence))));
}
