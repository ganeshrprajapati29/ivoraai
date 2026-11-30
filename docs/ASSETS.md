# Ivora AI — designer artwork map

Source folder (designer): `E:\Local c drive\Bolbuddy project\bolbuddy\assets`
In the app: `app/assets/…` (resized + converted to WebP; videos re-encoded, muted, 360–540 px).

| Screen | Artwork used |
|---|---|
| App icon (Android/iOS) | `logo/3.png` V tile → white V on cyan→violet gradient (adaptive icon) |
| Launch screen + in-app splash | `logo/3.png` V tile + `logo/logo 1 png.png` wordmark |
| Welcome | `videos/onboarding/welcome-hero.mp4` (looping), 4 tutor portraits |
| Phone login | `illustrations/phone_otp.webp` |
| OTP | `illustrations/secure_login.webp` |
| Name | Ivora tutor video (`videos/avatars/a1.webm`) |
| Choose tutor (setup + Profile → Your tutor) | tutor full characters; selected tutor plays its video |
| Manual setup steps | `ai_tutor`, `language`, `assessment`, `goal`, `roleplay`, `daily_goal`, `pronunciation` illustrations |
| Plan + reminder | 3D `target`, `minutes`, `lessons`, `vocabulary`, `trophy`; `notifications` illustration |
| Every screen background | `images/backgrounds/bg_mesh_light.webp` |
| Home | tutor video in the hero card, 3D `streak`/`xp` pills, 3D task icons, role-play cards (4 square illustrations + stage photos) |
| Learn | level banner photos (`stage_speaking`, `stage_listening`, `stage_interview`, `stage_professional`), 3D `certificate`, `assessment` illustration |
| Level test | `assessment` illustration + tutor |
| Lesson result | 3D `trophy`, `certificate`, `saved` |
| Video call (connecting) | tutor portrait (server: `backend/public/tutors/*.webp`) |
| Call report | tutor portrait, 3D `grammar`, `vocabulary`, `target`, `saved` |
| Progress | `progress` illustration, 3D `streak`, `minutes`, `xp`, `vocabulary`, `trophy` |
| My words | `saved_words`, `vocabulary` illustrations |
| Leaderboard | 3D `trophy` |
| Invite friends | `images/goals/goal_daily.webp` photo, 3D `premium` |
| Certificates | `images/certification/certificate_hero.webp`, 3D `certificate`, `lesson` illustration |
| Voice chat (ChatGPT/Gemini style) | orb = Mixkit video 51105 (clouds, circle crop) — `backend/public/voice/orb.mp4` + `app/assets/video/voice_orb.mp4`; mode cards use `kids_learning`, `daily_goal`, `lesson`, `interview`, `roleplay`; steps use 3D `pronunciation`, `translate`, `roleplay`, `grammar` |
| Premium | `videos/premium/premium-hero.mp4`, 3D `premium` crown |
| Notifications | 3D icons per type, `notifications` illustration when empty |
| Profile | tutor video, 3D icon on every row |

## Tutors
| Tutor | Portrait | Video |
|---|---|---|
| Ivora | `avatars/professional/avatar.png` | `videos/avatars/a1.webm` |
| Meera | `avatars/mentor/avatar.png` | `videos/avatars/a3.mp4` |
| Arjun | `avatars/professional/professional-friendly-aadi-arjun.png` | `videos/avatars/AI_helps_speak_English_confidently_….mp4` |
| Kabir | `avatars/friend/friend-alt.png` | `videos/avatars/Aadi_helping_speak_English_….mp4` |

The live video call uses Simli faces (`SIMLI_FACE_ID_*`). Create those faces in Simli from the same four portraits so the call matches the app.

## Not used (and why)
- `Progress.png`, `Session Summary.png`, `Stage Detail.png`, `Certification.png`, `Goal Selection.jpg`, `Login Signup auth.jpg` — full screen mock-ups with text baked in; used as design reference only.
- `ai_coach`, `ai_image`, `english_apeaking`, `English_listening`, `English_speaking_practice`, `AI_grammer_practice`, `AI_english_interview`, `office_meeting`, `ai speaking hero`, `AI_language` — similar to images already used; kept out to keep the APK small.
- `avatars/friend/avatar.png`, `friend-1/2/3`, `friendly-aadi`, `mentor-maya-alt`, `corporate-communication-expert`, `modern-mentor` — spare characters (ready for a 5th/6th tutor).
- `videos/avatars/a2.webm`, `welcome-onboarding-vertical.mp4` — spare clips.
- `icons/*.svg` (flat line icons) — the 3D set is used instead.
