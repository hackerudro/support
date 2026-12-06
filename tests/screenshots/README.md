# Screenshots

`npm run test:screens` writes full-page and above-the-fold screenshots here for every
required viewport (1920x1080, 1440x900, 1366x768, 768x1024, 430x932, 390x844, 360x800).

- `<viewport>-top.png` and `<viewport>-full.png`: the real site, built from `config/support.json`.
- `<viewport>-all-methods-*.png`: the test fixture with every payment method enabled.

The PNG files are not committed. Look at them after any visual change.
