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

## Changed live from the admin console (defaults from .env)
Plans & prices, free/premium daily minutes, call length, wallet top-ups, referral bonuses, features on/off,
maintenance mode, announcement banner, minimum app version, support links, reminders, tutor names/taglines/
styles/voices/faces, AI models, accent and extra rules.
