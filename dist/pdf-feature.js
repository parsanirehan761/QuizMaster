const QM_PDF_MAX_SIZE = 20 * 1024 * 1024;
const qmPdfDrafts = new Map();
let qmUploadedQuiz = null;
let qmUploadedAnswers = [];
let qmUploadedQuestion = 0;
let qmUploadedTimer = null;
let qmUploadedSubmitted = false;

function qmAttr(value) {
  return qmEscape(value).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function qmFileSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function qmSyncSecureNav(header) {
  fetch('/api/auth/me', { credentials: 'same-origin' }).then(async (response) => {
    if (!response.ok) return;
    const result = await response.json();
    const user = result.user || {};
    const name = user.name || user.email || 'Learner';
    const actions = header.querySelector('.nav-actions');
    if (!actions) return;
    actions.innerHTML = `<a href="pdfs.html" class="nav-user on" aria-label="Private account"><span class="avatar">${qmInitials(name)}</span><span>${qmEscape(name.split('@')[0].split(' ')[0])}</span></a><button class="btn btn-ghost btn-sm" type="button" data-secure-signout>Sign out</button>`;
    actions.querySelector('[data-secure-signout]').addEventListener('click', async () => {
      try {
        const logout = await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
        if (!logout.ok) throw new Error('You could not be signed out. Please try again.');
        window.location.reload();
      } catch (error) {
        qmToast(error.message, 'error');
      }
    });
  }).catch((error) => console.error('Secure account navigation could not be refreshed.', error));
}

async function qmPdfApi(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers: { ...(options.headers || {}) },
  });
  if (response.status === 204) return null;
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || 'The request could not be completed.');
  return payload;
}

async function qmRenderSecureAuth(root, isSignup) {
  let config;
  try {
    const response = await fetch('/api/config', { credentials: 'same-origin' });
    if (!response.ok) return qmRenderLocalAuth(root, isSignup);
    config = await response.json();
  } catch {
    return qmRenderLocalAuth(root, isSignup);
  }
  if (!config.supabaseConfigured) return qmRenderLocalAuth(root, isSignup);

  root.innerHTML = `<section class="auth-page container page-fade">
    <div class="auth-art"><span class="eyebrow">${ICONS.book} Private chapter library</span>
      <h1>${isSignup ? 'Build your own study archive.' : 'Welcome back to your library.'}</h1>
      <p>Save chapter PDFs and quizzes to your private account. Your documents are never listed publicly.</p>
      <div class="auth-facts"><span>${ICONS.check} Private, account-owned documents</span><span>${ICONS.check} Delete PDFs and quizzes anytime</span><span>${ICONS.check} Evidence quotes kept with every question</span></div>
    </div>
    <div class="card auth-card"><span class="eyebrow">${ICONS.user} Secure account</span><h2>${isSignup ? 'Create your account' : 'Sign in securely'}</h2>
      <p>${isSignup ? 'Use an email and a strong password to protect your uploaded chapters.' : 'Your saved PDFs and quiz scores are linked to your account.'}</p>
      <form id="secureAuthForm">
        ${isSignup ? `<div class="field"><label for="secureName">Your name</label><input id="secureName" name="name" type="text" maxlength="60" required autocomplete="name" placeholder="Alex Morgan" /></div>` : ''}
        <div class="field"><label for="secureEmail">Email address</label><input id="secureEmail" name="email" type="email" maxlength="254" required autocomplete="email" placeholder="you@example.com" /></div>
        <div class="field"><label for="securePassword">Password</label><input id="securePassword" name="password" type="password" minlength="${isSignup ? 10 : 1}" maxlength="128" required autocomplete="${isSignup ? 'new-password' : 'current-password'}" placeholder="${isSignup ? 'At least 10 characters' : 'Your password'}" /></div>
        <button class="btn btn-primary btn-block" type="submit">${isSignup ? 'Create secure account' : 'Sign in'} ${ICONS.arrowRight}</button>
      </form>
      <p class="auth-switch">${isSignup ? 'Already have an account?' : 'New here?'} <a href="${isSignup ? 'login.html' : 'signup.html'}">${isSignup ? 'Sign in' : 'Create an account'}</a></p>
      <p class="auth-disclaimer">Account authentication is provided by Supabase. Passwords are never stored by this app.</p>
    </div>
  </section>`;
  qmRenderChrome('');
  document.getElementById('secureAuthForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = event.currentTarget.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const body = {
        email: document.getElementById('secureEmail').value.trim(),
        password: document.getElementById('securePassword').value,
      };
      let endpoint = '/api/auth/login';
      if (isSignup) {
        body.name = document.getElementById('secureName').value.trim();
        endpoint = '/api/auth/signup';
      }
      const result = await qmPdfApi(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (result.requiresEmailConfirmation) {
        qmToast('Check your email to confirm your new account, then sign in.', 'info');
        button.disabled = false;
        return;
      }
      window.location.href = new URLSearchParams(location.search).get('next') === 'pdfs.html' ? 'pdfs.html' : 'dashboard.html';
    } catch (error) {
      qmToast(error.message, 'error');
      button.disabled = false;
    }
  });
}

