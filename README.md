# PulseGrid

PulseGrid is a React Native Expo reflex-arcade concept for the ITS 2127 Advanced
Mobile Developer coursework.

## Current milestone

This milestone includes the branded Play hub, an interactive difficulty
selector, and a playable 30-second reflex arena. Difficulty changes the target
pace and score value. Tapped targets build score and streaks; inactive taps count
as misses. The completion screen reports score, hits, accuracy, and misses.
Completed runs are saved locally, with a persistent personal best, run count,
and best streak displayed in the Play hub. The app uses Expo Router routes in
`src/app`; the Play History screen keeps the 50 most recent rounds on-device.

The app includes mock authentication and persistent local player progress. CRUD is
intentionally omitted from this coursework scope.

## Run locally

```bash
npm install
npm run start
```

Use the Expo Go app to scan the development QR code, or press `a` in the
terminal to launch an Android emulator.

## Authentication

PulseGrid includes mock email/password authentication with a persisted local
session.

- Demo email: `player@pulsegrid.app`
- Demo password: `pulsegrid`
- New accounts can also be registered locally in the app.

This is a coursework prototype and does not provide production-grade account
security or a remote authentication backend.

## Project features

- React Native Expo cross-platform UI
- Expo Router stack navigation
- Global React Context state for authentication
- Loading, error, and retry states
- Three reflex-game difficulty modes
- 30-second rounds and streak scoring
- Persistent personal best and play history with AsyncStorage
- Play-history refresh and aggregate statistics

## Android build

Install the EAS CLI and configure the project if needed:

```bash
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform android --profile preview
```
