# GrandTodoApp

**Live:** [grandtodoapp.vercel.app](https://grandtodoapp.vercel.app) · **Code:** [github.com/kvlshah/grandtodoapp](https://github.com/kvlshah/grandtodoapp)

**Your to-dos, on the map.** An open-source, map-first to-do app with the look of an open-world game map: a category legend, speech-bubble pins, purple waypoint routes and a day/night map, all on a real map of wherever you live.

- **Categories as a legend.** Personal, Loved Ones, Errands, Activities, Explore, Stores and Food are built in. Add your own with any icon and color.
- **Lists inside categories**, one level deep, each with a progress bar.
- **Pin anything to a real place.** Search with OpenStreetMap, drop a pin on the map, or use your location.
- **Nearby places.** Activities, Explore, Stores (clothes) and Food suggest real gyms, playgrounds, sports grounds, sights, shops and places to eat around you, from OpenStreetMap. Pin one and it stays on your map.
- **Waypoints.** Tap "Set waypoint" for a driving route line, with distance and time.
- **Today view.** Due and overdue items, the next 7 days, and a legend you can show or hide on the map.
- **Progress HUD.** Today's progress, what's next, the last 7 days, overall progress and a day streak, top right.
- **Day / night map.** A hand-built vector style, no API keys.
- **Game-menu legend.** A full-height panel with a category rail, list rows and a position counter. It starts closed; tap a category to open it, tap the map to close it. Installable as a PWA.
- **Optional Google sign-in with sync** (Supabase), and a short first-run intro.
- **Local-first.** Tasks are saved in your browser first. Signing in with Google syncs them to your account.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. The map starts on a big city guessed from your time zone, or on you if you share your location.

### Google sign-in and sync (optional)

Sign-in and syncing across devices use [Supabase](https://supabase.com) (Auth + Postgres). Without it, the app runs fully local and the sign-in button is hidden.

1. Create a Supabase project. On Vercel, add the **Supabase** integration from the Marketplace, which creates the project and sets the env vars for you.
2. Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL editor. It creates one `user_data` row per user, protected by row-level security.
3. In Supabase, go to **Authentication → Sign In / Providers → Google** and enable it with a Google OAuth client ([create one here](https://console.cloud.google.com/apis/credentials); its redirect URI is the callback URL Supabase shows you).
4. In **Authentication → URL Configuration**, set the Site URL to your domain and add `http://localhost:3000` to the redirect URLs.
5. For local dev, copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or pull them with `vercel env pull`).

When you sign in, tasks on the device are merged with the ones on your account, then every change is saved to Supabase.

## Deploy

Deploy to Vercel with no extra configuration. Add the Supabase integration if you want sign-in and sync.

```bash
npm i -g vercel
vercel
```

## Stack

- [Next.js](https://nextjs.org) (App Router) + React 19
- [Supabase](https://supabase.com) for Google sign-in and sync (optional)
- [MapLibre GL JS](https://maplibre.org) with a custom style over [OpenFreeMap](https://openfreemap.org) vector tiles
- Place search: [Photon](https://photon.komoot.io) · Nearby places: OpenFreeMap tiles + [Overpass API](https://overpass-api.de) · Routing: [OSRM](https://project-osrm.org) public demo server
- [Zustand](https://zustand-demo.pmnd.rs) for state, [Lucide](https://lucide.dev) and [Phosphor](https://phosphoricons.com) icons

> The public Photon, Overpass and OSRM servers are fine for personal use and demos. For heavier traffic, self-host them or swap in a provider in `src/lib/geo.ts` and `src/lib/nearby.ts`.

## Project layout

```
src/lib/mapStyle.ts   day/night map style (edit colors here)
src/lib/nearby.ts     nearby place queries per category
src/lib/seed.ts       built-in categories
src/lib/store.ts      local-first state
src/lib/supabase.ts   Supabase client, auth.ts + sync.ts on top
supabase/schema.sql   table + row-level security for synced data
src/components/       App, MapView, Panel, Rail, Views, Stats, Onboarding, Editor, Modals
```

## Roadmap

- Calendar import (ICS link, then native calendars in a Capacitor build)
- Location reminders ("you're near the store, 3 items")
- Share a list as a link
- Native iOS/Android wrapper

## Credits & disclaimer

Map data © OpenStreetMap contributors, tiles by OpenFreeMap / OpenMapTiles. GrandTodoApp is an independent project inspired by open-world game map UIs. It is not affiliated with or endorsed by any game publisher and uses no game assets.

MIT licensed.
