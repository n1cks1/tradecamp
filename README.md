# tradecamp

## Landing and Cashflow

Run `npm ci` and `npm run dev` for the Vite dev server. Vite compiles the
shared Sass partials and each page's entry point directly. Edit
`src/styles/styles.scss` or `src/styles/cashflow.scss` and their partials.

Use `npm run build` for the static site in `dist` and `npm run preview` to
check it locally. When the Docker preview already occupies port 5173, run
`npm run dev -- --port 5174` for a separate dev server.

### Animated coins

Scroll down and back up through [the ecosystem section](http://127.0.0.1:5173/#ecosystem).
The coins follow the scroll position and reach the reference pose when
the section reaches the top of the viewport. Fast gestures are smoothed
without changing native page scrolling. Rendering follows the browser's
refresh rate and stops after settling or leaving the viewport. Reduced
motion, data saver and browsers without WebGL 2 retain the original WebP.

Browsers with worker WebGL 2 support draw on an OffscreenCanvas in a
dedicated worker. Only one draw is in flight at a time. Scroll events
update the latest target while it runs. Other browsers draw the same
scene on the main thread if WebGL 2 is available.

On wide screens near 30 fps, `src/animations/coins/motion.js` shortens the
path and scales the per-frame travel limit. It uses frame intervals, so it
does not require access to battery information. Both paths meet at the same
central pose. Run `npm test` with Node 22 to check motion at 30–144 Hz,
direction changes, stalls and the projected geometry.

### Production

The **Deploy tradecamp** workflow runs on pushes to `main` or manually on
the selected branch. It runs tests and builds the standard Vite site with
Node 22. It publishes hashed assets first and then replaces both HTML files.
It compares the HTTPS responses from tradecamp.co to the actual build.
Only the production `dist/` directory is sent to the server.

Configure the repository secrets `DEPLOY_HOST`, `DEPLOY_USER`,
`DEPLOY_SSH_KEY` and `DEPLOY_KNOWN_HOSTS`. The optional `DEPLOY_PORT`
defaults to 22. A single Actions secret called `DEPLOY` can also hold
these fields as multiline `NAME=value` entries. Individual secrets take
precedence. Preserve all lines of the private key and the trusted server
host keys. Keep these credentials out of the repository.

## Local Seentics preview

The regular Vite build and dev server do not load the tracker. To test heatmaps,
register `http://127.0.0.1:5173` in a local Seentics instance. Enable heatmaps
and disable session recording. Put the public site ID in `.env.analytics.local`:

```dotenv
VITE_SEENTICS_WEBSITE_ID=<website UUID>
```

Run `npm run build:analytics`. Serve the contents of `dist-ssr/analytics` at
`http://127.0.0.1:5173` with [nginx.analytics.conf](nginx.analytics.conf).
Mount the files read-only at `/usr/share/nginx/html` and the configuration at
`/etc/nginx/conf.d/default.conf`. Bind port 80 to loopback only. The Nginx
container needs the same Docker network as `tc-seentics-web` (4000) and
`tc-seentics-api` (8001). It proxies tracker requests on the landing origin.

Use the Heatmaps tab at [localhost:4000](http://localhost:4000) for both
`/` and `/about.html`. Do not publish this preview build.

### Refreshing the existing local installation

The Docker setup and the refresh utilities live outside the repository in
`~/.local/share/tradecamp-seentics`. In that directory, use `./start` or
`./stop` to control the local stack. To preview changes with analytics:

1. Run `./rebuild` with Docker running. It builds the analytics preview,
   updates the mounted files and starts a temporary layout preview on port 5188.
2. Open [the layout preview](http://127.0.0.1:5188). Wait for all six dimensions
   to appear, then stop the temporary server with Ctrl+C.
3. Run the displayed `python3 backgrounds.py …` command from the same directory.
   Run `python3 check_layouts.py` to check the stored backgrounds.

The helper uses only the built pages and includes styles, images, fonts and
the Seentics click mapper. It generates desktop, tablet and phone backgrounds
for each page. The `.static-heatmaps` marker beside the served HTML prevents
the daily browser capture from replacing these backgrounds. Click and scroll
tracking continue normally. Without the marker, Seentics uses its own capture.
