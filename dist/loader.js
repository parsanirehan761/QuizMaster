const QM_SCRIPTS = [
  '/icons.js',
  '/data.js',
  '/qbank1.js',
  '/qbank2.js',
  '/qbank3.js',
  '/qbank4.js',
  '/questions.js',
  '/storage.js',
  '/timer.js',
  '/scoring.js',
  '/app.js',
  '/quiz.js',
  '/pdf-feature.js',
  '/pages.js',
];

async function qmLoadApplication() {
  for (const source of QM_SCRIPTS) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = source;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Unable to load ${source}`));
      document.head.appendChild(script);
    });
  }
  qmObserveReveals();
  qmRenderApp();
}

qmLoadApplication().catch((error) => {
  console.error('QuizMaster could not start.', error);
  const root = document.getElementById('app');
  if (root) root.innerHTML = '<main class="container page-intro"><div><span class="eyebrow">Startup error</span><h1>QuizMaster could not load</h1><p>Refresh the page to try again. If this keeps happening, check that the application files were deployed together.</p></div></main>';
});
