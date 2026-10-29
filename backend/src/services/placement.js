// "Find my level" test: 12 questions from easy to hard. Speaking is assessed in the first call.
const questions = [
  { q: 'Choose the correct answer: "___ are you?" — "I\'m fine, thanks."', o: ['What', 'How', 'Who', 'Where'], a: 1, lv: 0 },
  { q: 'She ___ a teacher.', o: ['am', 'are', 'is', 'be'], a: 2, lv: 0 },
  { q: 'I ___ to office every day by bus.', o: ['goes', 'going', 'go', 'gone'], a: 2, lv: 0 },
  { q: 'Yesterday we ___ a movie.', o: ['watch', 'watched', 'watching', 'have watch'], a: 1, lv: 1 },
  { q: '"Could I get the bill, please?" means…', o: ['I want to pay', 'I want to order', 'I want a table', 'I want to leave a review'], a: 0, lv: 1 },
  { q: 'Next weekend I ___ visit my cousins.', o: ['am going to', 'went to', 'have', 'was'], a: 0, lv: 1 },
  { q: 'I ___ in this company for three years.', o: ['work', 'am working', 'have been working', 'worked since'], a: 2, lv: 2 },
  { q: 'Which is the most polite?', o: ['Send me the file.', 'You must send the file.', 'Could you send me the file?', 'File, please now.'], a: 2, lv: 2 },
  { q: 'If it rains tomorrow, we ___ the trip.', o: ['cancel', 'will cancel', 'cancelled', 'would cancelled'], a: 1, lv: 2 },
  { q: '"Let\'s call it a day" means…', o: ['Let\'s phone someone', 'Let\'s stop working for today', 'Let\'s start early', 'Let\'s name the day'], a: 1, lv: 3 },
  { q: 'Choose the best linker: "The plan is cheap. ___, it\'s fast."', o: ['However', 'On top of that', 'Although', 'Unless'], a: 1, lv: 3 },
  { q: 'Had I known about the traffic, I ___ earlier.', o: ['would leave', 'will have left', 'would have left', 'left'], a: 2, lv: 3 },
];

const LEVELS = ['beginner', 'elementary', 'intermediate', 'advanced'];

function publicQuestions() {
  return questions.map((x, i) => ({ id: i, question: x.q, options: x.o }));
}

/** answers: array of selected option indexes. Returns { level, correct, total, byLevel }. */
function score(answers) {
  const byLevel = [0, 0, 0, 0];
  const totals = [0, 0, 0, 0];
  questions.forEach((x, i) => {
    totals[x.lv]++;
    if (Number(answers?.[i]) === x.a) byLevel[x.lv]++;
  });
  // You "pass" a band with at least 2 of its 3 questions right; level = highest consecutive band passed.
  let level = 0;
  for (let b = 0; b < 4; b++) {
    if (byLevel[b] >= 2) level = b + (b < 3 ? 1 : 0);
    else break;
  }
  level = Math.min(level, 3);
  const correct = byLevel.reduce((s, n) => s + n, 0);
  return { level: LEVELS[level], correct, total: questions.length, byLevel };
}

module.exports = { publicQuestions, score, LEVELS };
