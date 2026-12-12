import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import multer from 'multer';
import { clearSession, getSessionUser, requireUser, signIn, signUp } from './server/auth.js';
import { generateQuestions, validateSavedQuestions } from './server/ai.js';
import { inspectPdf, normalizeSourceText, recognizePdfPages } from './server/pdf-processing.js';
import { getSupabaseClients, supabaseIsConfigured } from './server/supabase.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_PAGES = 120;
const BUCKET = 'qm-private-pdfs';
const ROOT = path.dirname(fileURLToPath(import.meta.url));

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use('/api', (_request, response, next) => {
  response.set('Cache-Control', 'no-store');
  next();
});
app.use('/api', (request, response, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) return next();
  const origin = request.get('origin');
  if (origin) {
    let originHost;
    try {
      originHost = new URL(origin).host.toLowerCase();
    } catch {
      return response.status(403).json({ error: 'This request origin is not allowed.' });
    }
    if (originHost !== request.get('host')?.toLowerCase()) {
      return response.status(403).json({ error: 'This request origin is not allowed.' });
    }
  } else if (request.get('sec-fetch-site') === 'cross-site') {
    return response.status(403).json({ error: 'This request origin is not allowed.' });
  }
  return next();
});
app.use(express.json({ limit: '1mb' }));

const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false });
const uploadLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 12, standardHeaders: 'draft-8', legacyHeaders: false });
const generationLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false });
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (file.mimetype !== 'application/pdf') return callback(apiError('Upload a PDF file.', 415));
    callback(null, true);
  },
});

function asyncRoute(handler) {
  return (request, response, next) => Promise.resolve(handler(request, response, next)).catch(next);
}

function apiError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function cleanFilename(value) {
  const name = path.basename(String(value || 'chapter.pdf').replace(/[\\/]/g, '_'))
    .replace(/[^\p{L}\p{N}._ -]/gu, '')
    .trim()
    .slice(0, 120);
  return name.toLowerCase().endsWith('.pdf') ? name : `${name || 'chapter'}.pdf`;
}

function pageRange(body, pageCount) {
  const start = Number(body.pageStart);
  const end = Number(body.pageEnd);
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start || end > pageCount) {
    throw apiError(`Choose a page range from 1 to ${pageCount}.`);
  }
  return { start, end };
}

function requireAiSourceConfig() {
  if (!process.env.AI_API_KEY || !process.env.AI_MODEL) {
    throw apiError('AI generation is not configured. Set AI_API_KEY and AI_MODEL on the server.', 503);
  }
}

async function ownedDocument(userId, documentId) {
  const { service } = getSupabaseClients();
  const { data, error } = await service.from('qm_documents')
    .select('id,user_id,file_name,file_size,page_count,storage_path,page_text,created_at')
    .eq('id', documentId)
    .eq('user_id', userId)
    .single();
  if (error || !data) throw apiError('The requested PDF was not found.', 404);
  return { service, document: data };
}

async function documentTextForRange(service, document, start, end, language) {
  const pageText = Array.isArray(document.page_text) ? [...document.page_text] : [];
  const ocrPages = [];
  for (let pageNumber = start; pageNumber <= end; pageNumber++) {
    if ((pageText[pageNumber - 1] || '').trim().length < 40) ocrPages.push(pageNumber);
  }
  if (ocrPages.length) {
    const { data: file, error } = await service.storage.from(BUCKET).download(document.storage_path);
    if (error || !file) throw apiError('The stored PDF could not be opened for OCR.', 502);
    const buffer = Buffer.from(await file.arrayBuffer());
    const ocr = await recognizePdfPages(buffer, ocrPages, language);
    Object.entries(ocr).forEach(([index, text]) => { pageText[Number(index)] = text; });
    const saved = await service.from('qm_documents').update({ page_text: pageText })
      .eq('id', document.id).eq('user_id', document.user_id);
    if (saved.error) throw apiError('OCR completed, but extracted text could not be saved.', 500);
  }
  const pages = [];
  for (let pageNumber = start; pageNumber <= end; pageNumber++) {
    const text = (pageText[pageNumber - 1] || '').trim();
    if (text) pages.push({ pageNumber, text });
  }
  return { pages, pageText };
}