function qmRenderPdfLibrary(root) {
  root.innerHTML = `${qmPageIntro(`${ICONS.book} Your study library`, 'Turn chapters into challenges', 'Upload a chapter, choose the pages and level, then keep every source-grounded quiz in your private library.')}
    <section class="container pdf-feature-wrap" id="pdfFeatureRoot"><div class="pdf-loading card"><span class="pdf-spinner"></span><span>Checking your private library…</span></div></section>`;
  qmRenderChrome('pdfs');
  qmLoadPdfLibrary();
}

async function qmLoadPdfLibrary() {
  const root = document.getElementById('pdfFeatureRoot');
  if (!root) return;
  let config;
  try {
    const response = await fetch('/api/config', { credentials: 'same-origin' });
    if (!response.ok) throw new Error('The PDF service is currently unavailable.');
    config = await response.json();
  } catch (error) {
    root.innerHTML = `<div class="pdf-notice pdf-error card"><span class="pdf-notice-icon">${ICONS.x}</span><div><h2>Private PDF service unavailable</h2><p>${qmEscape(error.message)} Start the API server and configure Supabase before uploading documents.</p></div></div>`;
    return;
  }

  if (!config.supabaseConfigured) {
    root.innerHTML = `<div class="pdf-notice card"><span class="pdf-notice-icon">${ICONS.user}</span><div><h2>Secure storage needs setup</h2><p>Connect Supabase authentication, database, and a private storage bucket on the server before PDF uploads are enabled. The browser-only profile is not used to protect documents.</p><a class="btn btn-ghost btn-sm" href="signup.html">Account options</a></div></div>`;
    return;
  }

  try {
    await qmPdfApi('/api/auth/me');
  } catch {
    root.innerHTML = `<div class="pdf-signin card"><div class="pdf-signin-art">${ICONS.book}<span>Chapter<br />to quiz</span></div><div><span class="eyebrow">A quieter way to study</span><h2>Your PDFs, your private library.</h2><p>Sign in to upload chapters and build quizzes that stay attached to your account.</p><div class="review-actions"><a class="btn btn-primary" href="login.html?next=pdfs.html">Sign in</a><a class="btn btn-ghost" href="signup.html?next=pdfs.html">Create account</a></div></div></div>`;
    return;
  }

  root.innerHTML = `<div class="pdf-library-toolbar"><div><span class="eyebrow">${ICONS.lock || ICONS.user} Private account space</span><p>Your files and quizzes are visible only to your signed-in account.</p></div><button class="btn btn-ghost btn-sm" id="pdfSignOut">Sign out</button></div>
    ${config.aiConfigured ? '' : `<div class="pdf-notice pdf-warning"><span class="pdf-notice-icon">${ICONS.zap}</span><div><h2>AI provider needs configuration</h2><p>Uploads are available, but question generation requires server-side <code>AI_API_KEY</code> and <code>AI_MODEL</code> settings. No sample questions will be shown as generated content.</p></div></div>`}
    <section class="pdf-upload-panel card">
      <div class="pdf-upload-copy"><span class="eyebrow">${ICONS.rocket} Start with a chapter</span><h2>Drop in your study material.</h2><p>PDF only · Up to ${Math.round((config.maxFileSize || QM_PDF_MAX_SIZE) / 1024 / 1024)} MB · ${config.maxPages || 120} pages max</p></div>
      <form id="pdfUploadForm" class="pdf-upload-form">
        <label id="pdfDropZone" class="pdf-drop-zone" for="pdfFileInput">
          <input id="pdfFileInput" type="file" accept="application/pdf,.pdf" />
          <span class="pdf-upload-illustration">${ICONS.book}<i>${ICONS.arrowUp || ICONS.arrowRight}</i></span>
          <strong>Drop a chapter PDF here</strong><span>or <u>browse files</u> on your device</span>
          <small>Your PDF stays private to your account.</small>
        </label>
        <div id="pdfSelectedFile" class="pdf-selected-file" hidden></div>
        <div class="pdf-upload-progress" id="pdfUploadProgress" hidden><div class="progress-track"><div class="progress-fill" id="pdfUploadProgressFill"></div></div><span id="pdfUploadProgressLabel">Preparing secure upload…</span></div>
        <button class="btn btn-primary btn-block" id="pdfUploadButton" type="submit" disabled>${ICONS.share} Upload chapter PDF</button>
        <p class="pdf-form-error" id="pdfUploadError" role="alert"></p>
      </form>
    </section>
    <section class="pdf-collections">
      <div class="pdf-section-head"><div><span class="eyebrow">${ICONS.book} Chapter shelf</span><h2>My uploaded PDFs</h2></div><span id="pdfDocumentCount" class="muted-copy"></span></div>
      <div class="pdf-document-list" id="pdfDocumentList"><div class="pdf-loading card"><span class="pdf-spinner"></span><span>Loading your documents…</span></div></div>
    </section>
    <section class="pdf-collections">
      <div class="pdf-section-head"><div><span class="eyebrow">${ICONS.trophy} Saved practice</span><h2>Generated quizzes</h2></div><span id="pdfQuizCount" class="muted-copy"></span></div>
      <div class="pdf-quiz-list" id="pdfQuizList"></div>
    </section>
    <p class="pdf-ai-disclosure">AI processing sends only the selected page text to the configured AI provider. Avoid uploading material you do not have permission to process. Every generated question includes a source quote; review the preview before saving.</p>`;
  document.getElementById('pdfSignOut').addEventListener('click', async () => {
    try { await qmPdfApi('/api/auth/logout', { method: 'POST' }); }
    catch (error) { qmToast(error.message, 'error'); return; }
    qmLoadPdfLibrary();
  });
  qmBindPdfUpload(config.maxFileSize || QM_PDF_MAX_SIZE);
  await qmRefreshPdfCollections();
}

