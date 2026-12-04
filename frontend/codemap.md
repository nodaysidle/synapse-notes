# frontend/

## Responsibility
The app: a React single-page app that Capacitor wraps into the Android APK. It is not shipped as a website.

## Layout
- `src/` — the app. [Map](src/codemap.md)
- `android/` — the Capacitor Android project. Native code is `MainActivity`, `ImageSaverPlugin` (saves a picture to `Pictures/Synapse Notes`) and `KeepAwakePlugin` (holds the screen on while recording). The version is `versionCode` and `versionName` in `android/app/build.gradle`.
- `capacitor.config.ts` — app id `com.synapse.notes`, web output `dist`.

## Build
`npm run typecheck`, `npm run build`, `npx cap sync android`, then `./gradlew assembleDebug` in `android/` with JDK 21.

## Integration
Talks to Supabase only: the database and Storage through `src/lib/supabase.ts`, Edge Functions through `src/lib/api.ts`. `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are the only configuration; no provider key belongs here.