app.get('/api/health', (_request, response) => response.json({ ok: true }));
app.get('/api/config', (_request, response) => response.json({
  supabaseConfigured: supabaseIsConfigured(),
  aiConfigured: Boolean(process.env.AI_API_KEY && process.env.AI_MODEL),
  maxFileSize: MAX_FILE_SIZE,
  maxPages: MAX_PAGES,
}));

app.post('/api/auth/signup', authLimit, asyncRoute(signUp));
app.post('/api/auth/login', authLimit, asyncRoute(signIn));
app.post('/api/auth/logout', (_request, response) => {
  clearSession(response);
  response.status(204).end();
});
app.get('/api/auth/me', asyncRoute(async (request, response) => {
  const user = await getSessionUser(request, response);
  if (!user) return response.status(401).json({ error: 'You are not signed in.' });
  return response.json({ user: { id: user.id, email: user.email, name: user.user_metadata?.name || '' } });
}));

app.post('/api/documents', requireUser, uploadLimit, (request, response, next) => {
  upload.single('pdf')(request, response, (error) => error ? next(error) : next());
}, asyncRoute(async (request, response) => {
  const file = request.file;
  if (!file || file.buffer.subarray(0, 5).toString('ascii') !== '%PDF-') {
    throw apiError('This file does not appear to be a valid PDF.', 415);
  }

  let pageText;
  try {
    pageText = await inspectPdf(file.buffer, MAX_PAGES);
  } catch (error) {
    if (error.status) throw error;
    throw apiError('The PDF could not be read. It may be damaged, encrypted, or password protected.', 422);
  }
  if (!pageText.length) throw apiError('No pages were found in this PDF.', 422);

  const { service } = getSupabaseClients();
  const id = randomUUID();
  const fileName = cleanFilename(file.originalname);
  const storagePath = `${request.user.id}/${id}/${fileName}`;
  const uploaded = await service.storage.from(BUCKET).upload(storagePath, file.buffer, {
    contentType: 'application/pdf',
    upsert: false,
  });
  if (uploaded.error) throw apiError('The PDF could not be saved to private storage.', 502);

  const inserted = await service.from('qm_documents').insert({
    id,
    user_id: request.user.id,
    file_name: fileName,
    file_size: file.size,
    page_count: pageText.length,
    storage_path: storagePath,
    page_text: pageText,
    ocr_required: pageText.filter((text) => text.length < 40).length,
  }).select('id,file_name,file_size,page_count,ocr_required,created_at').single();

  if (inserted.error) {
    await service.storage.from(BUCKET).remove([storagePath]);
    throw apiError('The PDF was uploaded, but its document record could not be saved.', 500);
  }
  return response.status(201).json({ document: inserted.data });
}));

app.get('/api/documents', requireUser, asyncRoute(async (request, response) => {
  const { service } = getSupabaseClients();
  const { data, error } = await service.from('qm_documents')
    .select('id,file_name,file_size,page_count,ocr_required,created_at')
    .eq('user_id', request.user.id)
    .order('created_at', { ascending: false });
  if (error) throw apiError('Your uploaded PDFs could not be loaded.', 502);
  return response.json({ documents: data || [] });
}));

app.delete('/api/documents/:id', requireUser, asyncRoute(async (request, response) => {
  const { service, document } = await ownedDocument(request.user.id, request.params.id);
  const removed = await service.storage.from(BUCKET).remove([document.storage_path]);
  if (removed.error) throw apiError('The PDF could not be removed from private storage.', 502);
  const deleted = await service.from('qm_documents').delete().eq('id', document.id).eq('user_id', request.user.id);
  if (deleted.error) throw apiError('The PDF file was removed, but its record could not be deleted.', 500);
  return response.status(204).end();
}));