function qmBindPdfUpload(maxFileSize) {
  const form = document.getElementById('pdfUploadForm');
  const input = document.getElementById('pdfFileInput');
  const zone = document.getElementById('pdfDropZone');
  let selected = null;
  const setFile = (file) => {
    const error = document.getElementById('pdfUploadError');
    error.textContent = '';
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      error.textContent = 'Choose a PDF file.';
      return;
    }
    if (file.size > maxFileSize) {
      error.textContent = `This file is larger than ${qmFileSize(maxFileSize)}. Choose a smaller PDF.`;
      return;
    }
    selected = file;
    const panel = document.getElementById('pdfSelectedFile');
    panel.hidden = false;
    panel.innerHTML = `<span class="pdf-file-mark">${ICONS.book}</span><span><strong>${qmEscape(file.name)}</strong><small>${qmFileSize(file.size)}</small></span><button type="button" class="icon-button" id="removeSelectedPdf" aria-label="Remove selected PDF">${ICONS.x}</button>`;
    document.getElementById('pdfUploadButton').disabled = false;
    document.getElementById('removeSelectedPdf').addEventListener('click', (event) => {
      event.preventDefault();
      selected = null;
      input.value = '';
      panel.hidden = true;
      document.getElementById('pdfUploadButton').disabled = true;
    });
  };
  input.addEventListener('change', () => setFile(input.files[0]));
  zone.addEventListener('dragover', (event) => { event.preventDefault(); zone.classList.add('dragging'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('dragging'));
  zone.addEventListener('drop', (event) => {
    event.preventDefault();
    zone.classList.remove('dragging');
    setFile(event.dataTransfer.files[0]);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (selected) qmUploadPdf(selected);
  });
}

function qmUploadPdf(file) {
  const button = document.getElementById('pdfUploadButton');
  const progress = document.getElementById('pdfUploadProgress');
  const fill = document.getElementById('pdfUploadProgressFill');
  const label = document.getElementById('pdfUploadProgressLabel');
  const error = document.getElementById('pdfUploadError');
  const zone = document.getElementById('pdfDropZone');
  const data = new FormData();
  data.append('pdf', file);
  button.disabled = true;
  progress.hidden = false;
  zone.classList.add('is-uploading');
  error.textContent = '';

  const xhr = new XMLHttpRequest();
  xhr.open('POST', '/api/documents');
  xhr.withCredentials = true;
  xhr.upload.addEventListener('progress', (event) => {
    if (!event.lengthComputable) return;
    const percent = Math.round((event.loaded / event.total) * 100);
    fill.style.width = `${percent}%`;
    label.textContent = percent < 100 ? `Uploading privately… ${percent}%` : 'Reading PDF pages…';
  });
  xhr.addEventListener('load', async () => {
    let result;
    try { result = JSON.parse(xhr.responseText); }
    catch { result = { error: 'The server returned an unreadable response.' }; }
    if (xhr.status < 200 || xhr.status >= 300) {
      error.textContent = result.error || 'The PDF upload failed. Try again.';
      button.disabled = false;
      progress.hidden = true;
      zone.classList.remove('is-uploading');
      return;
    }
    fill.style.width = '100%';
    label.textContent = `Read ${result.document.page_count} pages`;
    qmToast(`${result.document.file_name} is ready for question generation.`, 'success');
    window.setTimeout(async () => {
      await qmRefreshPdfCollections();
      const panel = document.getElementById('pdfSelectedFile');
      if (panel) panel.hidden = true;
      const input = document.getElementById('pdfFileInput');
      if (input) input.value = '';
      progress.hidden = true;
      fill.style.width = '0%';
      zone.classList.remove('is-uploading');
    }, 650);
  });
  xhr.addEventListener('error', () => {
    error.textContent = 'The upload connection failed. Check your connection and try again.';
    button.disabled = false;
    progress.hidden = true;
    zone.classList.remove('is-uploading');
  });
  xhr.send(data);
}

async function qmRefreshPdfCollections() {
  const docsRoot = document.getElementById('pdfDocumentList');
  const quizzesRoot = document.getElementById('pdfQuizList');
  if (!docsRoot || !quizzesRoot) return;
  try {
    const [documentsResult, quizzesResult] = await Promise.all([
      qmPdfApi('/api/documents'),
      qmPdfApi('/api/quizzes'),
    ]);
    document.getElementById('pdfDocumentCount').textContent = `${documentsResult.documents.length} ${documentsResult.documents.length === 1 ? 'PDF' : 'PDFs'}`;
    document.getElementById('pdfQuizCount').textContent = `${quizzesResult.quizzes.length} ${quizzesResult.quizzes.length === 1 ? 'quiz' : 'quizzes'}`;
    qmRenderPdfDocuments(docsRoot, documentsResult.documents);
    qmRenderPdfQuizzes(quizzesRoot, quizzesResult.quizzes);
  } catch (error) {
    docsRoot.innerHTML = `<div class="pdf-notice pdf-error card"><span class="pdf-notice-icon">${ICONS.x}</span><div><h2>Your library could not be loaded</h2><p>${qmEscape(error.message)}</p><button class="btn btn-ghost btn-sm" id="retryPdfLoad">Try again</button></div></div>`;
    const retry = document.getElementById('retryPdfLoad');
    if (retry) retry.addEventListener('click', qmRefreshPdfCollections);
  }
}

function qmRenderPdfDocuments(root, documents) {
  if (!documents.length) {
    root.innerHTML = `<div class="pdf-empty card"><span class="pdf-empty-illustration">${ICONS.book}</span><h3>Your chapter shelf is ready.</h3><p>Upload a PDF above. You can create separate chapter quizzes from different page ranges in the same file.</p></div>`;
    return;
  }
  root.innerHTML = documents.map((document) => `<article class="pdf-document-card card" id="pdf-doc-${qmAttr(document.id)}">
    <div class="pdf-doc-head"><span class="pdf-doc-icon">${ICONS.book}</span><div><h3>${qmEscape(document.file_name)}</h3><p>${qmFileSize(document.file_size)} <span>·</span> ${document.page_count} ${document.page_count === 1 ? 'page' : 'pages'} <span>·</span> added ${qmDate(document.created_at)}</p></div>
      <button class="icon-button danger-icon" data-delete-document="${qmAttr(document.id)}" aria-label="Delete ${qmAttr(document.file_name)}">${ICONS.x}</button></div>
    <form class="pdf-generate-form" data-generate-form="${qmAttr(document.id)}">
      <div class="pdf-form-heading"><span class="eyebrow">${ICONS.zap} New chapter quiz</span><p>Select the chapter title and exact page range.</p></div>
      <div class="pdf-config-grid">
        <label class="field pdf-title-field"><span>Chapter or section name</span><input name="title" type="text" maxlength="100" placeholder="e.g. Cell structure" required /></label>
        <label class="field"><span>From page</span><input name="pageStart" type="number" min="1" max="${document.page_count}" value="1" required /></label>
        <label class="field"><span>To page</span><input name="pageEnd" type="number" min="1" max="${document.page_count}" value="${document.page_count}" required /></label>
        <label class="field"><span>Questions</span><input name="count" type="number" min="1" max="20" value="8" required /></label>
        <label class="field"><span>Difficulty</span><select name="difficulty"><option>Easy</option><option selected>Medium</option><option>Hard</option></select></label>
        <label class="field"><span>Language</span><select name="language"><option>English</option><option>Hindi</option><option>Gujarati</option></select></label>
      </div>
      <div class="pdf-generate-actions"><button class="btn btn-primary btn-sm" type="submit">${ICONS.zap} Generate questions</button><span class="pdf-generate-status" aria-live="polite"></span></div>
    </form>
    <div class="pdf-draft" data-draft="${qmAttr(document.id)}"></div>
  </article>`).join('');

  root.querySelectorAll('[data-delete-document]').forEach((button) => {
    button.addEventListener('click', () => qmConfirm('Delete this PDF and its quizzes?', 'The document and every quiz generated from it will be permanently removed from your private account.', async () => {
      button.disabled = true;
      try {
        await qmPdfApi(`/api/documents/${encodeURIComponent(button.dataset.deleteDocument)}`, { method: 'DELETE' });
        qmPdfDrafts.delete(button.dataset.deleteDocument);
        qmToast('PDF and related quizzes deleted.', 'success');
        await qmRefreshPdfCollections();
      } catch (error) {
        button.disabled = false;
        qmToast(error.message, 'error');
      }
    }));
  });
  root.querySelectorAll('[data-generate-form]').forEach((form) => {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      qmGeneratePdfQuestions(form);
    });
  });
  for (const [documentId, draft] of qmPdfDrafts) {
    const container = root.querySelector(`[data-draft="${CSS.escape(documentId)}"]`);
    if (container) qmRenderDraft(container, documentId, draft);
  }
}

