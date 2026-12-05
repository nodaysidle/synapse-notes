                                             
                               =%%#%=              +%@@#. 
                              :%%#%%%.            +@@@@@#. 
                               :%%%%+.            .#@@@@.
                                    -+             *=.
                                      +           *
                                      :-        :=
                                       *...:.:=*   
                                      :-#%@%@%#::                                   
                     --=-.           .-%#%#%#%#%:.              ::
                    =-=-==+=-... .:-#*#%%#%#%#%%#*=.         .===-==
                    .=-=-:           .:@#%#%#%#@-..   .-=+-:.-==-=-=
                                      .-*%%%%%#::               :.
                                      :*......-+                                    
                                     *          * 
                                   .+            +. 
                                 .=*              -*.
                              :@@@@#.             .#%%%%:
                             .%@@@@@-             +%%#%%%.
                              .%@@@-               *#%%%-        
<h1 align="center">Synapse Notes</h1>

<p align="center">
  <strong>A voice notebook for one person, on Android.</strong><br>
  Hold to talk. The note comes back titled, summarised, tagged and illustrated, and you can ask your notes questions.
</p>

<p align="center">
  <a href="https://github.com/nodaysidle/synapse-notes/releases/download/v0.5.2/synapse-notes-0.5.2-debug.apk"><strong>Download v0.5.2 debug APK</strong></a>
  ·
  <a href="https://github.com/nodaysidle/synapse-notes/releases/tag/v0.5.2">v0.5.2 release</a>
  ·
  <a href="https://github.com/nodaysidle/synapse-notes/releases">All releases</a>
</p>

<p align="center">
  <img alt="Android" src="https://img.shields.io/badge/Android-24%2B-AED1A4?style=flat-square&logo=android&logoColor=15372C">
  <img alt="Version" src="https://img.shields.io/badge/v0.5.2-debug-6B6B80?style=flat-square">
  <img alt="React" src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black">
  <img alt="Supabase" src="https://img.shields.io/badge/Backend-Supabase-3FCF8E?style=flat-square&logo=supabase&logoColor=white">
  <img alt="License" src="https://img.shields.io/badge/License-MIT-F0F0F5?style=flat-square">
</p>

## How a note is made

```text
Hold the button, talk, let go
  → the recording is kept on the phone, then uploaded (it waits if you are offline)
  → the server takes over, so you can lock the phone or leave the app
       1. Transcribe      speech to text
       2. Distill         title, summary, tags, to-dos, and what the picture should show
       3. Embed + paint   a 768-d vector for search, and a picture, at the same time
  → the card on the Timeline fills in as each stage finishes
```

| Stage | What happens |
|---|---|
| **Record** | Hold the button at the bottom of the screen and release to keep the take. Slide up to discard. Tap once for hands-free recording. |
| **Transcribe** | The recording becomes text, in the language you spoke. |
| **Distill** | A model writes the title, a short summary, up to three tags, any to-dos you mentioned, and a subject for the picture. |
| **Embed** | A vector is stored with the note. Search by meaning, "Connects to" and Ask all use it. |
| **Paint** | A picture is drawn for the note in one fixed style. If this fails, the note is still complete. |

A recording is never thrown away because a later step failed: a note that fails shows **Try again**, which reuses the stored recording.

Android only (`com.synapse.notes`), sideloaded as a debug APK. There are no accounts and nothing to set up: the first launch signs the phone in anonymously and creates its notebook.

## What's on screen

| Screen | What it is for |
|---|---|
| **Timeline** | Every note, newest first, as a card with its picture, title, summary, tags and to-do count. Search matches words at once and then adds notes related by meaning. |
| **Ask** | Ask a question about what you have recorded. The answer is written only from your notes and lists the ones it used. |
| **Threads** | Notes gathered by tag. Open a thread to read everything you have said on one subject. |
| **Gallery** | Every picture your notes have, newest first. Tap one to see it large, save it to the phone or open its note. |
| **Note** | Picture, summary, to-dos, the recording with speed control, the full text, and the notes it connects to. Edit the title and text, paint a new picture, save the picture to the phone, or delete the note. |

The record button is on the Timeline only, a little below the middle of the screen. Long-press the app icon for a **Record** shortcut that opens the app already recording.

