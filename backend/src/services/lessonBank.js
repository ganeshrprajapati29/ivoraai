// Built-in content for all 32 lessons — opens instantly and works even when no AI service is available.
// Per lesson: intro (EN), hi (short Hindi intro), p = 5 phrases [English, Hindi meaning, example sentence],
// g = [grammar title, Hindi explanation, examples], fill = [question with ___, options, answer index, reason],
// practice = the question the tutor asks to start speaking practice.
const BANK = {
  'b1-1': {
    intro: "Hello! Today we learn how to greet people and say goodbye. These small words make a big difference. Let's start!",
    hi: 'आज हम लोगों को नमस्ते करना और विदा लेना सीखेंगे।',
    p: [
      ['Good morning', 'सुप्रभात', 'Good morning, uncle, how are you?'],
      ['How are you?', 'आप कैसे हैं?', 'Hi Riya, how are you today?'],
      ["I'm fine, thank you", 'मैं ठीक हूँ, धन्यवाद', "I'm fine, thank you. And you?"],
      ['Nice to meet you', 'आपसे मिलकर अच्छा लगा', 'Hello Amit, nice to meet you.'],
      ['See you later', 'बाद में मिलते हैं', 'Okay, bye! See you later.'],
    ],
    g: ['Greetings by time of day', 'सुबह "Good morning", दोपहर "Good afternoon" (12 बजे के बाद), शाम "Good evening" कहते हैं। "Good night" सिर्फ़ जाते समय या सोने से पहले बोलते हैं।', ['Good afternoon, sir.', 'Good evening, everyone!', 'Good night, see you tomorrow.']],
    fill: ['It is 7 pm. You meet your neighbour: "Good ___!"', ['morning', 'evening', 'night', 'afternoon'], 1, 'शाम को मिलने पर "Good evening" कहते हैं।'],
    practice: 'Imagine you meet me at the society gate in the morning. How do you greet me?',
  },
  'b1-2': {
    intro: "Hi! Today you will learn to introduce yourself — your name, your city and what you do. Let's make a great first impression!",
    hi: 'आज आप अपना परिचय देना सीखेंगे — नाम, शहर और काम।',
    p: [
      ['My name is…', 'मेरा नाम … है', 'My name is Rahul Sharma.'],
      ['I am from…', 'मैं … से हूँ', 'I am from Jaipur, Rajasthan.'],
      ['I live in…', 'मैं … में रहता/रहती हूँ', 'I live in Pune with my family.'],
      ['I work as…', 'मैं … का काम करता/करती हूँ', 'I work as a sales executive.'],
      ['I am a student', 'मैं एक छात्र/छात्रा हूँ', 'I am a student at Delhi University.'],
    ],
    g: ['I am / My name is', '"Myself Rahul" सही नहीं है। हमेशा "I am Rahul" या "My name is Rahul" बोलें। काम के लिए "I am a/an + job" कहते हैं।', ['I am Priya.', 'I am an engineer.', 'My name is Arjun and I am 24.']],
    fill: ['___ Rahul. I am from Lucknow.', ['Myself', 'I am', 'Me', 'I'], 1, '"Myself Rahul" गलत है — "I am Rahul" कहें।'],
    practice: 'Please introduce yourself. What is your name, where are you from and what do you do?',
  },
  'b1-3': {
    intro: "Welcome back! Today let's talk about your family — who they are and what they do. Families are a lovely topic to practise.",
    hi: 'आज हम अपने परिवार के बारे में बात करना सीखेंगे।',
    p: [
      ['This is my mother', 'ये मेरी माँ हैं', 'This is my mother, she is a teacher.'],
      ['I have one brother', 'मेरा एक भाई है', 'I have one brother and two sisters.'],
      ['My father works in…', 'मेरे पिताजी … में काम करते हैं', 'My father works in a bank.'],
      ['We live together', 'हम साथ रहते हैं', 'We live together in a big house.'],
      ['elder / younger', 'बड़ा / छोटा (उम्र में)', 'My elder sister is a doctor.'],
    ],
    g: ['have / has', 'I, you, we, they के साथ "have" और he, she, it के साथ "has" आता है। "I am having two brothers" नहीं — "I have two brothers"।', ['I have a sister.', 'She has two kids.', 'They have a car.']],
    fill: ['My sister ___ a new phone.', ['have', 'has', 'having', 'is have'], 1, 'She / my sister → has।'],
    practice: 'Tell me about your family. How many people are there and what do they do?',
  },
  'b1-4': {
    intro: "Hello! Numbers are everywhere — your age, your phone number, prices. Today you'll say them clearly and confidently.",
    hi: 'आज हम उम्र, फ़ोन नंबर और नंबर साफ़ बोलना सीखेंगे।',
    p: [
      ['How old are you?', 'आपकी उम्र क्या है?', 'How old are you, Neha?'],
      ['I am 25 years old', 'मैं 25 साल का/की हूँ', 'I am 25 years old.'],
      ["What's your phone number?", 'आपका फ़ोन नंबर क्या है?', "Sir, what's your phone number?"],
      ['double nine', 'दो बार नौ (99)', 'My number starts with double nine.'],
      ['Could you repeat that?', 'क्या आप दोबारा बोल सकते हैं?', 'Sorry, could you repeat that, please?'],
    ],
    g: ['Saying numbers', 'उम्र के लिए "I am 25" या "I am 25 years old" कहें ("I have 25 years" नहीं)। फ़ोन नंबर एक-एक अंक में बोलते हैं, और एक जैसे दो अंक को "double" कहते हैं।', ['I am thirty.', 'It is nine eight double seven…', 'Thirteen is 13, thirty is 30.']],
    fill: ['I ___ 22 years old.', ['have', 'am', 'has', 'do'], 1, 'उम्र बताने के लिए "I am" — "I have 22 years" गलत है।'],
    practice: 'How old are you, and can you tell me a phone number slowly and clearly?',
  },
  'b2-1': {
    intro: 'Good to see you! Today we describe our daily routine — what you do every morning, afternoon and night.',
    hi: 'आज हम अपनी रोज़ की दिनचर्या बताना सीखेंगे।',
    p: [
      ['I wake up at…', 'मैं … बजे उठता/उठती हूँ', 'I wake up at six every day.'],
      ['I have breakfast', 'मैं नाश्ता करता/करती हूँ', 'I have breakfast with my family.'],
      ['I go to work', 'मैं काम पर जाता/जाती हूँ', 'I go to work by metro.'],
      ['I come back home', 'मैं घर वापस आता/आती हूँ', 'I come back home at seven.'],
      ['I go to bed', 'मैं सोने जाता/जाती हूँ', 'I go to bed at eleven.'],
    ],
    g: ['Present simple', 'रोज़ की आदतों के लिए present simple: I/you/we/they + verb, और he/she/it + verb+s/es (goes, watches)।', ['I drink tea every morning.', 'She goes to college.', 'He watches TV at night.']],
    fill: ['My father ___ the newspaper every morning.', ['read', 'reads', 'reading', 'is read'], 1, 'He / my father → verb + s: reads।'],
    practice: 'What does your normal day look like? Tell me from morning to night.',
  },
  'b2-2': {
    intro: "Hello foodie! Today we talk about food — what you love, what you like and what you don't like.",
    hi: 'आज हम खाने के बारे में बात करेंगे — क्या पसंद है, क्या नहीं।',
    p: [
      ['I love…', 'मुझे … बहुत पसंद है', 'I love my mother’s rajma chawal.'],
      ["I don't like…", 'मुझे … पसंद नहीं है', "I don't like very spicy food."],
      ['My favourite dish is…', 'मेरी पसंदीदा डिश … है', 'My favourite dish is masala dosa.'],
      ['It tastes delicious', 'ये बहुत स्वादिष्ट है', 'This paneer tastes delicious!'],
      ['I am vegetarian', 'मैं शाकाहारी हूँ', 'I am vegetarian, no egg please.'],
    ],
    g: ["like / don't like / love", 'पसंद बताने के लिए like/love + चीज़ या + verb-ing। नकारात्मक में "don\'t like" (he/she के साथ "doesn\'t like")।', ['I like samosas.', 'She loves cooking.', "He doesn't like coffee."]],
    fill: ["My brother ___ like bitter gourd.", ["don't", "doesn't", 'not', 'isn’t'], 1, "He → doesn't like।"],
    practice: 'What is your favourite food, and what food do you not like at all?',
  },
  'b2-3': {
    intro: 'Hi! Today we go shopping. You will ask for things, check prices and pay — all in English.',
    hi: 'आज हम दुकान पर चीज़ें माँगना और दाम पूछना सीखेंगे।',
    p: [
      ['How much is this?', 'ये कितने का है?', 'Excuse me, how much is this shirt?'],
      ['Can I have…?', 'क्या मुझे … मिल सकता है?', 'Can I have one kilo of onions?'],
      ['Do you have a bigger size?', 'क्या बड़ा साइज़ है?', 'Do you have a bigger size in blue?'],
      ['Can I pay by UPI?', 'क्या मैं UPI से पे कर सकता हूँ?', 'Can I pay by UPI, bhaiya?'],
      ['That is too expensive', 'ये बहुत महंगा है', 'That is too expensive for me.'],
    ],
    g: ['How much / How many', 'दाम या बिना गिनती वाली चीज़ (milk, rice) के लिए "How much", गिनती वाली चीज़ के लिए "How many" (How many eggs?)।', ['How much is the rice?', 'How many bananas do you want?', 'How much milk do we need?']],
    fill: ['___ is this bag?', ['How many', 'How much', 'What much', 'How cost'], 1, 'दाम पूछने के लिए "How much is…?"'],
    practice: "Let's role-play: I am the shopkeeper. Ask me for something and its price.",
  },
  'b2-4': {
    intro: "Hello! Lost in a new city? No problem. Today you'll ask for directions and understand the answers.",
    hi: 'आज हम रास्ता पूछना और समझना सीखेंगे।',
    p: [
      ['Excuse me, where is…?', 'माफ़ कीजिए, … कहाँ है?', 'Excuse me, where is the metro station?'],
      ['Go straight', 'सीधे जाइए', 'Go straight for two minutes.'],
      ['Turn left / right', 'बाएँ / दाएँ मुड़िए', 'Turn left at the signal.'],
      ['It is next to…', 'ये … के बगल में है', 'It is next to the post office.'],
      ['Is it far from here?', 'क्या ये यहाँ से दूर है?', 'Is the hospital far from here?'],
    ],
    g: ['Prepositions of place', 'जगह बताने के लिए: next to (बगल में), opposite (सामने), behind (पीछे), between (बीच में), near (पास)।', ['The ATM is opposite the bank.', 'The shop is behind the temple.', 'It is between the school and the park.']],
    fill: ['The bus stop is ___ the hospital, on the other side of the road.', ['opposite', 'inside', 'under', 'on'], 0, 'सड़क के दूसरी तरफ़ सामने = opposite।'],
    practice: 'How do I get from your house to the nearest market? Please guide me.',
  },
  'e1-1': {
    intro: "Welcome! Today you'll tell a short story about yesterday — where you went, what you ate and what you saw.",
    hi: 'आज हम बीते हुए कल के बारे में बात करना सीखेंगे (past tense)।',
    p: [
      ['Yesterday I went to…', 'कल मैं … गया/गई', 'Yesterday I went to my friend’s house.'],
      ['I ate…', 'मैंने … खाया', 'I ate pav bhaji for dinner.'],
      ['I saw a movie', 'मैंने एक फ़िल्म देखी', 'I saw a movie with my cousins.'],
      ['It was fun', 'बहुत मज़ा आया', 'The party was really fun.'],
      ['After that…', 'उसके बाद…', 'After that, we came back home.'],
    ],
    g: ['Past simple', 'बीती बातों के लिए verb का दूसरा रूप: go → went, eat → ate, see → saw। Negative/question में "did" + verb का पहला रूप: I didn\'t go, Did you eat?', ['I watched cricket yesterday.', "She didn't come to class.", 'Did you call him?']],
    fill: ['Last night we ___ biryani at home.', ['eat', 'eated', 'ate', 'eating'], 2, 'eat का past = ate।'],
    practice: 'What did you do yesterday? Tell me from the morning.',
  },
  'e1-2': {
    intro: 'Hi! The weekend is coming. Today you will talk about your plans using "going to".',
    hi: 'आज हम weekend के प्लान बताना सीखेंगे।',
    p: [
      ["I'm going to…", 'मैं … करने वाला/वाली हूँ', "I'm going to visit my grandparents."],
      ['What are your plans?', 'आपके क्या प्लान हैं?', 'What are your plans for Sunday?'],
      ["Let's go for a movie", 'चलो फ़िल्म देखने चलते हैं', "Let's go for a movie on Saturday."],
      ['I am free on Sunday', 'मैं रविवार को फ़्री हूँ', 'I am free on Sunday evening.'],
      ['Maybe next time', 'शायद अगली बार', 'Sorry, I am busy. Maybe next time!'],
    ],
    g: ['going to + verb', 'पहले से तय प्लान के लिए: am/is/are + going to + verb।', ["We're going to play cricket.", 'She is going to cook pasta.', 'Are you going to come?']],
    fill: ['Tomorrow I am going ___ my cousin.', ['meet', 'to meet', 'meeting', 'met'], 1, '"going to" के बाद verb का पहला रूप।'],
    practice: 'What are you going to do this weekend?',
  },
  'e1-3': {
    intro: "Hello! Let's go to a restaurant. You'll order food politely and ask for the bill like a pro.",
    hi: 'आज हम रेस्टोरेंट में खाना ऑर्डर करना सीखेंगे।',
    p: [
      ["I'd like…", 'मुझे … चाहिए', "I'd like a paneer tikka, please."],
      ['Could I get the menu?', 'क्या मुझे मेन्यू मिलेगा?', 'Excuse me, could I get the menu?'],
      ['A table for two, please', 'दो लोगों के लिए टेबल', 'Hi, a table for two, please.'],
      ['Less spicy, please', 'कम मसालेदार', 'Make it less spicy, please.'],
      ['Could we have the bill?', 'क्या बिल मिल सकता है?', 'Could we have the bill, please?'],
    ],
    g: ["I'd like / Could I…?", '"I want" थोड़ा rude लगता है। विनम्रता से "I\'d like…" या "Could I get…?" बोलें।', ["I'd like some water.", 'Could I get extra butter?', 'Could we sit near the window?']],
    fill: ['Waiter: What would you like? You: "___ a masala dosa, please."', ['I want', "I'd like", 'Give me', 'Bring'], 1, '"I\'d like" सबसे विनम्र है।'],
    practice: 'I am your waiter. Good evening! What would you like to order?',
  },
  'e1-4': {
    intro: "Hi! Today we visit the doctor. You'll explain how you feel and understand simple advice.",
    hi: 'आज हम डॉक्टर को अपनी तबीयत बताना सीखेंगे।',
    p: [
      ["I'm not feeling well", 'मेरी तबीयत ठीक नहीं है', "I'm not feeling well since morning."],
      ['I have a headache', 'मेरे सिर में दर्द है', 'I have a headache and fever.'],
      ['It hurts here', 'यहाँ दर्द होता है', 'Doctor, it hurts here.'],
      ['since two days', 'दो दिन से', 'I have had a cough for two days.'],
      ['Take this twice a day', 'ये दिन में दो बार लें', 'Take this tablet twice a day.'],
    ],
    g: ['I have a… / for + time', 'बीमारी के लिए "I have a cold / fever"। समय के लिए "for two days" बोलें ("since two days" गलत है)।', ['I have a sore throat.', 'My stomach hurts.', 'I have had fever for three days.']],
    fill: ['I have had a cough ___ three days.', ['since', 'for', 'from', 'by'], 1, 'अवधि (कितने दिन) के लिए "for"।'],
    practice: 'I am the doctor. Please sit down. What is the problem today?',
  },
  'e2-1': {
    intro: "Hello traveller! Today you'll buy tickets and ask about trains and buses with confidence.",
    hi: 'आज हम टिकट लेना और सफ़र के बारे में पूछना सीखेंगे।',
    p: [
      ['When does the train leave?', 'ट्रेन कब निकलती है?', 'When does the train to Agra leave?'],
      ['One ticket to…, please', '… का एक टिकट', 'One ticket to Mumbai, please.'],
      ['Which platform?', 'कौन सा प्लेटफ़ॉर्म?', 'Which platform is the Rajdhani on?'],
      ['How long does it take?', 'कितना समय लगता है?', 'How long does it take to reach?'],
      ['The train is late', 'ट्रेन लेट है', 'Sorry, the train is late by an hour.'],
    ],
    g: ['When / How long questions', 'समय पूछने के लिए "When does … leave/arrive?" और अवधि के लिए "How long does it take?"।', ['When does the bus arrive?', 'How long is the journey?', 'What time is the next train?']],
    fill: ['___ does it take to reach Goa by train?', ['How much', 'How long', 'How many', 'When long'], 1, 'अवधि के लिए "How long"।'],
    practice: 'You are at the railway station counter. Ask me for a ticket and the train timing.',
  },
  'e2-2': {
    intro: "Welcome to the hotel! Today you'll book a room, check in and ask about services.",
    hi: 'आज हम होटल में बुकिंग और चेक-इन करना सीखेंगे।',
    p: [
      ['I have a booking', 'मेरी बुकिंग है', 'Hi, I have a booking under Sharma.'],
      ['Is breakfast included?', 'क्या नाश्ता शामिल है?', 'Is breakfast included in the price?'],
      ['What time is check-out?', 'चेक-आउट कितने बजे है?', 'What time is check-out tomorrow?'],
      ['The AC is not working', 'AC काम नहीं कर रहा', 'Sorry, the AC is not working in my room.'],
      ['Could I get an extra towel?', 'क्या एक और तौलिया मिल सकता है?', 'Could I get an extra towel, please?'],
    ],
    g: ['Polite requests', 'होटल में अनुरोध के लिए "Could I…?" / "Could you…?" और समस्या बताने के लिए "… is not working"।', ['Could you call a taxi?', 'Could I have a late check-out?', 'The Wi-Fi is not working.']],
    fill: ['___ you send someone to fix the light?', ['Can I', 'Could', 'Would I', 'Do'], 1, 'किसी से काम करवाने के लिए "Could you…?"।'],
    practice: 'I am at the hotel reception. Good afternoon, how can I help you?',
  },
  'e2-3': {
    intro: "Hi! Phone calls in English can feel scary. Today you'll make and answer calls smoothly.",
    hi: 'आज हम अंग्रेज़ी में फ़ोन पर बात करना सीखेंगे।',
    p: [
      ['Hello, this is… speaking', 'हेलो, मैं … बोल रहा/रही हूँ', 'Hello, this is Karan speaking.'],
      ['Can I speak to…?', 'क्या मेरी … से बात हो सकती है?', 'Can I speak to Mr Verma, please?'],
      ['Please hold on', 'कृपया लाइन पर रहिए', 'Please hold on for a minute.'],
      ["I'll call you back", 'मैं आपको वापस कॉल करूँगा', "I'm driving, I'll call you back."],
      ['Sorry, the line is not clear', 'माफ़ कीजिए, आवाज़ साफ़ नहीं है', 'Sorry, the line is not clear.'],
    ],
    g: ["I'll for quick decisions", 'बात करते हुए तुरंत लिए फ़ैसले के लिए "I\'ll" (I will) + verb।', ["I'll send it now.", "I'll check and tell you.", "I'll call you in ten minutes."]],
    fill: ["Sorry, I'm in a meeting. I ___ call you back.", ['am', "'ll", 'did', 'have'], 1, 'तुरंत वादे के लिए I\'ll (I will)।'],
    practice: 'Ring ring! Hello, this is Arjun from Ivora Bank. Who is calling, please?',
  },
  'e2-4': {
    intro: "Hello! Today you'll start friendly chats with new people at the gym, office or a party.",
    hi: 'आज हम नए लोगों से दोस्ती वाली बातचीत शुरू करना सीखेंगे।',
    p: [
      ['Hi, I am new here', 'हाय, मैं यहाँ नया/नई हूँ', 'Hi, I am new here. I’m Sam.'],
      ['What do you do?', 'आप क्या करते हैं?', 'So, what do you do?'],
      ['What do you like to do?', 'आपको क्या करना पसंद है?', 'What do you like to do on weekends?'],
      ['Me too!', 'मुझे भी!', 'You like cricket? Me too!'],
      ["Let's keep in touch", 'संपर्क में रहते हैं', "Let's keep in touch on WhatsApp."],
    ],
    g: ['Do you…? questions', 'हाँ/ना सवाल: Do + you/they + verb? (Does + he/she)। जवाब: Yes, I do / No, I don\'t।', ['Do you play badminton?', 'Does she live nearby?', 'Do you like music?']],
    fill: ['___ you come to this gym every day?', ['Are', 'Do', 'Does', 'Is'], 1, 'you के साथ "Do you…?"।'],
    practice: "Hi! I'm new at this gym. Can you tell me a little about yourself?",
  },
  'i1-1': {
    intro: 'Welcome! "Tell me about yourself" is the first interview question. Today you will answer it like a professional.',
    hi: 'आज हम इंटरव्यू में अपना परिचय अच्छे से देना सीखेंगे।',
    p: [
      ['I have worked as… for…', 'मैंने … साल … के रूप में काम किया है', 'I have worked as an accountant for three years.'],
      ['I graduated in…', 'मैंने … में ग्रेजुएशन किया', 'I graduated in commerce in 2021.'],
      ['I am responsible for…', 'मेरी ज़िम्मेदारी … है', 'I am responsible for customer accounts.'],
      ["I'm looking for a role in…", 'मैं … में नौकरी ढूँढ रहा/रही हूँ', "I'm looking for a role in marketing."],
      ['In my free time…', 'खाली समय में…', 'In my free time, I play chess.'],
    ],
    g: ['Present perfect', 'जो अनुभव अब तक जारी है: have/has + verb का तीसरा रूप (worked, done)। अवधि के साथ "for"।', ['I have worked here for two years.', 'She has led a team of five.', 'I have never missed a deadline.']],
    fill: ['I ___ in sales for four years.', ['work', 'have worked', 'am work', 'working'], 1, 'अब तक के अनुभव के लिए present perfect।'],
    practice: 'Good morning, please have a seat. So, tell me about yourself.',
  },
  'i1-2': {
    intro: "Hi! Today you'll talk about your strengths and weaknesses honestly and confidently.",
    hi: 'आज हम अपनी ताक़त और कमज़ोरी बताना सीखेंगे।',
    p: [
      ["I'm good at…", 'मैं … में अच्छा/अच्छी हूँ', "I'm good at solving problems."],
      ['One of my strengths is…', 'मेरी एक ताक़त … है', 'One of my strengths is teamwork.'],
      ['I am working on…', 'मैं … पर काम कर रहा/रही हूँ', 'I am working on my public speaking.'],
      ['For example…', 'उदाहरण के लिए…', 'For example, I trained two new joinees.'],
      ['I learn quickly', 'मैं जल्दी सीखता/सीखती हूँ', 'I learn quickly and ask good questions.'],
    ],
    g: ["good at + -ing", '"good at" के बाद noun या verb+ing आता है: good at speaking (good at speak नहीं)।', ["I'm good at managing time.", 'She is good at Excel.', "I'm not very good at saying no."]],
    fill: ["I'm good at ___ with customers.", ['talk', 'talking', 'to talk', 'talked'], 1, '"good at" + verb-ing।'],
    practice: 'What is your greatest strength? Please give me an example.',
  },
  'i1-3': {
    intro: "Hello! Today you'll give a clear project update in a team meeting — what's done and what's next.",
    hi: 'आज हम मीटिंग में प्रोजेक्ट का अपडेट देना सीखेंगे।',
    p: [
      ["We've finished…", 'हमने … पूरा कर लिया है', "We've finished the design part."],
      ["We're working on…", 'हम … पर काम कर रहे हैं', "We're working on the testing now."],
      ['We are on track', 'हम समय पर हैं', 'We are on track for Friday.'],
      ['There is a small delay', 'थोड़ी देरी है', 'There is a small delay in payments.'],
      ['The next step is…', 'अगला कदम … है', 'The next step is the client demo.'],
    ],
    g: ['Present perfect vs continuous', 'पूरा हुआ काम: have finished; अभी चल रहा काम: are working on।', ["We've sent the report.", "We're fixing two bugs.", "I haven't received the files yet."]],
    fill: ["We ___ the first draft. Now we're reviewing it.", ['finish', 'have finished', 'are finish', 'finishing'], 1, 'पूरा हो चुका काम → have finished।'],
    practice: 'We are in the team meeting. Can you give me an update on your work this week?',
  },
  'i1-4': {
    intro: "Hi! Polite requests open doors. Today you'll write and say requests that sound professional.",
    hi: 'आज हम ऑफ़िस में विनम्र अनुरोध करना सीखेंगे।',
    p: [
      ['Could you please…?', 'क्या आप कृपया … कर सकते हैं?', 'Could you please share the file?'],
      ['Would it be possible to…?', 'क्या … करना संभव होगा?', 'Would it be possible to meet tomorrow?'],
      ['Please find attached…', 'संलग्न … देखें', 'Please find attached the invoice.'],
      ['I look forward to…', 'मुझे … का इंतज़ार रहेगा', 'I look forward to your reply.'],
      ['Thanks in advance', 'पहले से धन्यवाद', 'Thanks in advance for your help.'],
    ],
    g: ['Polite request levels', '"Send me the file" आदेश लगता है। "Could you please…?" विनम्र है और "Would it be possible to…?" और भी विनम्र।', ['Could you check this?', 'Would you mind calling me?', 'Would it be possible to extend the deadline?']],
    fill: ['___ it be possible to get the report by Monday?', ['Can', 'Would', 'Will', 'Should'], 1, '"Would it be possible…" सबसे विनम्र।'],
    practice: 'Ask me, your manager, politely for one day of leave next week.',
  },
  'i2-1': {
    intro: "Hello! Today you'll agree and disagree politely — a key skill in meetings and discussions.",
    hi: 'आज हम विनम्रता से सहमति और असहमति जताना सीखेंगे।',
    p: [
      ['I completely agree', 'मैं पूरी तरह सहमत हूँ', 'I completely agree with you.'],
      ['I see your point, but…', 'आपकी बात समझ रहा हूँ, लेकिन…', 'I see your point, but it is costly.'],
      ["I'm not sure about that", 'मुझे इसके बारे में यक़ीन नहीं', "I'm not sure about that idea."],
      ['That makes sense', 'ये बात समझ में आती है', 'Yes, that makes sense.'],
      ['What if we…?', 'अगर हम … करें तो?', 'What if we try it for one week?'],
    ],
    g: ['Soft disagreement', 'सीधा "You are wrong" बोलने के बजाय पहले थोड़ी सहमति दिखाएँ, फिर "but" से अपनी राय।', ["That's true, but…", 'I understand, however…', 'Good idea, although…']],
    fill: ['"I see your point, ___ I think we need more time."', ['and', 'but', 'so', 'because'], 1, 'राय में अंतर के लिए "but"।'],
    practice: 'I think everyone should work from the office five days a week. Do you agree?',
  },
  'i2-2': {
    intro: "Hi! Today you'll compare options — phones, plans or ideas — using comparatives.",
    hi: 'आज हम दो चीज़ों की तुलना करना सीखेंगे।',
    p: [
      ['better than', 'से बेहतर', 'This phone is better than that one.'],
      ['cheaper than', 'से सस्ता', 'The red one is cheaper than the black.'],
      ['more expensive than', 'से महंगा', 'Flights are more expensive than trains.'],
      ['the best option', 'सबसे अच्छा विकल्प', 'I think this is the best option.'],
      ['On the other hand…', 'दूसरी ओर…', 'On the other hand, it has less storage.'],
    ],
    g: ['Comparatives', 'छोटे शब्द + er + than (cheaper than); लंबे शब्द: more + शब्द + than (more useful than)। good → better, bad → worse।', ['Delhi is bigger than Jaipur.', 'This laptop is more powerful.', 'Today is worse than yesterday.']],
    fill: ['This plan is ___ than the old one.', ['more cheap', 'cheaper', 'cheapest', 'most cheap'], 1, 'छोटा शब्द → cheaper।'],
    practice: 'Phone A has a better camera, phone B has a bigger battery. Which would you buy and why?',
  },
  'i2-3': {
    intro: "Hello storyteller! Today you'll tell a story clearly — first, then, finally — with a little drama.",
    hi: 'आज हम एक कहानी अच्छे से सुनाना सीखेंगे।',
    p: [
      ['First of all…', 'सबसे पहले…', 'First of all, I missed my bus.'],
      ['Then…', 'फिर…', 'Then it started raining heavily.'],
      ['While I was…', 'जब मैं … रहा/रही था/थी', 'While I was waiting, my phone died.'],
      ['Suddenly…', 'अचानक…', 'Suddenly, a stranger offered help.'],
      ['In the end…', 'आख़िर में…', 'In the end, everything was fine.'],
    ],
    g: ['Past continuous + past simple', 'बीच में चल रही बात: was/were + -ing; और उसी बीच हुई घटना: past simple।', ['I was cooking when he called.', 'They were sleeping when it happened.', 'While we were talking, the light went off.']],
    fill: ['I ___ TV when the doorbell rang.', ['watched', 'was watching', 'am watching', 'watch'], 1, 'चल रहा काम → was watching।'],
    practice: 'Tell me a funny or surprising thing that happened to you once.',
  },
  'i2-4': {
    intro: "Hi! Something went wrong with an order? Today you'll complain politely and get it fixed.",
    hi: 'आज हम शिकायत करना और रिफ़ंड माँगना सीखेंगे।',
    p: [
      ["I'm afraid there's a problem", 'माफ़ कीजिए, एक समस्या है', "I'm afraid there's a problem with my order."],
      ['It arrived damaged', 'ये टूटा हुआ आया', 'The mixer arrived damaged.'],
      ["I'd like a refund", 'मुझे रिफ़ंड चाहिए', "I'd like a refund, please."],
      ['Could you replace it?', 'क्या आप इसे बदल सकते हैं?', 'Could you replace it this week?'],
      ['This is the second time', 'ये दूसरी बार हो रहा है', 'This is the second time this happened.'],
    ],
    g: ["I'm afraid…", 'बुरी ख़बर या शिकायत को नरम बनाने के लिए "I\'m afraid…" (डर नहीं, विनम्रता) का इस्तेमाल करते हैं।', ["I'm afraid it's not working.", "I'm afraid I can't accept this.", "I'm afraid the size is wrong."]],
    fill: ["___ the phone you sent is not switching on.", ["I'm afraid", "I'm scared", 'I fear that', 'Sorry for'], 0, 'शिकायत की विनम्र शुरुआत: "I\'m afraid…"।'],
    practice: 'I am the customer care agent. How can I help you today?',
  },
  'a1-1': {
    intro: "Welcome! Idioms make your English sound natural. Today you'll use five everyday idioms.",
    hi: 'आज हम रोज़ के मुहावरे (idioms) सीखेंगे।',
    p: [
      ['a piece of cake', 'बहुत आसान', 'The exam was a piece of cake.'],
      ['hit the road', 'निकल पड़ना', "It's late, let's hit the road."],
      ['under the weather', 'तबीयत थोड़ी ख़राब', "I'm feeling a bit under the weather."],
      ['once in a blue moon', 'कभी-कभार', 'I eat junk food once in a blue moon.'],
      ['break the ice', 'झिझक तोड़ना', 'A joke can break the ice.'],
    ],
    g: ['Using idioms', 'मुहावरों के शब्द नहीं बदलते और उनका असली अर्थ शब्दों से अलग होता है। बातचीत में इस्तेमाल करें, औपचारिक लेखन में कम।', ['That test was a piece of cake.', 'He calls me once in a blue moon.', "Let's hit the road at six."]],
    fill: ['I rarely go to the cinema — only once in a ___ moon.', ['red', 'blue', 'full', 'new'], 1, 'मुहावरा: once in a blue moon।'],
    practice: 'Tell me about something that was a piece of cake for you, and something that was hard.',
  },
  'a1-2': {
    intro: "Hi! Phrasal verbs are everywhere in real English. Today you'll master five that matter at work.",
    hi: 'आज हम काम के phrasal verbs सीखेंगे।',
    p: [
      ['look into', 'जाँच करना', "I'll look into the issue today."],
      ['come up with', 'सोचकर निकालना', 'She came up with a smart idea.'],
      ['put off', 'टालना', "Don't put off the meeting again."],
      ['follow up', 'आगे पूछताछ करना', "I'll follow up with the client."],
      ['run out of', 'ख़त्म हो जाना', 'We ran out of time.'],
    ],
    g: ['Phrasal verbs', 'verb + छोटा शब्द मिलकर नया अर्थ: put off = postpone, look into = investigate। Past में सिर्फ़ verb बदलता है: came up with।', ['He put off the call.', 'Can you look into this?', 'We have run out of milk.']],
    fill: ["Please don't ___ the payment till next month.", ['put off', 'put on', 'put up', 'put in'], 0, 'टालना = put off।'],
    practice: 'Tell me about a time you came up with a solution to a problem.',
  },
  'a1-3': {
    intro: "Hello! Great small talk keeps conversations alive. Today: follow-up questions and tag questions.",
    hi: 'आज हम बातचीत आगे बढ़ाने की कला सीखेंगे।',
    p: [
      ["It's really hot today, isn't it?", 'आज बहुत गर्मी है, है ना?', "It's really hot today, isn't it?"],
      ['How was your weekend?', 'आपका weekend कैसा रहा?', 'Hey, how was your weekend?'],
      ['Oh really? Tell me more', 'अच्छा? और बताइए', 'Oh really? Tell me more about it.'],
      ['That sounds amazing', 'ये तो कमाल लगता है', 'A trip to Ladakh? That sounds amazing!'],
      ['By the way…', 'वैसे…', 'By the way, did you watch the match?'],
    ],
    g: ['Tag questions', 'बात पक्की करने के लिए अंत में छोटा सवाल: positive वाक्य → negative tag (isn\'t it?), negative वाक्य → positive tag (is it?)।', ["You're from Pune, aren't you?", "She can drive, can't she?", "It isn't far, is it?"]],
    fill: ["You live near the station, ___?", ["don't you", 'do you', "aren't you", 'isn’t it'], 0, 'live (present simple, positive) → don\'t you?'],
    practice: "We are standing by the coffee machine at work. Start some small talk with me!",
  },
  'a1-4': {
    intro: "Hi! Today you'll connect your ideas smoothly so you sound fluent and organised.",
    hi: 'आज हम अपने विचारों को जोड़ने वाले शब्द सीखेंगे।',
    p: [
      ['However…', 'हालाँकि…', 'The flat is big. However, it is far.'],
      ['On top of that…', 'इसके अलावा…', 'On top of that, the rent is high.'],
      ['As a result…', 'नतीजतन…', 'As a result, we lost the order.'],
      ['For instance…', 'उदाहरण के तौर पर…', 'For instance, we can use UPI.'],
      ['To sum up…', 'सारांश में…', 'To sum up, the plan works.'],
    ],
    g: ['Linking words', 'विरोध: however, although; जोड़: on top of that, also; नतीजा: as a result, so; उदाहरण: for instance।', ['It rained. As a result, the match stopped.', 'He is smart. However, he is lazy.', 'On top of that, it was free.']],
    fill: ["The traffic was terrible. ___, I missed the train.", ['However', 'As a result', 'For instance', 'Although'], 1, 'नतीजा बताने के लिए "As a result"।'],
    practice: 'Is it better to live in a big city or a small town? Give me two reasons.',
  },
  'a2-1': {
    intro: "Welcome! Today you'll persuade people using conditionals — if we do this, we'll get that.",
    hi: 'आज हम लोगों को मनाना (persuade करना) सीखेंगे।',
    p: [
      ["If we…, we'll…", 'अगर हम … करें, तो हम …', "If we start today, we'll finish early."],
      ['Imagine if…', 'सोचिए अगर…', 'Imagine if every customer came back.'],
      ['The main benefit is…', 'सबसे बड़ा फ़ायदा … है', 'The main benefit is lower cost.'],
      ["Trust me, it's worth it", 'भरोसा कीजिए, ये फ़ायदे का है', "Trust me, it's worth it."],
      ['What do you have to lose?', 'आपका क्या नुक़सान है?', 'Try it free. What do you have to lose?'],
    ],
    g: ['First conditional', 'संभव भविष्य: If + present simple, will + verb। "If" वाले हिस्से में will नहीं आता।', ["If you join, you'll save money.", "If it rains, we'll stay home.", "We'll grow faster if we hire."]],
    fill: ["If you ___ this course, your English will improve fast.", ['will take', 'take', 'took', 'taking'], 1, 'If वाले हिस्से में present simple।'],
    practice: 'Convince me to start exercising every morning. I am very lazy!',
  },
  'a2-2': {
    intro: "Hi! Today you'll present an idea clearly with signposting — so people follow every step.",
    hi: 'आज हम एक आइडिया को अच्छे से प्रेज़ेंट करना सीखेंगे।',
    p: [
      ['Let me start with…', 'मैं … से शुरू करता/करती हूँ', 'Let me start with a quick story.'],
      ['Moving on to…', 'अब … की ओर बढ़ते हैं', 'Moving on to the budget.'],
      ['As you can see…', 'जैसा आप देख सकते हैं…', 'As you can see, sales doubled.'],
      ['The key point is…', 'मुख्य बात … है', 'The key point is speed.'],
      ['Any questions?', 'कोई सवाल?', "That's all from me. Any questions?"],
    ],
    g: ['Signposting', 'प्रेज़ेंटेशन में रास्ता दिखाने वाले वाक्य: शुरू (Let me start with), आगे (Moving on), अंत (To conclude)।', ['First, I will explain the problem.', "Next, let's look at the numbers.", "To conclude, we need your support."]],
    fill: ["___ to the next slide, here are the results.", ['Moving on', 'Moving in', 'Move up', 'Going off'], 0, 'अगले हिस्से पर जाने के लिए "Moving on to…"।'],
    practice: 'Present a one-minute idea to me: a new app or business you would like to start.',
  },
  'a2-3': {
    intro: "Hello negotiator! Today you'll ask for a better deal and meet halfway — politely but firmly.",
    hi: 'आज हम मोल-भाव और समझौता करना सीखेंगे।',
    p: [
      ['Would you consider…?', 'क्या आप … पर विचार करेंगे?', 'Would you consider a lower price?'],
      ["Let's meet halfway", 'बीच का रास्ता निकालते हैं', "Let's meet halfway at fifty thousand."],
      ["That's my final offer", 'ये मेरा आख़िरी ऑफ़र है', "Sorry, that's my final offer."],
      ['If you can…, we can…', 'अगर आप … कर सकें, तो हम …', 'If you can pay now, we can give ten percent off.'],
      ['It works for me', 'मुझे ठीक है', 'Okay, that works for me.'],
    ],
    g: ['Would for softer offers', '"Would" से बात नरम होती है: "Would you accept…?" बेहतर है "Accept…" से।', ['Would you accept twenty thousand?', 'Would it help if we paid early?', 'We would need a discount.']],
    fill: ['___ you consider a two-year contract?', ['Will', 'Would', 'Do', 'Are'], 1, 'नरम प्रस्ताव के लिए "Would you consider…?"।'],
    practice: 'I want to sell you my old bike for forty thousand rupees. Negotiate with me!',
  },
  'a2-4': {
    intro: "Welcome to the debate stage! Today you'll argue a point and sound balanced using hedging.",
    hi: 'आज हम संतुलित तरीके से बहस करना सीखेंगे।',
    p: [
      ['It could be argued that…', 'ये कहा जा सकता है कि…', 'It could be argued that exams are outdated.'],
      ['There is no doubt that…', 'इसमें कोई शक नहीं कि…', 'There is no doubt that phones help us.'],
      ['On the contrary…', 'इसके विपरीत…', 'On the contrary, it saves time.'],
      ['Evidence suggests that…', 'सबूत बताते हैं कि…', 'Evidence suggests that walking improves health.'],
      ['All things considered…', 'सब बातों को देखते हुए…', 'All things considered, I support it.'],
    ],
    g: ['Hedging', 'अपनी बात को बहुत पक्का न दिखाने के लिए: might, could, tends to, it seems that।', ['This might cause problems.', 'Students tend to learn faster online.', 'It seems that people prefer UPI.']],
    fill: ['Social media ___ make teenagers less confident.', ['must', 'might', 'is', 'will surely'], 1, 'hedging के लिए "might"।'],
    practice: 'Debate topic: "Mobile phones should be banned in schools." What is your opinion?',
  },
};

