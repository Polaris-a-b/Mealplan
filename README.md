# Mom's Kitchen

Decides what you eat for lunch or dinner, then helps you cook it or find a place nearby.
Expo (SDK 58), expo-router, TypeScript. Runs on iOS, Android and web.

## Run it

```bash
npm install
npx expo start        # press w for web, or scan the code with a development build
```

With no `.env.local` the app runs on a built-in mock backend (sample data, no network), so it
can be demoed as is. To use the real backend, copy `.env.example` to `.env.local` and set the
two Supabase values. No AI or maps key ever goes in the app; those live in the edge functions.

## Checks

```bash
npm run typecheck     # tsc --noEmit
npm run lint          # expo lint
npm run export:web    # static web build into dist/ (single-page app; serve with a fallback to index.html)
```

## Website and live demo

```bash
npm run build:website   # website/ plus the web app, into dist-website/ (the app sits in dist-website/app/)
```

`scripts/build-website.mjs` exports the web app into a temp folder, copies `website/*` into a
fresh `dist-website/`, puts the export in `dist-website/app/` and then post-processes it so the
demo runs from any sub-folder, inside the landing page's frame: root-absolute `/_expo/` and
`/assets/` paths become relative, a small script in `app/index.html` sets `<base href>` to the
folder it was loaded from and rewrites the address to `/` so the router opens on its first
screen, and the bundle's asset resolver uses `document.baseURI`. The build fails loudly if the
bundle text it patches has changed (an SDK update) or if any root-absolute path is left.
Serve `dist-website/` from any static host; the demo runs on the mock backend.

For a normal deployment of the app at a site root, none of this is needed: the plain
`npm run export:web` output in `dist/` works as is.

## Where things are

- `src/theme` tokens, type scale, and `fonts.ts` (the one file that names font families)
- `src/ui` the component kit ("Operations Kitchen" look, described in `design/DESIGN.md`)
- `src/data` types, the `Api` interface, the mock backend, the Supabase client
- `src/state` the store (prefs, fridge, week log, picks, current dish, potlucks) and its hooks
- `src/nav` the custom tab bar
- `src/app` routes