function qmRenderPdfQuizzes(root, quizzes) {
  if (!quizzes.length) {
    root.innerHTML = `<div class="pdf-quiz-empty"><p>No saved quizzes yet. Generate questions from a chapter and save your first quiz.</p></div>`;
    return;
  }
  root.innerHTML = quizzes.map((quiz) => `<article class="pdf-quiz-card card">
    <div class="pdf-quiz-mark">${ICONS.award}</div><div class="pdf-quiz-info"><span class="chip ${qmDifficultyChip(quiz.difficulty)}">${qmEscape(quiz.difficulty)}</span><h3>${qmEscape(quiz.title)}</h3>
      <p>${quiz.questionCount} questions · pages ${quiz.page_start}–${quiz.page_end} · ${qmEscape(quiz.language)} · ${qmDate(quiz.created_at)}</p>
      <div class="pdf-quiz-score">${quiz.bestAttempt ? `Personal best <strong>${quiz.bestAttempt.percentage}%</strong>` : 'Not attempted yet'}</div></div>
    <div class="pdf-quiz-actions"><a class="btn btn-primary btn-sm" href="quiz.html?uploaded=${encodeURIComponent(quiz.id)}">${ICONS.play} Play</a>
      <button class="btn btn-ghost btn-sm" data-regenerate-quiz="${qmAttr(quiz.document_id)}" data-start="${quiz.page_start}" data-end="${quiz.page_end}" data-title="${qmAttr(quiz.title)}">${ICONS.refresh} Regenerate</button>
      <button class="icon-button danger-icon" data-delete-quiz="${qmAttr(quiz.id)}" aria-label="Delete quiz ${qmAttr(quiz.title)}">${ICONS.x}</button></div>
  </article>`).join('');

  root.querySelectorAll('[data-delete-quiz]').forEach((button) => {
    button.addEventListener('click', () => qmConfirm('Delete this quiz?', 'This removes the generated questions and saved attempts for this quiz.', async () => {
      button.disabled = true;
      try {
        await qmPdfApi(`/api/quizzes/${encodeURIComponent(button.dataset.deleteQuiz)}`, { method: 'DELETE' });
        qmToast('Quiz deleted.', 'success');
        await qmRefreshPdfCollections();
      } catch (error) {
        button.disabled = false;
        qmToast(error.message, 'error');
      }
    }));
  });
  root.querySelectorAll('[data-regenerate-quiz]').forEach((button) => {
    button.addEventListener('click', () => {
      const form = document.querySelector(`[data-generate-form="${CSS.escape(button.dataset.regenerateQuiz)}"]`);
      if (!form) return;
      form.elements.pageStart.value = button.dataset.start;
      form.elements.pageEnd.value = button.dataset.end;
      form.elements.title.value = button.dataset.title;
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      form.requestSubmit();
    });
  });
}

