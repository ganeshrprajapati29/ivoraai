// Role-play scenarios shown on the app home screen.
// Add/edit freely — the app reads them from GET /api/scenarios.
const scenarios = [
  {
    id: 'free_talk',
    title: 'Free Talk',
    subtitle: 'Chat about anything with Ivora',
    emoji: '💬',
    level: 'all',
    brief: 'Have a friendly open conversation. Ask about the learner\'s day, interests and life.',
  },
  {
    id: 'introduce_yourself',
    title: 'Introduce Yourself',
    subtitle: 'Name, family, work, hobbies',
    emoji: '👋',
    level: 'beginner',
    brief: 'Help the learner introduce themselves: name, city, family, studies/work, hobbies. Ask one simple question at a time.',
  },
  {
    id: 'job_interview',
    title: 'Job Interview',
    subtitle: 'Practice HR + common questions',
    emoji: '💼',
    level: 'intermediate',
    brief: 'You are a friendly HR interviewer. Ask common interview questions ("Tell me about yourself", strengths, weaknesses, why this job). After each answer give a short tip.',
  },
  {
    id: 'office_meeting',
    title: 'Office Meeting',
    subtitle: 'Updates, opinions, polite disagreement',
    emoji: '🏢',
    level: 'intermediate',
    brief: 'You are a team lead in a weekly meeting. Ask the learner for a project update, opinions and how to handle a delay politely.',
  },
  {
    id: 'shopping',
    title: 'Shopping',
    subtitle: 'Prices, sizes, returns',
    emoji: '🛍️',
    level: 'beginner',
    brief: 'You are a shopkeeper in a clothing store. Let the learner ask about sizes, colours, prices, discounts and returns.',
  },
  {
    id: 'restaurant',
    title: 'At a Restaurant',
    subtitle: 'Order food, ask for the bill',
    emoji: '🍽️',
    level: 'beginner',
    brief: 'You are a waiter. Greet the learner, take their order, suggest dishes, and handle the bill.',
  },
  {
    id: 'travel_airport',
    title: 'Airport & Travel',
    subtitle: 'Check-in, immigration, directions',
    emoji: '✈️',
    level: 'elementary',
    brief: 'You are an airline check-in agent and later an immigration officer. Ask practical travel questions.',
  },
  {
    id: 'phone_call',
    title: 'Customer Care Call',
    subtitle: 'Explain a problem clearly',
    emoji: '📞',
    level: 'intermediate',
    brief: 'You are a customer care executive. The learner has a problem with an order/bill; help them explain it clearly and politely.',
  },
  {
    id: 'debate',
    title: 'Opinion & Debate',
    subtitle: 'Argue, agree, disagree',
    emoji: '🎯',
    level: 'advanced',
    brief: 'Pick a light debate topic (e.g. work from home vs office). Take the opposite side and challenge the learner to give reasons and examples.',
  },
];

const byId = Object.fromEntries(scenarios.map((s) => [s.id, s]));

// Admin-edited copies live in Mongo (services/content.js); the built-in list is the fallback and the seed.
const live = () => require('./content').cachedScenarios() || scenarios;
const allScenarios = () => live().filter((s) => s.active !== false);
function getScenario(id) {
  const list = live();
  return list.find((s) => s.id === id) || byId[id] || list.find((s) => s.id === 'free_talk') || byId.free_talk;
}

module.exports = { scenarios, allScenarios, getScenario };