app.post('/api/documents/:id/generate', requireUser, generationLimit, asyncRoute(async (request, response) => {
  requireAiSourceConfig();
  const { service, document } = await ownedDocument(request.user.id, request.params.id);
  const { start, end } = pageRange(request.body || {}, document.page_count);
  const count = Number(request.body.count);
  const difficulty = request.body.difficulty;
  const language = request.body.language;
  const title = typeof request.body.title === 'string' ? request.body.title.trim().slice(0, 100) : '';
  if (!Number.isInteger(count) || count < 1 || count > 20) throw apiError('Choose between 1 and 20 questions.');

  const extracted = await documentTextForRange(service, document, start, end, language);
  const source = extracted.pages.map((page) => `[Page ${page.pageNumber}]\n${page.text}`).join('\n\n');
  if (source.length < 180) {
    throw apiError('This page range does not contain enough readable text. Try another range or a clearer PDF.', 422);
  }
  const questions = await generateQuestions({ source, count, difficulty, language });
  const withPages = questions.map((question) => ({
    ...question,
    sourcePage: extracted.pages.find((page) => normalizeSourceText(page.text).includes(normalizeSourceText(question.evidence)))?.pageNumber || start,
  }));
  return response.json({
    draft: {
      documentId: document.id,
      fileName: document.file_name,
      title: title || `${document.file_name.replace(/\.pdf$/i, '')} · pages ${start}–${end}`,
      pageStart: start,
      pageEnd: end,
      difficulty,
      language,
      questions: withPages,
    },
  });
}));

app.post('/api/quizzes', requireUser, asyncRoute(async (request, response) => {
  const body = request.body || {};
  const { service, document } = await ownedDocument(request.user.id, body.documentId);
  const { start, end } = pageRange({ pageStart: body.pageStart, pageEnd: body.pageEnd }, document.page_count);
  const difficulty = body.difficulty;
  const language = body.language;
  if (!['Easy', 'Medium', 'Hard'].includes(difficulty) || !['English', 'Hindi', 'Gujarati'].includes(language)) {
    throw apiError('Choose a supported difficulty and language.');
  }
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 100) : '';
  const sourcePages = (Array.isArray(document.page_text) ? document.page_text : [])
    .slice(start - 1, end)
    .map((text, index) => ({ pageNumber: start + index, text: text || '' }));
  if (!validateSavedQuestions(body.questions, sourcePages)) {
    throw apiError('The question draft failed source-evidence validation. Generate the questions again.', 422);
  }

  const { data, error } = await service.from('qm_quizzes').insert({
    user_id: request.user.id,
    document_id: document.id,
    title: title || `${document.file_name.replace(/\.pdf$/i, '')} · pages ${start}–${end}`,
    page_start: start,
    page_end: end,
    difficulty,
    language,
    questions: body.questions,
  }).select('id,title,document_id,page_start,page_end,difficulty,language,created_at').single();
  if (error) throw apiError('The generated quiz could not be saved.', 500);
  return response.status(201).json({ quiz: data });
}));

app.get('/api/quizzes', requireUser, asyncRoute(async (request, response) => {
  const { service } = getSupabaseClients();
  const { data, error } = await service.from('qm_quizzes')
    .select('id,title,document_id,page_start,page_end,difficulty,language,questions,created_at')
    .eq('user_id', request.user.id)
    .order('created_at', { ascending: false });
  if (error) throw apiError('Your generated quizzes could not be loaded.', 502);
  const quizzes = data || [];
  if (!quizzes.length) return response.json({ quizzes: [] });
  const ids = quizzes.map((quiz) => quiz.id);
  const attempts = await service.from('qm_quiz_attempts')
    .select('quiz_id,percentage,score,created_at')
    .eq('user_id', request.user.id)
    .in('quiz_id', ids)
    .order('created_at', { ascending: false });
  if (attempts.error) throw apiError('Quiz attempts could not be loaded.', 502);
  const best = new Map();
  for (const attempt of attempts.data || []) {
    const previous = best.get(attempt.quiz_id);
    if (!previous || attempt.percentage > previous.percentage) best.set(attempt.quiz_id, attempt);
  }
  return response.json({
    quizzes: quizzes.map(({ questions, ...quiz }) => ({
      ...quiz,
      questionCount: Array.isArray(questions) ? questions.length : 0,
      bestAttempt: best.get(quiz.id) || null,
    })),
  });
}));

