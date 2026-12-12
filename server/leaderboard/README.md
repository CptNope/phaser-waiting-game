# Daily Challenge leaderboard

A single PHP file that keeps each day's Daily Challenge scores. The game
reads and posts to it from the results card. It's off until you deploy this
and put its address in `src/config.js`; then each player still chooses
in **Settings → Daily leaderboard** whether to join and under what name.

## What it stores

Per day and name: the best score, guests served, walk-outs and best combo.
For rate limiting, a salted SHA-256 hash of the poster's IP and a post
count per day (never the IP itself). Nothing else, no cookies.

## API

| Request | Answer |
| --- | --- |
| `GET ?date=YYYY-MM-DD` | `{ date, count, top: [{ rank, name, score, served, angry, combo }] }` (top 10) |
| `POST` JSON `{ date, name, score, served, angry, combo }` | `{ ok, rank, best, count, top }` |

Checks: the date is within a day of today (UTC); names are 2-16 letters,
digits, spaces, `_` or `-`; a score has to be plausible for one shift
(at most $20,000 and $120 per guest served); 30 posts per IP per day; each
name keeps its best. CORS answers only the origins in `config.php`.

The game runs in the browser, so someone determined can still post a
made-up score. Treat it as a friendly board.

## Deploying on Cloudways

1. **Application.** Use any PHP application on your server (a new "Custom
   PHP" app is cleanest), PHP 8.1 or newer with `pdo_mysql`.
2. **Upload** `index.php` and `.htaccess` into a folder of the app's
   `public_html`, for example `public_html/leaderboard/` (SFTP, or
   Application Management → Deployment via Git).
3. **Config.** Copy `config.example.php` to `config.php` in the same
   folder and fill in:
   - `dsn`, `user`, `pass`: the application's MySQL credentials from
     Application Management → Access Details. The tables are created on
     the first request.
   - `salt`: a long random string.
   - `origins`: where the game is played. The defaults cover GitHub Pages
     (`https://cptnope.github.io`), itch.io's HTML5 player
     (`https://html-classic.itch.zone`) and `https://jeremyanderson.tech`.
   `.htaccess` keeps `config.php` from being served.
4. **SSL.** The game is served over HTTPS, so the leaderboard must be too
   (Cloudways: SSL Certificate → Let's Encrypt on the app's domain).
5. **Try it:** `curl "https://YOUR-DOMAIN/leaderboard/?date=$(date -u +%F)"`
   should answer `{"date":…,"count":0,"top":[]}`.
6. **Turn it on in the game:** set `LEADERBOARD_URL` in `src/config.js` to
   `https://YOUR-DOMAIN/leaderboard/` and deploy the game.

## Running it locally

```bash
cp config.example.php config.php   # then set 'dsn' => 'sqlite:' . __DIR__ . '/scores.sqlite'
php -S 127.0.0.1:8099
```

and add your local game origin (`http://localhost:8080`) to `origins`.
