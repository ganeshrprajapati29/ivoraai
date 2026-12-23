<div align="center">

<img src="docs/readme/banner.png" alt="Ivora AI — Speak English with confidence, face to face with your AI tutor" width="100%" />

<h1>Ivora AI</h1>

<p><b>An AI English-speaking coach for India: live video tutors with Indian-accent voices, a structured course, text chat, adaptive quizzes and instant feedback on every mistake.</b></p>

<p>
  <a href="https://github.com/ganeshrprajapati29/ivoraai/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/ganeshrprajapati29/ivoraai?style=for-the-badge&color=5B6BFF&label=release" /></a>
  <img alt="Platform" src="https://img.shields.io/badge/platform-Android-3DDC84?style=for-the-badge&logo=android&logoColor=white" />
  <img alt="Flutter" src="https://img.shields.io/badge/Flutter-3.x-02569B?style=for-the-badge&logo=flutter&logoColor=white" />
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-18%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" />
  <img alt="MongoDB" src="https://img.shields.io/badge/MongoDB-7-47A248?style=for-the-badge&logo=mongodb&logoColor=white" />
  <img alt="Redis" src="https://img.shields.io/badge/Redis-7-DC382D?style=for-the-badge&logo=redis&logoColor=white" />
</p>

<p>
  <a href="https://ivoraai.io"><b>🌐 Website</b></a> &nbsp;·&nbsp;
  <a href="https://ivoraai.io/download"><b>📲 Download APK</b></a> &nbsp;·&nbsp;
  <a href="https://github.com/ganeshrprajapati29/ivoraai/releases"><b>🏷️ Releases</b></a> &nbsp;·&nbsp;
  <a href="mailto:support@ivoraai.io"><b>✉️ Contact</b></a>
</p>

</div>

---

## Table of contents

