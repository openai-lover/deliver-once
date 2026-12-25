# Local browser validation

The report concerns the production assets built locally. It covers no authenticated session, live sponsor action or public deployment.

## Repeat in a clean checkout

Build the application as described in the main README. Install Google Chrome and use Node 25.9.0. From this directory run the following commands.

```sh
npm ci --ignore-scripts
node check.mjs
```

The script starts a loopback server, blocks third-party requests, uses a disposable browser context and writes a new recheck directory. It requires no API credentials. Server headers reflect the general route in vercel.json when present. The IDE or operating system may need to permit Chrome and local sockets.

## Recorded run

- Google Chrome 159.0.8154.113, 2026-12-25T10:36:45.817Z. 20 full-page views at four viewport sizes. The replay timer is advanced in the test browser for deterministic frames. This does not measure real network latency.
- 30 of 30 trusted clicks changed visible page text. Median 29.05 ms, p95 32.6 ms. The interval starts at the click event and ends at the second animation frame. This is a feedback proxy. The first click and repeated runs are preserved separately in report.json. The 95th percentile is the nearest rank on successful samples.
- 0 views showed horizontal document overflow. A separate 640 × 360 CSS viewport at DPR 2 checks reflow equivalent to 200% at 1280 × 720. The test does not change the browser zoom menu.
- Keyboard focus reached the replay control in 2 Tab presses. The Enter key changed page text — true. Reduced-motion preference was enabled in that profile.
- 0 captured console errors or page exceptions, 0 HTTP error responses and 0 blocked external requests.
- Selected axe-core rules covered initial, fault and evidence states. Detected violations — none in the selected checks. Incomplete rules — color-contrast. 0 frames contain at least one visible link or button with a bounding box under 24 CSS pixels on one axis. This geometric screen includes inline links. It does not resolve spacing exceptions or certify accessibility.

For the full per-frame findings, raw timing observations, rule coverage and asset identifiers, inspect report.json.