async function qmGeneratePdfQuestions(form) {
  const documentId = form.dataset.generateForm;
  const button = form.querySelector('button[type="submit"]');
  const status = form.querySelector('.pdf-generate-status');
  const draftPanel = document.querySelector(`[data-draft="${CSS.escape(documentId)}"]`);
  const data = Object.fromEntries(new FormData(form).entries());
  button.disabled = true;
  button.innerHTML = `<span class="pdf-spinner pdf-spinner-small"></span> Reading chapter`;
  status.textContent = 'Checking source pages and preparing the question set…';
  draftPanel.innerHTML = `<div class="pdf-processing card"><span class="pdf-spinner"></span><div><strong>Working through your chapter</strong><p>Extracting key ideas and checking every question against source text. Scanned pages may take longer.</p></div></div>`;
  try {
    const result = await qmPdfApi(`/api/documents/${encodeURIComponent(documentId)}/generate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: data.title,
        pageStart: Number(data.pageStart),
        pageEnd: Number(data.pageEnd),
        count: Number(data.count),
        difficulty: data.difficulty,
        language: data.language,
      }),
    });
    qmPdfDrafts.set(documentId, result.draft);
    qmRenderDraft(draftPanel, documentId, result.draft);
    status.textContent = `${result.draft.questions.length} questions are ready to review.`;
  } catch (error) {
    draftPanel.innerHTML = `<div class="pdf-notice pdf-error card"><span class="pdf-notice-icon">${ICONS.x}</span><div><h3>Questions were not generated</h3><p>${qmEscape(error.message)}</p></div></div>`;
    status.textContent = 'Please review the page range and try again.';
  } finally {
    button.disabled = false;
    button.innerHTML = `${ICONS.refresh} Generate / regenerate`;
  }
}

function qmRenderDraft(root, documentId, draft) {
  root.innerHTML = `<section class="pdf-preview">
    <div class="pdf-preview-head"><div><span class="eyebrow">${ICONS.check} Evidence checked</span><h3>Preview before saving</h3><p>${draft.questions.length} ${qmEscape(draft.difficulty)} questions · ${qmEscape(draft.language)} · pages ${draft.pageStart}–${draft.pageEnd}</p></div>
      <button class="btn btn-ghost btn-sm" data-regenerate-draft="${qmAttr(documentId)}">${ICONS.refresh} Regenerate</button></div>
    <label class="field pdf-preview-title"><span>Quiz name</span><input data-draft-title value="${qmAttr(draft.title)}" maxlength="100" /></label>
    <div class="pdf-question-preview">${draft.questions.map((question, index) => `<article class="pdf-question-card card" data-question-card="${index}">
      <div class="pdf-question-head"><span class="pdf-question-number">0${index + 1}</span><button type="button" class="icon-button danger-icon" data-delete-question="${index}" aria-label="Delete question ${index + 1}">${ICONS.x}</button></div>
      <label class="field"><span>Question</span><textarea data-question="${index}" rows="2" maxlength="500">${qmEscape(question.question)}</textarea></label>
      <div class="pdf-option-edit-grid">${question.options.map((option, optionIndex) => `<label class="field"><span>Option ${String.fromCharCode(65 + optionIndex)}</span><input data-option="${index}-${optionIndex}" value="${qmAttr(option)}" maxlength="240" /></label>`).join('')}</div>
      <label class="field"><span>Correct answer</span><select data-correct="${index}">${question.options.map((option, optionIndex) => `<option value="${optionIndex}" ${optionIndex === question.correctIndex ? 'selected' : ''}>${String.fromCharCode(65 + optionIndex)} · ${qmEscape(option)}</option>`).join('')}</select></label>
      <label class="field"><span>Explanation</span><textarea data-explanation="${index}" rows="2" maxlength="600">${qmEscape(question.explanation)}</textarea></label>
      <blockquote class="pdf-evidence"><span>${ICONS.book} Source · page ${question.sourcePage}</span><p>“${qmEscape(question.evidence)}”</p></blockquote>
    </article>`).join('')}</div>
    <div class="pdf-save-row"><span>${draft.questions.length} editable questions</span><button class="btn btn-primary" data-save-draft="${qmAttr(documentId)}">${ICONS.check} Save chapter quiz</button></div>
    <p class="pdf-form-error" data-draft-error role="alert"></p>
  </section>`;

  root.querySelectorAll('[data-option]').forEach((input) => input.addEventListener('input', () => {
    const [questionIndex, optionIndex] = input.dataset.option.split('-').map(Number);
    draft.questions[questionIndex].options[optionIndex] = input.value;
    const correct = root.querySelector(`[data-correct="${questionIndex}"]`);
    correct.options[optionIndex].textContent = `${String.fromCharCode(65 + optionIndex)} · ${input.value}`;
  }));
  root.querySelectorAll('[data-question]').forEach((input) => input.addEventListener('input', () => {
    draft.questions[Number(input.dataset.question)].question = input.value;
  }));
  root.querySelectorAll('[data-correct]').forEach((input) => input.addEventListener('change', () => {
    draft.questions[Number(input.dataset.correct)].correctIndex = Number(input.value);
  }));
  root.querySelectorAll('[data-explanation]').forEach((input) => input.addEventListener('input', () => {
    draft.questions[Number(input.dataset.explanation)].explanation = input.value;
  }));
  root.querySelectorAll('[data-delete-question]').forEach((button) => button.addEventListener('click', () => {
    draft.questions.splice(Number(button.dataset.deleteQuestion), 1);
    qmRenderDraft(root, documentId, draft);
  }));
  const regenerate = root.querySelector('[data-regenerate-draft]');
  regenerate.addEventListener('click', () => {
    const form = document.querySelector(`[data-generate-form="${CSS.escape(documentId)}"]`);
    if (form) form.requestSubmit();
  });
  root.querySelector('[data-save-draft]').addEventListener('click', () => qmSaveDraft(root, documentId, draft));
}

async function qmSaveDraft(root, documentId, draft) {
  const saveButton = root.querySelector('[data-save-draft]');
  const errorMessage = root.querySelector('[data-draft-error]');
  const title = root.querySelector('[data-draft-title]').value.trim();
  if (!draft.questions.length || draft.questions.some((question) => !question.question.trim() || question.options.some((option) => !option.trim()))) {
    errorMessage.textContent = 'Keep at least one complete question with four answer options.';
    return;
  }
  saveButton.disabled = true;
  saveButton.textContent = 'Saving private quiz…';
  errorMessage.textContent = '';
  try {
    await qmPdfApi('/api/quizzes', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        documentId,
        title,
        pageStart: draft.pageStart,
        pageEnd: draft.pageEnd,
        difficulty: draft.difficulty,
        language: draft.language,
        questions: draft.questions,
      }),
    });
    qmPdfDrafts.delete(documentId);
    qmToast('Chapter quiz saved to your private library.', 'success');
    await qmRefreshPdfCollections();
  } catch (error) {
    errorMessage.textContent = error.message;
    saveButton.disabled = false;
    saveButton.innerHTML = `${ICONS.check} Save chapter quiz`;
  }
}

function qmStartUploadedQuiz(quizId) {
  const root = document.getElementById('quizRoot');
  root.innerHTML = `<div class="container section"><div class="pdf-loading card"><span class="pdf-spinner"></span><span>Opening your saved chapter quiz…</span></div></div>`;
  qmLoadUploadedQuiz(quizId);
}

async function qmLoadUploadedQuiz(quizId) {
  try {
    const result = await qmPdfApi(`/api/quizzes/${encodeURIComponent(quizId)}`);
    qmUploadedQuiz = result.quiz;
    qmUploadedAnswers = new Array(qmUploadedQuiz.questions.length).fill(null);
    qmUploadedQuestion = 0;
    qmUploadedSubmitted = false;
    document.title = `${qmUploadedQuiz.title} — QuizMaster`;
    qmRenderUploadedQuiz();
  } catch (error) {
    document.getElementById('quizRoot').innerHTML = `<div class="container section"><div class="pdf-notice pdf-error card"><span class="pdf-notice-icon">${ICONS.x}</span><div><h2>Quiz unavailable</h2><p>${qmEscape(error.message)}</p><a href="pdfs.html" class="btn btn-ghost btn-sm">Back to My PDFs</a></div></div></div>`;
  }
}

function qmRenderUploadedQuiz() {
  const root = document.getElementById('quizRoot');
  const total = qmUploadedQuiz.questions.length;
  root.innerHTML = `<div class="quiz-wrap container">
    <div class="quiz-top card"><div class="quiz-top-info"><span class="chip chip-neutral">${ICONS.book} ${qmEscape(qmUploadedQuiz.title)}</span><span class="chip ${qmDifficultyChip(qmUploadedQuiz.difficulty)}">${qmEscape(qmUploadedQuiz.difficulty)}</span></div><div class="timer">${ICONS.clock}<span id="uploadedTimer">--:--</span></div></div>
    <p class="quiz-count-note">Private chapter quiz · ${total} questions</p>
    <div class="quiz-layout"><div class="quiz-main"><div class="card quiz-card" id="uploadedQuestionCard"></div><div class="quiz-nav">
      <button class="btn btn-ghost" id="uploadedPrevious">${ICONS.arrowLeft} Previous</button><button class="btn btn-primary" id="uploadedNext">Next ${ICONS.arrowRight}</button></div></div>
      <aside class="quiz-side card"><h3>Questions</h3><div class="q-dots" id="uploadedDots"></div><div class="side-legend"><span><i class="dot answered"></i> Answered</span><span><i class="dot"></i> Unanswered</span></div>
      <button class="btn btn-primary btn-block" id="uploadedSubmit">${ICONS.check} Submit quiz</button><a class="btn btn-ghost btn-block" href="pdfs.html">Exit quiz</a></aside></div>
    </div>`;
  document.getElementById('uploadedPrevious').addEventListener('click', () => qmShowUploadedQuestion(qmUploadedQuestion - 1));
  document.getElementById('uploadedNext').addEventListener('click', () => {
    if (qmUploadedQuestion === total - 1) qmSubmitUploadedQuiz(false);
    else qmShowUploadedQuestion(qmUploadedQuestion + 1);
  });
  document.getElementById('uploadedSubmit').addEventListener('click', () => qmSubmitUploadedQuiz(false));
  qmShowUploadedQuestion(0);
  const duration = (DIFFICULTIES.find((difficulty) => difficulty.id === qmUploadedQuiz.difficulty) || DIFFICULTIES[1]).time;
  qmUploadedTimer = createTimer((remaining) => {
    const text = document.getElementById('uploadedTimer');
    if (text) text.textContent = formatTime(remaining);
  }, () => qmSubmitUploadedQuiz(true));
  qmUploadedTimer.start(duration);
}

function qmShowUploadedQuestion(index) {
  if (!qmUploadedQuiz || index < 0 || index >= qmUploadedQuiz.questions.length) return;
  qmUploadedQuestion = index;
  const question = qmUploadedQuiz.questions[index];
  const card = document.getElementById('uploadedQuestionCard');
  card.innerHTML = `<div class="quiz-qhead"><span class="q-count">Question ${index + 1} <em>of ${qmUploadedQuiz.questions.length}</em></span><span class="chip chip-neutral">From page ${question.sourcePage}</span></div>
    <div class="progress-track" role="progressbar" aria-valuenow="${index + 1}" aria-valuemin="1" aria-valuemax="${qmUploadedQuiz.questions.length}"><div class="progress-fill" style="width:${((index + 1) / qmUploadedQuiz.questions.length) * 100}%"></div></div>
    <p class="answer-progress">${qmUploadedAnswers.filter((answer) => answer !== null).length}/${qmUploadedQuiz.questions.length} answered</p>
    <h2 class="quiz-qtext">${qmEscape(question.question)}</h2><div class="answers" role="radiogroup" aria-label="Answer options">${question.options.map((option, optionIndex) => `<button type="button" class="answer-opt ${qmUploadedAnswers[index] === optionIndex ? 'selected' : ''}" role="radio" aria-checked="${qmUploadedAnswers[index] === optionIndex}"><span class="opt-key">${String.fromCharCode(65 + optionIndex)}</span><span class="opt-text">${qmEscape(option)}</span></button>`).join('')}</div>`;
  card.querySelectorAll('.answer-opt').forEach((button, optionIndex) => button.addEventListener('click', () => {
    qmUploadedAnswers[index] = optionIndex;
    qmShowUploadedQuestion(index);
  }));
  document.getElementById('uploadedPrevious').disabled = index === 0;
  document.getElementById('uploadedNext').innerHTML = index === qmUploadedQuiz.questions.length - 1 ? `Review &amp; finish ${ICONS.check}` : `Next ${ICONS.arrowRight}`;
  const dots = document.getElementById('uploadedDots');
  dots.innerHTML = qmUploadedQuiz.questions.map((_, dotIndex) => `<button type="button" class="q-dot ${qmUploadedAnswers[dotIndex] !== null ? 'answered' : ''} ${dotIndex === index ? 'current' : ''}" aria-label="Go to question ${dotIndex + 1}${qmUploadedAnswers[dotIndex] !== null ? ' (answered)' : ''}" aria-current="${dotIndex === index ? 'step' : 'false'}">${dotIndex + 1}</button>`).join('');
  dots.querySelectorAll('.q-dot').forEach((button, dotIndex) => button.addEventListener('click', () => qmShowUploadedQuestion(dotIndex)));
}

function qmSubmitUploadedQuiz(autoSubmit) {
  if (qmUploadedSubmitted) return;
  const submit = async () => {
    if (qmUploadedSubmitted) return;
    qmUploadedSubmitted = true;
    if (qmUploadedTimer) qmUploadedTimer.stopTimer();
    const button = document.getElementById('uploadedSubmit');
    if (button) button.disabled = true;
    try {
      const result = await qmPdfApi(`/api/quizzes/${encodeURIComponent(qmUploadedQuiz.id)}/attempts`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ answers: qmUploadedAnswers }),
      });
      qmRenderUploadedResult(result);
    } catch (error) {
      qmUploadedSubmitted = false;
      if (button) button.disabled = false;
      qmToast(error.message, 'error');
    }
  };
  if (autoSubmit) return submit();
  const unanswered = qmUploadedAnswers.filter((answer) => answer === null).length;
  qmConfirm('Submit this chapter quiz?', unanswered ? `${unanswered} unanswered question${unanswered === 1 ? ' will' : 's will'} receive no points.` : 'Review your choices before saving this attempt.', submit);
}

function qmRenderUploadedResult(result) {
  const correct = result.attempt.correct_count;
  const total = result.attempt.total_count;
  document.getElementById('quizRoot').innerHTML = `<section class="container results-page page-fade">
    <div class="results-hero card"><span class="eyebrow">${ICONS.award} Chapter quiz complete</span>
      <div class="result-score-ring" style="--score:${result.attempt.percentage}%"><div><strong>${result.attempt.percentage}%</strong><span>overall score</span></div></div>
      <h1>${correct === total ? 'Brilliant work!' : 'Keep building on this.'}</h1><p>${qmEscape(qmUploadedQuiz.title)}</p>
      <div class="result-metrics"><div><strong>${correct}<small>/${total}</small></strong><span>correct</span></div><div><strong>${total - correct}</strong><span>to review</span></div></div>
      <div class="review-actions"><a class="btn btn-primary" href="quiz.html?uploaded=${encodeURIComponent(qmUploadedQuiz.id)}">${ICONS.refresh} Try again</a><a class="btn btn-ghost" href="pdfs.html">${ICONS.book} My PDFs</a></div>
    </div><div class="review-header"><div><span class="eyebrow">${ICONS.book} Chapter evidence</span><h2>Answer review</h2></div></div>
    <div class="review-list">${result.review.map((item, index) => `<article class="card review-item ${item.correct ? 'review-correct' : 'review-incorrect'}">
      <div class="review-item-head"><span class="review-number">Q${index + 1}</span><span class="review-status">${item.correct ? ICONS.check : item.selectedIndex === null ? ICONS.clock : ICONS.x} ${item.correct ? 'Correct' : item.selectedIndex === null ? 'Skipped' : 'Review'}</span></div>
      <h3>${qmEscape(item.question)}</h3><div class="review-answer-grid"><p><span>Your answer</span><strong>${item.selectedIndex === null ? 'Not answered' : qmEscape(item.options[item.selectedIndex])}</strong></p><p><span>Correct answer</span><strong>${qmEscape(item.options[item.correctIndex])}</strong></p></div>
      <p class="explanation">${qmEscape(item.explanation)}</p><blockquote class="pdf-evidence"><span>${ICONS.book} Source · page ${item.sourcePage}</span><p>“${qmEscape(item.evidence)}”</p></blockquote>
    </article>`).join('')}</div></section>`;
}