app.get('/api/quizzes/:id', requireUser, asyncRoute(async (request, response) => {
  const { service } = getSupabaseClients();
  const { data, error } = await service.from('qm_quizzes')
    .select('id,title,document_id,page_start,page_end,difficulty,language,questions,created_at')
    .eq('id', request.params.id)
    .eq('user_id', request.user.id)
    .single();
  if (error || !data) throw apiError('The generated quiz was not found.', 404);
  return response.json({ quiz: data });
}));

app.delete('/api/quizzes/:id', requireUser, asyncRoute(async (request, response) => {
  const { service } = getSupabaseClients();
  const { error } = await service.from('qm_quizzes').delete()
    .eq('id', request.params.id).eq('user_id', request.user.id);
  if (error) throw apiError('The generated quiz could not be deleted.', 500);
  return response.status(204).end();
}));

app.post('/api/quizzes/:id/attempts', requireUser, asyncRoute(async (request, response) => {
  const { service } = getSupabaseClients();
  const { data: quiz, error } = await service.from('qm_quizzes')
    .select('id,questions')
    .eq('id', request.params.id).eq('user_id', request.user.id).single();
  if (error || !quiz || !Array.isArray(quiz.questions)) throw apiError('The generated quiz was not found.', 404);
  const answers = request.body?.answers;
  if (!Array.isArray(answers) || answers.length !== quiz.questions.length ||
      answers.some((answer) => answer !== null && (!Number.isInteger(answer) || answer < 0 || answer > 3))) {
    throw apiError('The submitted answers do not match this quiz.');
  }
  const review = quiz.questions.map((question, index) => ({
    question: question.question,
    options: question.options,
    correctIndex: question.correctIndex,
    selectedIndex: answers[index],
    explanation: question.explanation,
    evidence: question.evidence,
    sourcePage: question.sourcePage,
    correct: answers[index] === question.correctIndex,
  }));
  const correct = review.filter((item) => item.correct).length;
  const percentage = Math.round((correct / review.length) * 100);
  const inserted = await service.from('qm_quiz_attempts').insert({
    quiz_id: quiz.id,
    user_id: request.user.id,
    answers,
    correct_count: correct,
    total_count: review.length,
    percentage,
  }).select('id,correct_count,total_count,percentage,created_at').single();
  if (inserted.error) throw apiError('Your quiz score could not be saved.', 500);
  return response.status(201).json({ attempt: inserted.data, review });
}));

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(ROOT, 'dist'), { index: 'index.html' }));
  app.get(/.*/, (request, response, next) => {
    if (request.path.startsWith('/api/')) return next();
    return response.sendFile(path.join(ROOT, 'dist', 'index.html'));
  });
}

app.use((error, _request, response, _next) => {
  const status = Number(error.status || error.statusCode) || 500;
  if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
    return response.status(413).json({ error: 'PDFs must be 20 MB or smaller.' });
  }
  if (status >= 500) console.error('API request failed:', error.message);
  return response.status(status).json({
    error: status >= 500 && !error.status ? 'The server could not complete this request. Please try again.' : error.message,
  });
});

app.listen(PORT, () => {
  console.log(`QuizMaster API listening on http://127.0.0.1:${PORT}`);
});
