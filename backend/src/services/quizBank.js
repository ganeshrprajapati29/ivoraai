// Starter question bank for the Quiz zone (seeded once; fully editable in Admin → Learning → Quiz questions).
// [type, level, topic, question, options, answerIndex, explanation]   — for "order": options = [], answer = 0, explanation, sentence in question field after "|"
const B = 'beginner', E = 'elementary', I = 'intermediate', A = 'advanced';
const Q = [
  // grammar
  ['fill', B, 'grammar', 'He ___ my brother.', ['am', 'is', 'are', 'be'], 1, 'He / she / it → is.'],
  ['fill', B, 'grammar', 'They ___ playing cricket now.', ['is', 'am', 'are', 'was'], 2, 'They / we / you → are.'],
  ['fill', B, 'grammar', 'I have ___ apple.', ['a', 'an', 'the', '—'], 1, '“an” before a vowel sound (a, e, i, o, u).'],
  ['fill', B, 'grammar', 'She ___ to school every day.', ['go', 'goes', 'going', 'gone'], 1, 'Present simple with she → verb + s/es: goes.'],
  ['fill', B, 'grammar', 'Where ___ you live?', ['does', 'do', 'is', 'are'], 1, 'Questions with I / you / we / they use “do”.'],
  ['fill', E, 'grammar', 'Last Sunday we ___ to Goa.', ['go', 'goes', 'went', 'gone'], 2, '“Last Sunday” is past → went.'],
  ['fill', E, 'grammar', 'I ___ my homework yet.', ["haven't finished", "didn't finish", "don't finish", 'not finished'], 0, '“yet” goes with the present perfect: haven’t finished.'],
  ['fill', E, 'grammar', 'This bag is ___ than that one.', ['heavy', 'heavier', 'heaviest', 'more heavy'], 1, 'Comparing two things: heavier.'],
  ['fill', E, 'grammar', 'There ___ many people at the station.', ['is', 'was', 'were', 'has'], 2, '“people” is plural → were.'],
  ['fill', I, 'grammar', 'If I ___ rich, I would travel the world.', ['am', 'was', 'were', 'will be'], 2, 'Imaginary situations: “If I were…”.'],
  ['fill', I, 'grammar', 'The report ___ by Friday.', ['will finish', 'will be finished', 'finishes', 'is finishing'], 1, 'Passive voice: will be + past participle.'],
  ['fill', I, 'grammar', 'She asked me where I ___.', ['live', 'lived', 'am living', 'do live'], 1, 'Reported speech moves one tense back: lived.'],
  ['fill', A, 'grammar', 'Not only ___ late, but he also forgot the files.', ['he was', 'was he', 'he is', 'is he'], 1, 'After “Not only” at the start we invert: was he.'],
  ['fill', A, 'grammar', 'I wish I ___ that email yesterday.', ["didn't send", "hadn't sent", "haven't sent", "wouldn't send"], 1, 'Regret about the past: wish + had + past participle.'],
  // vocabulary
  ['mcq', B, 'vocabulary', 'Which word means “very tasty”?', ['delicious', 'dangerous', 'difficult', 'different'], 0, 'Delicious = स्वादिष्ट.'],
  ['mcq', B, 'vocabulary', 'The opposite of “cheap” is…', ['expensive', 'easy', 'empty', 'early'], 0, 'Cheap = सस्ता, expensive = महंगा.'],
  ['mcq', E, 'vocabulary', '“Borrow” means…', ['to give something', 'to take something and return it later', 'to buy', 'to lose'], 1, 'Borrow = उधार लेना.'],
  ['mcq', E, 'vocabulary', 'A person who treats sick animals is a…', ['dentist', 'vet', 'nurse', 'chemist'], 1, 'Vet = animal doctor.'],
  ['mcq', I, 'vocabulary', '“Punctual” means…', ['always on time', 'very polite', 'hard-working', 'talkative'], 0, 'Punctual = समय का पाबंद.'],
  ['mcq', I, 'vocabulary', 'Choose the best word: “The meeting was ___ because the manager was ill.”', ['postponed', 'posted', 'promoted', 'proposed'], 0, 'Postponed = moved to a later time.'],
  ['mcq', A, 'vocabulary', '“Meticulous” is closest to…', ['careless', 'very careful about details', 'quick', 'lucky'], 1, 'Meticulous = बहुत बारीकी से काम करने वाला.'],
  // idioms
  ['mcq', E, 'idioms', '“Piece of cake” means…', ['very easy', 'a dessert', 'very small', 'expensive'], 0, 'Example: The test was a piece of cake!'],
  ['mcq', I, 'idioms', '“Break the ice” means…', ['to break something', 'to start a conversation in a new group', 'to feel cold', 'to stop a fight'], 1, 'Used when people meet for the first time.'],
  ['mcq', I, 'idioms', '“Under the weather” means…', ['outside in the rain', 'a little ill', 'very happy', 'very busy'], 1, 'I am feeling under the weather today = थोड़ी तबीयत ठीक नहीं.'],
  ['mcq', A, 'idioms', '“Hit the nail on the head” means…', ['to hurt yourself', 'to say exactly the right thing', 'to work very hard', 'to make a mistake'], 1, 'You described the problem exactly.'],
  ['mcq', A, 'idioms', '“Cut corners” means…', ['to save time or money by doing a poor job', 'to drive fast', 'to make a shape', 'to be very careful'], 0, 'Negative: doing something badly to save effort.'],
  // daily life
  ['mcq', B, 'daily', 'At a shop, how do you ask the price?', ['How much is this?', 'How many is this?', 'What price you?', 'How cost this?'], 0, '“How much is this?” is the natural question.'],
  ['mcq', B, 'daily', 'Someone says “Thank you!” You reply…', ['You’re welcome.', 'Yes, thank you.', 'Sorry.', 'Okay bye.'], 0, 'Polite reply: You’re welcome / No problem.'],
  ['mcq', E, 'daily', 'Best way to ask for directions:', ['Where is station?', 'Excuse me, how do I get to the station?', 'Tell me station.', 'Station where going?'], 1, 'Start with “Excuse me” — polite and natural.'],
  ['mcq', E, 'daily', 'At a restaurant: “I’d like ___ a table for two.”', ['book', 'to book', 'booking', 'booked'], 1, '“I’d like to + verb”.'],
  ['mcq', I, 'daily', 'Your friend is sad. Which is kindest?', ['Don’t be sad.', 'What happened? I’m here if you want to talk.', 'Stop it.', 'It is your problem.'], 1, 'Show care and offer support.'],
  ['translate', B, 'daily', '“मुझे भूख लगी है।”', ['I am hungry.', 'I have hungry.', 'I am hunger.', 'Me hungry.'], 0, 'In English we say “I am hungry”.'],
  ['translate', E, 'daily', '“आप कहाँ से हैं?”', ['Where are you from?', 'From where you are?', 'Where you from are?', 'Where is you from?'], 0, 'Natural question: Where are you from?'],
  ['translate', I, 'daily', '“मैं कल तक काम ख़त्म कर दूँगा।”', ['I will finish the work by tomorrow.', 'I finish work till tomorrow.', 'I will finished work tomorrow.', 'I am finish work by tomorrow.'], 0, '“by tomorrow” = कल तक (deadline).'],
  // office
  ['mcq', E, 'office', 'Best way to start a formal email:', ['Hey dude,', 'Dear Mr Sharma,', 'Listen Sharma,', 'Yo Sir,'], 1, 'Formal emails start with “Dear + name”.'],
  ['mcq', I, 'office', 'Polite way to disagree in a meeting:', ['You are wrong.', 'I see your point, but I think…', 'No, no, no.', 'That is stupid.'], 1, 'Agree a little first, then give your view.'],
  ['mcq', I, 'office', '“Please find the report ___.”', ['attach', 'attached', 'attaching', 'attachment'], 1, '“Please find attached…” is standard email English.'],
  ['mcq', I, 'office', 'In an interview: “What is your greatest strength?” Best start:', ['I don’t know.', 'My greatest strength is solving problems quickly — for example…', 'Money.', 'I am the best.'], 1, 'Name the strength, then give a short example.'],
  ['mcq', A, 'office', 'Which sounds most professional?', ['Do it fast.', 'Could you share an update by EOD, please?', 'Why not done?', 'Send now.'], 1, 'A polite request with a clear deadline.'],
  ['translate', I, 'office', '“मुझे छुट्टी चाहिए।” (to your manager)', ['Could I take a day off, please?', 'Give me leave.', 'I want holiday now.', 'Leave me.'], 0, 'Ask politely with “Could I…, please?”.'],
  // pronunciation / common Indian-English mistakes
  ['mcq', E, 'mistakes', 'Which is correct?', ['I am having two brothers.', 'I have two brothers.', 'I am have two brothers.', 'I having two brothers.'], 1, 'Possession uses “have”, not “am having”.'],
  ['mcq', E, 'mistakes', 'Which is correct?', ['Myself Rahul.', 'I am Rahul.', 'Me Rahul.', 'Rahul is myself.'], 1, 'Introduce yourself with “I am…” or “My name is…”.'],
  ['mcq', I, 'mistakes', 'Which is correct?', ['Please revert back.', 'Please reply.', 'Please revert back to me soon back.', 'Revert me.'], 1, '“Revert back” is not natural English — say “Please reply”.'],
  ['mcq', I, 'mistakes', 'Which is correct?', ['Let’s discuss about it.', 'Let’s discuss it.', 'Let’s discuss on it.', 'Let’s discussing it.'], 1, '“Discuss” needs no “about”.'],
  ['mcq', I, 'mistakes', 'Which is correct?', ['I am waiting since 2 hours.', 'I have been waiting for 2 hours.', 'I wait since 2 hours.', 'I am waiting from 2 hours.'], 1, 'Duration → “have been …ing for”.'],
  // order
  ['order', B, 'grammar', 'Put the words in the right order|I like to drink tea in the morning', [], 0, 'Subject + verb + object + time.'],
  ['order', E, 'daily', 'Put the words in the right order|Could you please help me with this', [], 0, 'Polite request: Could you please…'],
  ['order', I, 'office', 'Put the words in the right order|I will send you the report by evening', [], 0, 'Promise + object + deadline.'],
  ['order', A, 'grammar', 'Put the words in the right order|Had I known about it I would have come', [], 0, 'Inverted conditional for past regret.'],
];

const TOPICS = {
  grammar: { title: 'Grammar', emoji: '📘', icon: 'grammar' },
  vocabulary: { title: 'Vocabulary', emoji: '🧠', icon: 'vocabulary' },
  idioms: { title: 'Idioms & phrases', emoji: '💡', icon: 'lessons' },
  daily: { title: 'Daily life', emoji: '🏠', icon: 'roleplay' },
  office: { title: 'Office & interview', emoji: '💼', icon: 'interview' },
  mistakes: { title: 'Common mistakes', emoji: '🚫', icon: 'target' },
};

function seedDocs() {
  return Q.map(([type, level, topic, question, options, answer, explain]) => {
    if (type === 'order') {
      const [q, sentence] = question.split('|');
      return { type, level, topic, question: q, sentence, options: [], answer: 0, explain };
    }
    return { type, level, topic, question, options, answer, explain };
  });
}

module.exports = { seedDocs, TOPICS };
