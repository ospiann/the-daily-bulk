# The Daily Bulk

Your real gym workouts, turned into a satirical newspaper.

Connect your [Hevy](https://hevy.com) account and get an animated edition about your own training, in English or Spanish. Every story comes from your data: the weight that has not moved in weeks, the leg day that never happened, the exercise you left without saying goodbye.

**Read it:** https://the-daily-bulk.vercel.app (there is a sample edition, no account needed)

## What is inside

- **Two tones:** Light and Hevy. Choose one, or read both.
- **Barbell Wire:** the news of your week.
- **PR & Prejudice:** your personal records.
- **The Ex Files:** the exercises you stopped doing, and what they have to say.
- **Rep Report:** the numbers of the week.
- **Share:** any story, or the whole edition, as a picture made in your browser.

## How it works

- `public/engine/` finds the news. Pure functions, no network and no DOM. They run in the browser.
- `public/app/` draws and plays the edition with plain HTML, CSS and [GSAP](https://gsap.com).
- `app.js` is a small [Hono](https://hono.dev) server. It handles the OAuth login and passes the reads to the Hevy API.

There is no build step and no database. The session travels in an encrypted cookie, and workouts are never stored on the server. More in the [privacy page](https://the-daily-bulk.vercel.app/privacy).

## Run it locally

You need Node 22.9 or later.

```sh
npm install
npm start
```

Open http://localhost:3000. The sample edition works right away, and `/preview` has a gallery of every screen (local only).

To connect a real account, create an OAuth app in Hevy with the callback `http://localhost:3000/oauth/callback`. Then copy `.env.example` to `.env` and fill it in.

Run the tests with `npm test`.

## Deploy to Vercel

1. Import the repository. Vercel detects Hono by itself.
2. Set the four variables of `.env.example`. `APP_URL` is the public address, with `https://`.
3. Add `<APP_URL>/oauth/callback` to your Hevy OAuth app.

## Credits

Made by ospiann. Fonts: Anton, Covered By Your Grace, Libre Franklin and Roboto Serif, under the licenses in `public/fonts`.

Independent companion for Hevy. Not operated, sponsored or endorsed by Hevy.
