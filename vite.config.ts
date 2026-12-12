import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: 'js',
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:3001',
    },
  },
  build: {
    rollupOptions: {
      input: {
        index: 'index.html',
        dashboard: 'dashboard.html',
        categories: 'categories.html',
        quiz: 'quiz.html',
        results: 'results.html',
        leaderboard: 'leaderboard.html',
        profile: 'profile.html',
        login: 'login.html',
        signup: 'signup.html',
        pdfs: 'pdfs.html',
      },
    },
  },
});
