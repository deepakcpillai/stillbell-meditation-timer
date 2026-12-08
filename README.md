# StillBell Meditation Timer

A mobile-friendly meditation timer with custom session lengths and numbered interval bells. Built to make a meditation session easy to set up and share, with no installation required.

**[Try StillBell live](https://stillbell-meditation-timer.deepak-c-pillai.chatgpt.site/)**

<img src="docs/screenshot.png" alt="StillBell mobile interface with session controls, a circular timer, and interval bells" width="390" />

## Features

- Set a custom session length in minutes and seconds.
- Configure up to nine bell intervals at elapsed times within the session.
- Hear one bell when starting, then one chime at the first interval, two at the second, and so on.
- Repeated chimes start two seconds apart so the count is easier to hear.
- Pause, resume, and reset the timer. Completed sessions return to their configured duration.
- Test the bell sound before beginning.
- Share session settings through a link, email, text, or the device share menu.
- Remember settings locally in the browser.
- Request a screen wake lock while running, where the browser supports it.

## Background

StillBell grew out of a simple need: a meditation timer with a flexible schedule and audible markers that can be counted without looking at the screen. It was developed iteratively with Codex, including refinements to mobile audio, editable time fields, session reset behavior, and chime spacing.

## Technology

The main application uses React, TypeScript, Vinext/Vite, Tailwind CSS, and Lucide icons. Bell playback uses an HTML audio element. Settings are saved in local storage and encoded in shareable URL parameters.

The live app is hosted on Sites. This repository showcases its source code and links to that deployment. GitHub Pages is not enabled, and pushing changes here does not automatically update the live app.

## Run Locally

Use Node.js 22.13 or later and pnpm:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by the development server.

To create a production build:

```sh
pnpm build
```

For a lightweight alternative without framework dependencies, serve the standalone version in `docs/`:

```sh
python3 -m http.server 8000 --directory docs
```

Then open http://localhost:8000.

## Source Guide

- `app/page.tsx`: timer state, interval settings, bell playback, and sharing.
- `app/globals.css`: the green theme and global styling.
- `public/`: bell audio, icons, and social preview assets.
- `components/ui/`: reusable interface components.
- `docs/`: standalone HTML/JavaScript version and portfolio screenshot.

## Mobile Audio

Keep the phone unlocked with the page visible during a session. Mobile browsers may suspend timers and audio when the screen locks or the browser moves into the background. Screen wake lock support varies, and it cannot prevent manual locking. Tap Test before starting to check sound playback on your device.
