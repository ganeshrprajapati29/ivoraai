# Ivora AI — Face-to-face AI English Coach

Flutter app (Android + iOS) + Node.js/MongoDB backend.
User screen pe ek AI tutor (Simli avatar) se video call jaisi baat karta hai, aur call ke baad grammar/fluency feedback milta hai.

## Kaise kaam karta hai

```
Flutter app ──(WhatsApp OTP login, profile, progress)──► Node.js backend ──► MongoDB
     │                                                     │  ├─ apitxt (WhatsApp OTP)
     │                                                     │  ├─ OpenAI (ephemeral key + feedback)
     └── Call screen (WebView: /call page) ◄───────────────┘  └─ Simli (session token)
            ├─ Mic ──► OpenAI Realtime (WebRTC) — sunta hai, sochta hai, bolta hai
            └─ AI ki awaaz ──► Simli avatar — honth sync karke video dikhata hai
```

API keys **sirf backend `.env`** me rehti hain. App ko sirf short-lived tokens milte hain.

## Features
- WhatsApp OTP login (apitxt), resend timer, wrong-attempt limit, rate limiting
- 7-step onboarding: naam, native language, level, goal, interests, daily goal, mic permission
- Live avatar call: lip-sync, interrupt (beech me bolne pe avatar ruk jata hai), live captions, mute, timer
- 9 role-play scenarios (job interview, office, shopping, travel…) — `backend/src/services/scenarios.js` me edit karo
- Call ke baad feedback: overall/fluency/grammar/vocabulary/confidence score, corrections (user ki language me explanation), new words, tips, full transcript
- Progress: streak, XP, weekly chart, average scores, session history
- Free/Premium daily minutes limit (server pe enforce hota hai)
- Account delete (Play Store policy ke liye zaroori)

---

## 0. Sabse aasaan raasta (no coding setup)

**APK (GitHub se apne aap banta hai):** code GitHub repo me push hote hi *Actions* tab me "Build Android APK" chalta hai (~10 min). Wahan se `ivora-ai-apk` download karo:
- `ivora-ai-demo.apk` — bina server ke chalta hai, client demo ke liye (OTP: `123456`)
- `ivora-ai-live.apk` — asli app; tab banta hai jab repo **Settings → Secrets and variables → Actions → Variables** me `API_BASE_URL` set ho

**Backend (Render, free):**
1. mongodb.com/atlas pe free cluster banao → *Connect → Drivers* se connection string copy karo (Network Access me `0.0.0.0/0` allow karo)
2. render.com → **New → Blueprint** → ye GitHub repo chuno (`render.yaml` apne aap padh lega)
3. Render jo values maangega wo bharo: `MONGODB_URI`, `OPENAI_API_KEY`, `SIMLI_API_KEY`, `SIMLI_FACE_ID`, `APITXT_SEND_URL`, `APITXT_API_KEY`, `PUBLIC_BASE_URL` (Render ka URL, jaise `https://ivora-ai-backend.onrender.com`)
4. Deploy hone ke baad `https://<aapka-url>/health` kholo → `{"ok":true}` aana chahiye
5. Wahi URL GitHub variable `API_BASE_URL` me daalo → live APK ban jayega

---

## 1. Backend setup (apne server pe, manual)

Requirements: Node.js 18+, MongoDB (local ya MongoDB Atlas).

```bash
cd backend
npm install
cp .env.example .env     # phir .env me apni keys bharo
npm start                # http://localhost:4000/health
```

`.env` me bharna hai:
| Key | Kahan se |
|---|---|
| `JWT_SECRET` | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `OPENAI_API_KEY` | platform.openai.com |
| `SIMLI_API_KEY`, `SIMLI_FACE_ID` | app.simli.com — wahan Ivora ke liye ek face choose/create karo |
| `APITXT_SEND_URL`, `APITXT_API_KEY` | apitxt panel (neeche dekho) |
| `PUBLIC_BASE_URL` | Aapka backend domain (HTTPS) |

