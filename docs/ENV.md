# Ivora AI — every key and setting

Keys go in **GitHub → Settings → Secrets and variables → Actions → New repository secret**.
On every deploy they are written into the server's `backend/.env`. They are never stored in the code.
Everything marked *(admin)* can also be changed later from the admin console without a redeploy.

## Must have
| Secret | What it is |
|---|---|
| `VPS_HOST`, `VPS_USER`, `VPS_PASSWORD` (or `VPS_SSH_KEY`) | Server login for deploys |
| `OPENAI_API_KEY` | Brain, voice, feedback, lessons. The account needs credits |
| `APITXT_API_KEY` | WhatsApp OTP login |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First owner login for https://ivoraai.io/admin (password 8+ characters) |

## Easiest: paste keys in the admin console
Owner login → **System → API keys**. Paste the Simli, OpenAI, Razorpay or D-ID key and press Save — the server uses it at once
(no redeploy), stores it encrypted and never shows it in full. "Test all services" and "Start a test video call" check them.

## Live calls (Simli Auto — default)
Simli runs the whole tutor: hears the learner, thinks, speaks with a Cartesia **Indian-English** voice and lip-syncs the face.
Only `SIMLI_API_KEY` is needed. Faces and voices per tutor are set in Admin → Tutors & AI:
Ivora = Indian Lady, Meera = Indian Customer Support Lady, Arjun and Kabir = Indian Man.
| Optional | Default |
|---|---|
| `CALL_ENGINE` | `simli_auto` (or `realtime` = OpenAI Realtime brain + Simli/D-ID face; needs OpenAI credits) |
| `SIMLI_LLM_API_KEY` | empty = Simli's managed AI; set an OpenAI key to use `SIMLI_LLM_MODEL` (default gpt-4.1) |
| `SIMLI_TTS_API_KEY` | only for ElevenLabs voices |
| `SIMLI_MODEL`, `SIMLI_MAX_IDLE_TIME`, `SIMLI_STT_LANGUAGE`, `SIMLI_TTS_PROVIDER`, `SIMLI_TTS_MODEL` | fasttalk, 300, en, Cartesia, sonic-turbo-2025-03-07 |

## Video tutor faces (use one or both)
| Secret | What it is |
|---|---|
| `SIMLI_API_KEY`, `SIMLI_FACE_ID` | Simli face (default for all tutors) |
| `SIMLI_FACE_ID_MEERA` / `_ARJUN` / `_KABIR` | Own face per tutor *(admin)* |
| `DID_API_KEY` | D-ID Studio → API key (format `username:password`, sent as Basic auth) |
| `DID_AGENT_ID_FEMALE`, `DID_AGENT_ID_MALE` | D-ID agents (create in D-ID Studio with a female and a male presenter) *(admin)* |
| `DID_AGENT_ID_IVORA` / `_MEERA` / `_ARJUN` / `_KABIR` | Optional: own D-ID agent per tutor *(admin)* |
| `DID_VOICE_FEMALE`, `DID_VOICE_MALE` | Microsoft voices; default `en-IN-NeerjaNeural` / `en-IN-PrabhatNeural` (Indian English) *(admin)* |
| `AVATAR_PROVIDER` | `simli` (default) or `did` *(admin)* |

If the chosen face service has no key, the app automatically uses the other one.

## Payments, push
| Secret | What it is |
|---|---|
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Razorpay (test or live) |
| `FIREBASE_SERVICE_ACCOUNT` | Server push: full text of the service-account `.json` *(or upload it in admin → Firebase & push)* |
| `GOOGLE_SERVICES_JSON` | App push: full text of `google-services.json` (Android package `com.ivoraai.ivora_ai`). Needs a new APK build |

## Optional
| Secret | Default |
|---|---|
| `DOMAIN` | `<server-ip>.sslip.io` (API used by the app) |
| `EXTRA_DOMAINS` | `ivoraai.io www.ivoraai.io admin.ivoraai.io api.ivoraai.io` — served by this backend (admin console + API). Any old site on these names is moved to `/root/ivora-nginx-backup/` |
| `ADMIN_RESET_PASSWORD` | `true` once to reset the owner password to `ADMIN_PASSWORD` |
| `OTP_DEV_MODE` | `false` (never `true` in production) |
| `APITXT_WA_TEMPLATE_NAME`, `APITXT_PROJECT_REF_ID` | apitxt template options |

## Feature switches (optional, default on — also switchable in Admin → App settings → Features)
`FEATURE_VIDEO_CALL`, `FEATURE_VOICE_CHAT`, `FEATURE_ROLEPLAY`, `FEATURE_LESSONS`, `FEATURE_VOCAB`, `FEATURE_LEADERBOARD`,
`FEATURE_BADGES`, `FEATURE_DAILY_CHALLENGE`, `FEATURE_WORD_OF_DAY`, `FEATURE_BANNERS`, `FEATURE_REFERRAL`, `FEATURE_PAYMENTS`,
`FEATURE_COUPONS`, `FEATURE_WALLET`, `FEATURE_HELP_DESK`, `FEATURE_HINDI_HELP` — set to `false` to hide.

## Changed live from the admin console (defaults from .env)
Plans & prices, free/premium daily minutes, call length, wallet top-ups, referral bonuses, features on/off,
maintenance mode, announcement banner, minimum app version, support links, reminders, tutor names/taglines/
styles/voices/faces, AI models, accent and extra rules.
Content (no .env needed): home banners, word of the day, daily challenges, badges, role-play scenarios, voice-chat modes,
onboarding choices, FAQ, pages (privacy/terms/about/refund at ivoraai.io/privacy …), coupons, notification templates,
scheduled pushes and help-desk tickets.
