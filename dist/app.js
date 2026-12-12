/* Shared UI helpers: navbar injection, toasts, modals, reveal animations */

function qmInitials(name) {
  return (name || 'Guest')
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'G';
}

function qmRenderChrome(active) {
  const user = getUser();
  const authBtns = user
    ? `<a href="profile.html" class="nav-user on" aria-label="Your profile"><span class="avatar">${qmInitials(user.name)}</span><span>${qmEscape(user.name.split(' ')[0])}</span></a>`
    : `<a href="login.html" class="btn btn-ghost btn-sm">Log In</a>
       <a href="signup.html" class="btn btn-primary btn-sm">Sign Up</a>`;

  const header = document.createElement('header');
  header.className = 'navbar';
  header.innerHTML = `
    <div class="container navbar-inner">
      <a class="logo" href="index.html" aria-label="QuizMaster home">
        <span class="logo-mark">${ICONS.logo}</span>
        <span>Quiz<span class="grad-text">Master</span></span>
      </a>
      <nav aria-label="Main navigation">
        <ul class="nav-links" id="navLinks">
          <li><a href="index.html" data-nav="home"><span class="nav-symbol">${ICONS.star}</span><span class="nav-label">Home</span></a></li>
          <li><a href="categories.html" data-nav="categories"><span class="nav-symbol">${ICONS.grid}</span><span class="nav-label">Explore</span></a></li>
          <li><a href="pdfs.html" data-nav="pdfs"><span class="nav-symbol">${ICONS.book}</span><span class="nav-label">My PDFs</span></a></li>
          <li><a href="leaderboard.html" data-nav="leaderboard"><span class="nav-symbol">${ICONS.trophy}</span><span class="nav-label">Records</span></a></li>
          <li><a href="dashboard.html" data-nav="dashboard"><span class="nav-symbol">${ICONS.chart}</span><span class="nav-label">Progress</span></a></li>
          <li><a href="profile.html" data-nav="profile"><span class="nav-symbol">${ICONS.user}</span><span class="nav-label">Profile</span></a></li>
          ${user
            ? `<li class="nav-auth-link"><a href="profile.html">Your local profile</a></li>`
            : `<li class="nav-auth-link"><a href="login.html">Log In</a></li><li class="nav-auth-link"><a href="signup.html">Sign Up</a></li>`}
        </ul>
      </nav>
      <div class="nav-actions">
        ${authBtns}
        <button id="navToggle" aria-label="Toggle menu" aria-expanded="false">${ICONS.menu}</button>
      </div>
    </div>`;
  document.body.prepend(header);
  if (typeof qmSyncSecureNav === 'function') qmSyncSecureNav(header);
  const atmosphere = document.createElement('div');
  atmosphere.className = 'ambient-layer';
  atmosphere.setAttribute('aria-hidden', 'true');
  atmosphere.innerHTML = '<span class="ambient-orb ambient-orb-one"></span><span class="ambient-orb ambient-orb-two"></span><span class="ambient-star ambient-star-one">✦</span><span class="ambient-star ambient-star-two">✦</span>';
  document.body.prepend(atmosphere);

  const links = header.querySelectorAll('[data-nav]');
  links.forEach((a) => { if (a.dataset.nav === active) a.classList.add('active'); });

  const toggle = document.getElementById('navToggle');
  const menu = document.getElementById('navLinks');
  toggle.addEventListener('click', () => {
    const open = menu.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.innerHTML = open ? ICONS.close : ICONS.menu;
  });
  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) {
      menu.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.innerHTML = ICONS.menu;
    }
  });

  const footer = document.createElement('footer');
  footer.className = 'footer';
  footer.innerHTML = `
    <div class="container">
      <div class="footer-grid">
        <div>
          <a class="logo" href="index.html" style="margin-bottom:14px">
            <span class="logo-mark">${ICONS.logo}</span><span>Quiz<span class="grad-text">Master</span></span>
          </a>
          <p>A thoughtful way to test and grow your knowledge. ${CATEGORIES.length} subjects, ${QUESTION_BANK.length} questions, and instant explanations.</p>
          <div class="socials">
            <a href="https://x.com/" aria-label="X" target="_blank" rel="noopener noreferrer">${ICONS.twitter}</a>
            <a href="https://github.com/" aria-label="GitHub" target="_blank" rel="noopener noreferrer">${ICONS.github}</a>
            <a href="https://www.linkedin.com/" aria-label="LinkedIn" target="_blank" rel="noopener noreferrer">${ICONS.linkedin}</a>
          </div>
        </div>
        <div><h4>Platform</h4><ul class="footer-links">
          <li><a href="categories.html">Categories</a></li>
          <li><a href="pdfs.html">My PDFs</a></li>
          <li><a href="leaderboard.html">Leaderboard</a></li>
          <li><a href="dashboard.html">Dashboard</a></li>
          <li><a href="quiz.html">Take a Quiz</a></li>
        </ul></div>
        <div><h4>Account</h4><ul class="footer-links">
          <li><a href="login.html">Log In</a></li>
          <li><a href="signup.html">Sign Up</a></li>
          <li><a href="profile.html">Profile</a></li>
        </ul></div>
        <div><h4>Quick Links</h4><ul class="footer-links">
          <li><a href="index.html#how">How It Works</a></li>
          <li><a href="index.html#subjects">Explore subjects</a></li>
          <li><a href="#" id="resetDataLink">Reset My Data</a></li>
        </ul></div>
      </div>
      <div class="footer-bottom">
        <span>&copy; ${new Date().getFullYear()} QuizMaster. Made for curious minds.</span>
        <span class="storage-note">Quiz progress stays in this browser. Private PDFs, generated quizzes, and their scores are saved to your signed-in account.</span>
      </div>
    </div>`;
  document.body.appendChild(footer);

  const resetLink = document.getElementById('resetDataLink');
  if (resetLink) {
    resetLink.addEventListener('click', (e) => {
      e.preventDefault();
      qmConfirm('Reset all data?', 'This permanently clears your profile, quiz history, points and achievements from this browser.', () => {
        resetAllData();
        window.location.href = 'index.html';
      });
    });
  }
}