### ⚠️ apitxt WhatsApp OTP — zaroor check karo
apitxt ki public docs mujhe online nahi mili, isliye code **flexible** banaya hai: OTP hamara server khud banata hai aur apitxt se sirf WhatsApp pe bhejta hai.
apitxt panel me jo "Send WhatsApp OTP / message" API URL hai, use `.env` me `APITXT_SEND_URL` me daalo aur values ki jagah placeholders lagao:

- `{API_KEY}` → APITXT_API_KEY
- `{PHONE}` → 919876543210 (country code ke saath)
- `{MOBILE}` → 9876543210
- `{OTP}` → 6-digit code

Example: `https://apitxt.com/api/whatsapp?apikey={API_KEY}&number={PHONE}&otp={OTP}`
POST API ho to `APITXT_METHOD=POST` aur `APITXT_POST_BODY` me JSON template.
Testing ke liye `OTP_DEV_MODE=true` — OTP server logs me print hoga (production me **false** rakhna).

### Deploy
- Kisi bhi VPS (DigitalOcean/AWS/Hostinger) pe `pm2 start src/server.js --name ivora`
- Nginx + HTTPS (Let's Encrypt) **zaroori** hai — mic/WebRTC sirf HTTPS pe chalta hai.

### Premium manually dena (payments lagne tak)
```bash
node scripts/set-premium.js 919876543210 30   # 30 din premium
```

---

## 2. Flutter app setup (aapke computer pe)

Requirements: Flutter 3.24+ , Android Studio / Xcode.

```bash
cd app
bash setup_platforms.sh      # android/ios folders + mic permissions bana dega
flutter run --dart-define=API_BASE_URL=https://api.yourdomain.com
```

Local testing (Android emulator + local backend): `--dart-define=API_BASE_URL=http://10.0.2.2:4000`
(Note: real phone pe call ke liye backend HTTPS pe hona chahiye.)

### iOS extra
`ios/Podfile` me `post_install` block ke andar ye add karo:
```ruby
target.build_configurations.each do |config|
  config.build_settings['GCC_PREPROCESSOR_DEFINITIONS'] ||= ['$(inherited)', 'PERMISSION_MICROPHONE=1']
end
```

### Release build
```bash
flutter build appbundle --dart-define=API_BASE_URL=https://api.yourdomain.com   # Play Store (.aab)
flutter build ipa       --dart-define=API_BASE_URL=https://api.yourdomain.com   # App Store
```
App icon ke liye `flutter_launcher_icons` package use karo. Package name `com.ivoraai.ivora_ai` hai — chahiye to `setup_platforms.sh` me `--org` badlo.

---

## 3. Launch se pehle checklist
- [ ] `OTP_DEV_MODE=false`
- [ ] Backend HTTPS pe
- [ ] Simli face Ivora ka **original/licensed** ho (kisi real insaan ka chehra bina permission ke nahi)
- [ ] Privacy Policy + Terms URL (`--dart-define=PRIVACY_URL=...`) — Play Store pe mandatory
- [ ] Play Console "Data safety" form: phone number, audio (mic) collect hota hai
- [ ] `call.html` me `simli-client` ka version pin karo (testing ke baad)
- [ ] Payments: Google Play Billing / RevenueCat lagao, success pe user `plan=premium` set karo

## 4. Cost ka andaza (per minute call)
OpenAI Realtime + Simli dono per-minute charge karte hain. Free plan ke minutes `FREE_DAILY_MINUTES` se control karo taaki bill control me rahe.

## Folder structure
```
backend/
  src/server.js            Express app
  src/routes/auth.js       WhatsApp OTP send/verify, JWT
  src/routes/user.js       /me, onboarding, progress, delete account
  src/routes/calls.js      call start (tokens), call end (feedback, XP, streak)
  src/services/            openai.js, simli.js, whatsappOtp.js, scenarios.js
  public/call.html         Live avatar call page (WebView me khulta hai)
app/
  lib/main.dart            App entry + login/onboarding/home routing
  lib/screens/             welcome, phone login, OTP, onboarding, home, call, feedback, progress, profile, paywall
  lib/services/            api.dart, app_state.dart
```