const shuffleIdx = (n, seed) => {
  const a = [...Array(n).keys()];
  let s = seed;
  for (let i = n - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/** Builds full lesson content (same shape as the AI version) from the bank. */
function builtinContent(lessonId) {
  const b = BANK[lessonId];
  if (!b) return null;
  const seed = [...lessonId].reduce((a, c) => a + c.charCodeAt(0), 7);
  const phrases = b.p.map(([en, native, example]) => ({ en, native, example }));
  const opts = (correct, pool) => {
    const others = pool.filter((x) => x !== correct).slice(0, 3);
    const all = [correct, ...others];
    const order = shuffleIdx(all.length, seed + correct.length);
    return { options: order.map((i) => all[i]), answer: order.indexOf(0) };
  };
  const meanings = phrases.map((p) => p.native);
  const english = phrases.map((p) => p.en);
  const orderSentence = phrases.map((p) => p.example).find((s) => { const n = s.split(/\s+/).length; return n >= 4 && n <= 9; }) || phrases[0].example;
  const quiz = [
    { type: 'mcq', question: `What does “${phrases[0].en}” mean?`, ...opts(phrases[0].native, meanings), explanation: `${phrases[0].en} = ${phrases[0].native}` },
    { type: 'fill', question: b.fill[0], options: b.fill[1], answer: b.fill[2], explanation: b.fill[3] },
    { type: 'translate', question: phrases[2].native, ...opts(phrases[2].en, english), explanation: `“${phrases[2].native}” = ${phrases[2].en}` },
    { type: 'listen', audioText: phrases[3].example, question: 'Listen. Which phrase did you hear?', ...opts(phrases[3].en, english), explanation: phrases[3].example },
    { type: 'order', question: 'Put the words in the right order', sentence: orderSentence, words: orderSentence.split(/\s+/) },
    { type: 'match', question: 'Match the English with its meaning', pairs: phrases.slice(0, 4).map((p) => ({ en: p.en, native: p.native })) },
    { type: 'speak', question: 'Say this sentence', text: phrases[1].example },
    { type: 'speak', question: 'Say this sentence', text: phrases[4].example },
  ];
  return {
    version: 'builtin',
    intro: b.intro,
    introNative: b.hi,
    phrases,
    grammar: { title: b.g[0], explanation: b.g[1], examples: b.g[2] },
    practicePrompt: b.practice,
    quiz,
  };
}

module.exports = { builtinContent, BANK };
