/* QuizMaster category + difficulty metadata and demo leaderboard data */

const CATEGORIES = [
  { id: 'html-css', name: 'HTML & CSS', icon: 'layout', desc: 'Semantic markup, selectors, flexbox, grid and modern layout techniques.', featured: 'selector specificity and the cascade' },
  { id: 'javascript', name: 'JavaScript', icon: 'code', desc: 'Promises, the Fetch API, closures, the event loop and modern JavaScript.', featured: 'promises and the Fetch API' },
  { id: 'java', name: 'Java Programming', icon: 'java', desc: 'OOP concepts, JVM fundamentals, collections and exception handling.', featured: 'object-oriented programming' },
  { id: 'python', name: 'Python Programming', icon: 'python', desc: 'Syntax, data structures, comprehensions and the standard library.', featured: 'pythonic idioms' },
  { id: 'cs', name: 'Computer Science', icon: 'cpu', desc: 'Operating systems, networking, databases and computing fundamentals.', featured: 'how computers really work' },
  { id: 'dsa', name: 'Data Structures & Algorithms', icon: 'dsa', desc: 'Arrays, trees, graphs, sorting, searching and complexity analysis.', featured: 'big-O thinking' },
  { id: 'gk', name: 'General Knowledge', icon: 'globe', desc: 'World geography, history, civics and everyday trivia.', featured: 'the wider world' },
  { id: 'math', name: 'Mathematics', icon: 'calc', desc: 'Algebra, geometry, probability and number theory essentials.', featured: 'problem solving' },
  { id: 'science', name: 'Science', icon: 'flask', desc: 'Physics, chemistry and biology concepts that explain the world.', featured: 'how nature works' },
  { id: 'logic', name: 'Logical Reasoning', icon: 'brain', desc: 'Patterns, sequences, syllogisms and analytical puzzles.', featured: 'sharp thinking' },
  { id: 'ai', name: 'Artificial Intelligence', icon: 'brain', desc: 'Machine learning, neural networks, NLP and AI concepts.', featured: 'machines that learn' },
  { id: 'webdev', name: 'Web Development', icon: 'web', desc: 'HTTP, browsers, APIs, security and full-stack fundamentals.', featured: 'the modern web platform' },
];

const DIFFICULTIES = [
  { id: 'Easy', time: 30 * 60, points: 5, desc: 'Fundamentals. Perfect for warming up. 30 minutes on the clock.', chip: 'chip-easy' },
  { id: 'Medium', time: 20 * 60, points: 10, desc: 'Applied knowledge with a few twists. 20 minutes on the clock.', chip: 'chip-medium' },
  { id: 'Hard', time: 15 * 60, points: 15, desc: 'Expert territory. Deep concepts under pressure. 15 minutes on the clock.', chip: 'chip-hard' },
];

const QUESTIONS_PER_QUIZ = 10;