- [About](#about)
- [Meet the tutors](#meet-the-tutors)
- [Features](#features)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Repository structure](#repository-structure)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Deployment & CI/CD](#deployment--cicd)
- [API overview](#api-overview)
- [Security & privacy](#security--privacy)
- [Roadmap](#roadmap)
- [Author](#author)
- [License](#license)

---

## About

**Ivora AI** helps Indian learners go from *"I understand English but can't speak it"* to speaking confidently in daily life, at work and in interviews.

Instead of tapping through flashcards, learners **talk face to face with a lifelike AI tutor** on a video call. The tutor listens, replies in a natural Indian-English accent, corrects mistakes kindly, explains them in Hindi when needed and asks the learner to say it again until it sounds right. Between calls, learners follow a city-themed course, chat by text, practise with adaptive quizzes and review the words they picked up.

Ivora is built as a direct alternative to apps like Loora and SpeakX, designed from the ground up for Indian learners:

- 🇮🇳 **Indian context.** Indian accents, Hindi/Hinglish support and real situations: society gate, railway station, job interview, office meeting.
- 🎥 **Face-to-face practice.** Live lip-synced video tutors, not just audio bots.
- 🧠 **Learns the learner.** Each learner's weak spots and frequent mistakes are remembered and practised again.
- 📶 **Works on real-world phones.** Lessons work instantly even without an AI connection, and the app is tuned for slow mobile data.

---

## Meet the tutors

| | Tutor | Specialty | Voice |
|:-:|---|---|---|
| <img src="backend/website/img/ivora.webp" width="64" /> | **Ivora** | Friendly everyday conversation coach | Female · Indian English |
| <img src="backend/website/img/meera.webp" width="64" /> | **Meera** | Patient guide for beginners | Female · Indian English |
| <img src="backend/website/img/arjun.webp" width="64" /> | **Arjun** | Interview & professional English | Male · Indian English |
| <img src="backend/website/img/kabir.webp" width="64" /> | **Kabir** | Casual talk, slang & confidence | Male · Indian English |
| <img src="app/assets/tutors/anaya.webp" width="64" /> | **Anaya** | Confidence & fluency: speak without fear | Female · Indian English |

Tutors, faces, voices and personalities can all be changed from the admin console without an app update.

---

## Features

### 🎥 Live AI tutors
- **Lip-synced video calls** with a real-time avatar (Simli), reply latency of about 2–3 seconds.
- **Indian-accent voices** for every tutor (male and female), loudspeaker routing on Android.
- **Role-play scenarios:** job interview, office, shopping, travel, doctor, restaurant and more.
- **Voice-only mode** and **kids mode** for audio practice.

### 📚 Structured course
- **32 lessons in 8 units**, from *Hello, it's me* to debating, laid out as stops on a city map.
- Every lesson has key phrases with Hindi meanings, a grammar tip and an 8-question quiz: multiple choice, fill-in-the-blank, translation, listening, word order, matching and speaking.
- **Built-in content opens instantly** with no AI call needed. When AI is available, a personalised version is generated in the background.
- **Placement test** with explanations for every answer, plus **certificates** for each completed unit.

### 💬 Text chat with your tutor
- WhatsApp-style chat in English, Hindi or Hinglish.
- **Modes:** free talk, grammar doubts, Hindi → English, interview practice, new words, plus role-play by typing.
- **"Say it better"** cards, reply suggestions, voice typing and read-aloud in the tutor's voice.

### 🎯 Quiz zone (adaptive)
- Admin-editable question bank across grammar, vocabulary, idioms, daily life, office English and common mistakes.
- **Spaced repetition (Leitner boxes).** Wrong answers return in about 10 minutes; right answers return after 1, 3, 7, 16 and 35 days.
- **Adaptive difficulty.** The last 20 answers move the level up (≥ 80% right) or down (< 50% right).
- **AI-generated questions.** When a learner has seen every question for a topic, the AI writes new ones.

### ✍️ Mistake engine
- **40+ rule-based detectors** for common Indian-English mistakes ("Myself Rahul", "I am having two brothers", "since two days", "discuss about", "didn't went" and more). They run instantly and work without AI.
- AI and rule corrections are merged into one clear correction with a **Hindi explanation**.
- **Teach → repeat → confirm loop.** The tutor gives the right sentence and asks the learner to say it again. Repeating it correctly marks the mistake as fixed and earns bonus XP.
- **Personal weak-spot memory.** Each mistake is weighted by how often and how recently it happens (the weight halves every week). The top three are passed to the tutor before every chat and call.

### 📈 Progress & motivation
- XP, streaks, badges, daily goals, weekly leaderboard (city and India-wide).
- Detailed call feedback: fluency, grammar, vocabulary and confidence scores, corrections, new words and a full transcript.
- "My words" vocabulary list built automatically from lessons, calls and chats.

### 👤 Onboarding & accounts
- **WhatsApp OTP login** with no password.
- **Tutor-guided profile setup:** the chosen tutor asks each question in their own voice, reacts to the answers and ends with a personal plan.
- Wallet, referral rewards, Premium plans (Razorpay), push notifications (Firebase) and in-app help desk.

### 🛠️ Admin console
- Dashboard and analytics, learner management, content manager (26 collections), tutors, scenarios, quiz questions, chats and learner-mistake reports.
- **Server keys page.** Every `.env` value can be edited live, is stored encrypted (AES-256-GCM) and shows a live status check per service.
- Feature switches, daily limits, maintenance mode, broadcasts, coupons, certificates and an audit log.

---

## How it works

```mermaid
flowchart LR
    subgraph Phone["📱 Flutter app (Android)"]
        UI[Screens: course · chat · quiz · calls]
        WV[Call page in WebView<br/>Daily call object]
        DEV[Device STT/TTS fallback]
    end

    subgraph Server["🖥️ Node.js API (Docker on VPS)"]
        API[Express REST API]
        BRAIN[AI brain<br/>OpenAI → Gemini → Groq → custom]
        MIST[Mistake engine<br/>rules + AI + memory]
        QZ[Quiz engine<br/>Leitner + adaptive]
        ADM[Admin console]
    end

    DB[(MongoDB)]
    RD[(Redis)]
    SIM[Simli Auto<br/>avatar + voice]
    OTP[WhatsApp OTP]
    PAY[Razorpay]
    FCM[Firebase]

    UI -- HTTPS / JSON --> API
    WV -- WebRTC --> SIM
    API --> BRAIN
    API --> MIST
    API --> QZ
    API --> DB
    API --> RD
    API -- session start --> SIM
    API --> OTP
    API --> PAY
    API --> FCM
    ADM --> API
```

1. The learner signs in with a **WhatsApp OTP** and sets up a profile, guided by their chosen tutor.
2. For a video call, the API starts a **Simli Auto** session with the tutor's face, voice and a system prompt. The prompt includes the learner's level, goal, interests, past-call memories and top mistakes.
3. The app opens the call page, which joins the WebRTC room. The tutor speaks first, listens, replies and corrects mistakes in real time.
4. When the call ends, the transcript is analysed. The learner gets scores, corrections (AI plus rule-based), new words and a short memory for the next call.
5. Lessons, chat and quizzes use the **AI brain**. It tries several providers in turn, so the app keeps working if one of them is down or out of credit.

---

## Tech stack

| Layer | Technology |
|---|---|
| **Mobile app** | Flutter 3 (Dart), Provider, InAppWebView, just_audio, video_player, speech_to_text, flutter_tts, Firebase Messaging, Razorpay |
| **Backend** | Node.js 18+, Express, Mongoose, ioredis, compression |
| **Database & cache** | MongoDB 7, Redis 7 |
| **Real-time video** | Simli Auto (lip-synced avatars), Daily (WebRTC) |
| **AI** | OpenAI (chat, TTS, speech-to-text, Realtime), Google Gemini and Groq as automatic fallbacks |
| **Auth** | WhatsApp OTP, JWT |
| **Payments & push** | Razorpay, Firebase Cloud Messaging |
| **Infra** | Docker Compose, Caddy/Nginx (HTTPS), GitHub Actions (CI, e2e tests, deploy, APK build) |
| **Website & admin** | Static HTML/CSS/JS served by the API (`ivoraai.io`, `admin.ivoraai.io`) |

---

## Repository structure

```
ivoraai/
├── app/                      # Flutter mobile app
│   ├── lib/
│   │   ├── screens/          # Home, course, lesson, chat, quiz, calls, onboarding, login…
│   │   ├── widgets/          # Shared UI (tutor video, quiz widgets, auth layout…)
│   │   ├── services/         # API client, app state, voice (TTS/STT)
│   │   └── config.dart       # Build-time configuration (API_BASE_URL, DEMO…)
│   ├── assets/               # Brand, tutor portraits, tutor loop videos, illustrations
│   └── native/               # Android native code (audio routing)
├── backend/                  # Node.js API
│   ├── src/
│   │   ├── routes/           # auth, user, learn, calls, chat, quiz, mistakes, billing, admin…
│   │   ├── services/         # llm, mistakes, lessonBank, quizBank, simliAuto, tutors, keys…
│   │   └── models/           # Mongoose models
│   ├── admin/                # Admin console (SPA)
│   ├── website/              # Marketing website (ivoraai.io)
│   ├── public/               # Call and voice pages loaded inside the app
│   └── scripts/e2e.js        # End-to-end test suite (runs before every deploy)
├── deploy/                   # docker-compose, install script, Caddyfile
├── docs/                     # Environment reference, asset notes, research
└── .github/workflows/        # CI/CD pipelines
```

---

## Getting started

### Prerequisites

- **Node.js 18+** and **npm**
- **MongoDB 7** (local or Atlas) and **Redis 7** (optional locally; recommended in production)
- **Flutter 3.x** with Android SDK and **Java 17** (for the app)

### 1. Run the backend

```bash
cd backend
npm install
cp .env.example .env        # fill in at least MONGODB_URI and JWT_SECRET
npm run dev                 # http://localhost:4000/health → {"ok":true}
```

The admin console runs at `http://localhost:4000/admin/`. Most third-party keys (Simli, OpenAI, Razorpay, WhatsApp OTP…) can be added later from **Admin → Server keys**, with no restart needed.

### 2. Run the app

```bash
cd app
./setup_platforms.sh        # generates android/ios folders and applies native tweaks
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:4000
```

For a server-free **demo build** (OTP `123456`):

```bash
flutter run --dart-define=DEMO=true
```

### 3. Run the test suite

```bash
cd backend
node scripts/e2e.js         # needs a running MongoDB; AI-dependent steps are skipped automatically without keys
```

---

## Configuration

All configuration lives in `backend/.env` or in **Admin → Server keys**. Values saved there are encrypted and applied live. Full reference: [`docs/ENV.md`](docs/ENV.md).

| Group | Keys (examples) | Purpose |
|---|---|---|
| Core | `PORT`, `MONGODB_URI`, `REDIS_URL`, `JWT_SECRET`, `PUBLIC_BASE_URL` | Server basics |
| Video tutors | `SIMLI_API_KEY`, `SIMLI_FACE_*_ID`, `SIMLI_VOICE_*_ID` | Avatar faces and voices per tutor |
| AI brain | `OPENAI_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `LLM_BASE_URL` | Chat, lessons, quizzes, feedback (automatic fallback) |
| Login | WhatsApp OTP provider keys, `OTP_DEV_MODE` (keep `false` in production) | Passwordless sign-in |
| Payments | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Premium plans and wallet |
| Push | Firebase service account | Notifications and reminders |
| Features | `FEATURE_CHAT`, `FEATURE_QUIZ`, `CHAT_FREE_DAILY`, … | Feature switches and limits |

> **Never commit `.env` or any secret.** Keys belong only in the server `.env`, GitHub Secrets or the encrypted admin key store.

---

## Deployment & CI/CD

Everything is automated with GitHub Actions:

| Workflow | Trigger | What it does |
|---|---|---|
| `deploy-vps.yml` | Push to `main` | Runs the end-to-end suite against a real MongoDB, then deploys the Docker stack to the VPS and checks it is live |
| `build-apk.yml` | Push (analyze) / manual (build) | Runs `flutter analyze`; on manual run builds the release APK and stores it on the `apk-builds` branch |
| `publish-apk.yml` | After an APK build | Publishes the APK to `ivoraai.io/download` |
| `diagnose.yml` | Manual | Read-only health report: containers, logs, provider and AI checks |
| `simli-probe.yml` | Manual | Starts a real tutor session, joins it headlessly and measures audio and video |

**Production stack:** `deploy/docker-compose.yml` runs the API, MongoDB and Redis behind HTTPS. `deploy/install.sh` sets up a fresh server.

---

## API overview

All endpoints are JSON over HTTPS. Learner endpoints need a `Bearer` token from OTP login.

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/send-otp`, `POST /api/auth/verify-otp` |
| Profile | `GET /api/me`, `PATCH /api/me`, `DELETE /api/me`, `GET /api/progress` |
| Course | `GET /api/learn`, `GET /api/learn/lessons/:id`, `POST /api/learn/lessons/:id/complete`, `GET /api/learn/placement` |
| Calls | `POST /api/calls/start`, `POST /api/calls/:id/end`, `POST /api/calls/:id/hint` |
| Chat | `GET/POST /api/chat/threads`, `GET /api/chat/threads/:id`, `POST /api/chat/threads/:id/messages` |
| Quiz | `GET /api/quiz/topics`, `GET /api/quiz/session`, `POST /api/quiz/answer`, `POST /api/quiz/finish` |
| Mistakes | `GET /api/mistakes`, `POST /api/mistakes/check` |
| Voice | `POST /api/voice/say`, `POST /api/voice/compare` |
| Public | `GET /health`, `GET /api/app-config`, `GET /download` |

---

## Security & privacy

- API keys never reach the app. The app only receives short-lived session tokens.
- Server keys saved from the admin console are encrypted at rest with AES-256-GCM.
- OTP rate limiting, wrong-attempt lockout and JWT sessions.
- Learners can delete their account and data from inside the app.
- Admin roles (owner, admin, editor, support) with a full audit log.

---

## Roadmap

- [ ] iOS release on the App Store
- [ ] Play Store listing
- [ ] "My mistakes" screen in the app (the API is ready)
- [ ] Pronunciation scoring per sound
- [ ] Group speaking rooms
- [ ] More regional explanation languages

---

## Author

**Ganesh Prajapati** — founder & developer

- GitHub: [@ganeshrprajapati29](https://github.com/ganeshrprajapati29)
- Website: [ivoraai.io](https://ivoraai.io)
- Email: [support@ivoraai.io](mailto:support@ivoraai.io)

---

## License

**Proprietary — © 2026 Ganesh Prajapati. All rights reserved.**

This source code is published for reference only. Copying, modifying, distributing or using it commercially requires written permission from the author.

<div align="center">
<br/>
<sub>Made with ❤️ in India for every learner who wants to speak English with confidence.</sub>
</div>
