# SkyMap Ontario

Will it rain while you're there? Pick a place in Ontario and the hours you'll be out. SkyMap checks live radar and four forecasts, and gives you one clear answer.

**[Open the map](https://rbt4.github.io/skymapontario/app/)** · **[Check a visit](https://rbt4.github.io/skymapontario/app/#visit)** · **[Android app](https://rbt4.github.io/skymapontario/download/SkyMap-Ontario-latest.apk)** ([checksum](https://rbt4.github.io/skymapontario/download/SkyMap-Ontario-latest.apk.sha256))

![SkyMap Ontario showing live radar over the province](docs/preview.png)

## What it does

- **Visit check.** Choose when you arrive and leave, up to 48 hours ahead. SkyMap checks only that window and makes a picture or short GIF you can send.
- **Live radar and what comes next.** One timeline runs from measured radar to the official short-range forecast. Each part is labelled, so a forecast is never passed off as radar.
- **Seven days ahead.** Four separate forecasts are compared, and SkyMap says how well they agree.
- **Rain chances that learn.** From one to three days ahead, eleven models are combined by a method trained on past forecasts and real Ontario station reports. In testing it cut the error by about 20 to 45%. [How it was tested](verification/LEARNED-BLEND.md).
- **Storms, smoke, air quality and temperature** map layers, plus Environment Canada alerts for your spot.
- **Honest about gaps.** If data is missing, it says so. It never turns missing data into "dry".

It is free, with no account, ads or tracking. Your places stay on your device; see [privacy](https://rbt4.github.io/skymapontario/privacy.html).

Weather data can be late or wrong. SkyMap is independent of the governments of Ontario and Canada, and does not replace official warnings.

## For developers

The website and app are plain HTML, CSS and JavaScript with no build step. Serve the folder and open it:

```bash
python3 -m http.server 8000
```

Before you commit:

```bash
node scripts/prepare-release.mjs    # copies the version from version.json everywhere
node scripts/validate-release.mjs
node scripts/check-visit-window.mjs
node scripts/check-forecast-contract.mjs
```

To build the Android app (JDK 17, Android SDK 35): `./gradlew :android-app:assembleRelease`

| Folder | What is in it |
| --- | --- |
| `index.html`, `assets/` | The front page |
| `app/` | The map. `app.js` is the core, `visit.js` the visit check, `conditions.js` alerts and air quality |
| `android/` | The Android app around the same web code, with background refresh and updates |
| `scripts/`, `verification/` | Checks, and the jobs that score each forecast against what really fell |

More: [fixing a failed build](docs/BUILD_RECOVERY.md) · [Android signing](docs/RELEASE_SIGNING.md) · [how forecasts are scored](verification/README.md) · [data sources](app/ATTRIBUTION.md) · [third-party notices](docs/THIRD_PARTY_NOTICES.md)

The Android signing key is public on purpose, so anyone can build an update. It keeps updates working, but it does not prove who made an APK. Download only from the links above.

## License

[MIT](LICENSE). Third-party components keep their own licenses.

If you like it, [star it on GitHub](https://github.com/rbt4/skymapontario). It helps other people find it.