Notes made before 0.5.0 have no summary or tags. The Timeline offers to upgrade them in one tap; that also replaces their pictures, and keeps any title you typed yourself.

## Models

Every model call runs in a Supabase Edge Function. No provider key is in the APK.

| Step | Model | Called through | If it fails |
|---|---|---|---|
| Transcribe | `voxtral-mini-transcribe-3` | Mistral | `openai/gpt-4o-mini-transcribe` on OpenRouter |
| Distill | `deepseek-flash` | DeepSeek | `claude-haiku-5-5` on Anthropic |
| Embed | `google/gemini-embedding-001` (768-d) | OpenRouter | the note is marked failed and can be retried |
| Paint | `black-forest-labs/flux-3-1-image` | OpenRouter | `bytedance-seed/seedream-5-0-flash`, then no picture |
| Ask | `claude-sonnet-5-5` | Anthropic | `deepseek-flash` on DeepSeek |

Overrides are listed in [`supabase/.env.example`](supabase/.env.example). Keep embeddings at 768 dimensions unless you migrate the schema and re-embed every note.

## Stack

| Layer | Technology |
|---|---|
| App | React 18, TypeScript, Vite 5, Tailwind CSS 3 |
| Android | Capacitor 8, `com.synapse.notes` |
| Backend | Supabase: Postgres with pgvector, Storage, Realtime, Edge Functions |
| Models | Mistral, DeepSeek, Anthropic, OpenRouter |

## Install the APK

1. Download [`synapse-notes-0.5.2-debug.apk`](https://github.com/nodaysidle/synapse-notes/releases/download/v0.5.2/synapse-notes-0.5.2-debug.apk) from the [v0.5.2 release](https://github.com/nodaysidle/synapse-notes/releases/tag/v0.5.2).
2. Sideload it on Android 7.0 (API 24) or newer. Allow installs from unknown sources for your file manager or browser.

It is a debug-signed build for testing, not a Play Store release.

Verify the download ([SHA-256 checksum](https://github.com/nodaysidle/synapse-notes/releases/download/v0.5.2/synapse-notes-0.5.2-debug.apk.sha256)):

| Asset | SHA-256 |
|---|---|
| `synapse-notes-0.5.2-debug.apk` | `a556b5b50398f79ac27b8b97d92f40be8a5cd5cdcf372fd8d01a875435843b51` |

```bash
sha256sum -c synapse-notes-0.5.2-debug.apk.sha256
```

**Upgrading.** Android installs this over an existing copy only if both were signed with the same debug key. The v0.4.5 APK attached to its GitHub release was signed with a different key, so over that copy the install is refused. Do not uninstall to get around it: the app signs in anonymously, so a fresh install is a new, empty notebook and the old notes can no longer be reached.

## Run locally

### Requirements

- Node.js 18 or newer, with npm
- A Supabase project, and the Supabase CLI
- JDK 21 and the Android SDK for APK builds

### App

```bash
cd frontend
npm ci
cp .env.example .env
```

In `frontend/.env`:

```dotenv
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-key
```

```bash
npm run typecheck
npm run build
```

### Backend

Provider keys live in Supabase secrets, never in Vite env or the APK.

```bash
cp supabase/.env.example supabase/.env.local   # gitignored; fill in the four keys
supabase secrets set --env-file supabase/.env.local
supabase db push
supabase functions deploy process-note --no-verify-jwt
supabase functions deploy ask-notes --no-verify-jwt
supabase functions deploy semantic-search --no-verify-jwt
supabase functions deploy delete-note --no-verify-jwt
```

The functions are deployed without the gateway's JWT check because they check the caller themselves: each one reads the phone's session token and works only on that phone's notebook.

### Android debug APK

```bash
cd frontend
npm run build
npx cap sync android
cd android
JAVA_HOME=/path/to/jdk-21 ./gradlew assembleDebug
```

The APK is written to `frontend/android/app/build/outputs/apk/debug/app-debug.apk`.

## Repository map

```text
synapse-notes/
├── assets/      # icon artwork
├── frontend/    # React app and the Capacitor Android project
├── supabase/    # Edge Functions and migrations
├── docs/        # release notes and retained engineering notes
├── Scripts/     # release helpers
└── prompts/     # agent prompt templates
```

## License

[MIT](LICENSE)
