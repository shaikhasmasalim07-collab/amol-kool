# Amul Kool — Animated Beverage Website

A scroll-animated product experience for **Amul Kool** built with vanilla HTML, CSS, JavaScript, and **Firebase** (Authentication + Cloud Firestore), ready for zero-config static deployment on **Vercel**.

## Features
- **96-Frame Canvas Scroll Animation** (`styles.css`, `app.js`, `frames/`)
- **Transparent Fixed Navigation Bar** with scroll-spy & automatic light/dark contrast adaptation
- **Redesigned Campaign Sections** (`campaign.css`, `experience.js`, `assets/`):
  - Brand Introduction with animated metrics & parallax arch visual
  - Asymmetric 3D-tilt Flavour Gallery (`Rose`, `Kesar`, `Elaichi`, `Badam`) with detail modal
  - Why Amul Kool storytelling + interactive `100 ml` / `180 ml` nutrition toggle
  - Interactive `4°C` Chill Ritual dial + Pack selector
  - Golden-hour Lifestyle Story & Community Reviews
  - Flagship Midnight Navy CTA with 3D bottle quartet & pincode lookup
- **Firebase Backend (`firebase-db.js`, `firestore.rules`)**:
  - Email/Password & Google Sign-In, Password Reset, and Account Drawer
  - Guest & Authenticated Pack Orders (`orders`) with live status tracking & cancellation
  - Editable User Profile & Saved Delivery Info (`users/{uid}`)
  - Saved Favourite Flavours & Global Like Counters (`flavour_stats`)
  - Live Community Reviews (`reviews`)
  - Pincode Stock Lookup & Analytics (`stores`, `pincode_checks`)

## Local Development
Double-click `start.bat` or run:
```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1 -Port 8089
```
Then open `http://localhost:8089/`.

## Firebase Setup
See [FIREBASE_SETUP.md](./FIREBASE_SETUP.md) for:
1. Enabling **Email/Password** and **Google** authentication
2. Creating **Cloud Firestore** and publishing [firestore.rules](./firestore.rules)
3. Optionally seeding sample documents in `stores`

## Deploying on Vercel
1. Push this repository to GitHub.
2. Go to [Vercel](https://vercel.com/new) and import `shaikhasmasalim07-collab/amol-kool`.
3. Keep the defaults (**Framework Preset:** `Other`, **Build Command:** empty, **Output Directory:** `.`). `vercel.json` automatically configures immutable caching for `/frames` and `/assets`.
4. Click **Deploy**.
5. **Important for Firebase Auth:** Copy your live Vercel domain (e.g. `amol-kool.vercel.app`) and add it under **Firebase Console → Authentication → Settings → Authorized domains** so Google Sign-In works in production.