function qmEscape(str) {
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
}

function qmToast(message, type = 'info') {
  let root = document.getElementById('toastRoot');
  if (!root) {
    root = document.createElement('div');
    root.id = 'toastRoot';
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    document.body.appendChild(root);
  }
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  root.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('hide');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
  }, 3400);
}

function qmConfirm(title, body, onYes, onCancel = () => {}) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal card" role="alertdialog" aria-modal="true" aria-label="${qmEscape(title)}">
      <h3>${qmEscape(title)}</h3>
      <p>${qmEscape(body)}</p>
      <div class="modal-actions">
        <button class="btn btn-ghost" data-x>No, Cancel</button>
        <button class="btn btn-primary" data-yes>Yes, Continue</button>
      </div>
    </div>`;
  document.body.appendChild(backdrop);
  requestAnimationFrame(() => backdrop.classList.add('open'));
  let closed = false;
  const close = (confirmed = false) => {
    if (closed) return;
    closed = true;
    backdrop.classList.remove('open');
    setTimeout(() => backdrop.remove(), 250);
    document.removeEventListener('keydown', esc);
    if (!confirmed) onCancel();
  };
  const cancel = backdrop.querySelector('[data-x]');
  const confirm = backdrop.querySelector('[data-yes]');
  const esc = (e) => {
    if (e.key === 'Escape') close(false);
  };
  cancel.addEventListener('click', () => close(false));
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(false); });
  document.addEventListener('keydown', esc);
  confirm.addEventListener('click', () => { close(true); onYes(); });
}

function qmConfetti(duration = 3200) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('reduce-motion')) return;
  const layer = document.createElement('div');
  layer.className = 'confetti-layer';
  const colors = ['#7C5CFC', '#00D4FF', '#22C55E', '#FBBF24', '#F472B6', '#F8FAFC'];
  for (let i = 0; i < 130; i++) {
    const bit = document.createElement('span');
    bit.className = 'confetti';
    bit.style.left = Math.random() * 100 + '%';
    bit.style.background = colors[i % colors.length];
    bit.style.animationDuration = 2.2 + Math.random() * 2 + 's';
    bit.style.animationDelay = Math.random() * (duration / 1000) * 0.5 + 's';
    bit.style.opacity = String(0.6 + Math.random() * 0.4);
    layer.appendChild(bit);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), duration + 2000);
}

function qmObserveReveals() {
  const els = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  els.forEach((el) => io.observe(el));
}

