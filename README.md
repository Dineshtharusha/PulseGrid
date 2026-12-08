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

Authentication and CRUD are intentionally out of scope for this milestone.

## Run locally

```bash
npm install
npm run start
```

Use the Expo Go app to scan the development QR code, or press `a` in the
terminal to launch an Android emulator.
