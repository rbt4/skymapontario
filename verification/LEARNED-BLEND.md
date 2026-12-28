# Learned blend: rain chance 24 to 78 hours ahead

Since version 40.2.0 (December 2026) the hourly rain chance from about one to three days ahead comes from a blend trained on past forecasts and Ontario station reports. Radar, the first 24 hours and everything after 78 hours still use the standard blend.

## What goes in

- Hourly precipitation from eleven models: GEM, ECMWF IFS, GFS, ECMWF AIFS, ICON, Météo-France, UK Met Office, JMA, HRDPS, RDPS and the US National Blend. HRDPS and RDPS are used only for the days they reach.
- The US National Blend's own rain probability.
- Moisture, temperature, cloud, pressure and its change, wind, CAPE and lifted index.

Two learners, a logistic regression and 150 small decision trees, are averaged. There is one pair for each day ahead, blended by the real lead time.

## How it was graded

Archived forecasts from October 2025 to December 2026 at eight cities, compared with ECCC hourly station reports. Every month was graded by a model trained only on earlier months. "Unseen cities" were also left out of training. "Before" is the standard blend without ECCC guidance and WeatherNext, which are not archived.

| Days ahead | Brier before | Brier now | Unseen cities | Months improved | False alarms before / now |
| --- | --- | --- | --- | --- | --- |
| 1 | .0434 | .0338 | .0346 | 8 of 8 | 51% / 40% |
| 2 | .0668 | .0388 | .0394 | 8 of 8 | 67% / 52% |
| 3 | .0741 | .0411 | .0417 | 8 of 8 | 70% / 55% |

The trade: it catches fewer rainy hours (61%, 63% and 59%, against 66%, 74% and 68%). False-alarm and catch rates use the best cutoff found on the same months, so they are slightly flattering. The Brier scores are not affected.

Limits: May to December 2026 was graded, so a full winter is not. CAPE from GEM is left out because the archive drops it in a weather-dependent way.

## Safety

- If a required input is missing, the standard blend is used for that hour. One missing extra model is tolerated.
- `scripts/check-learned-blend.mjs` replays training cases through the app's own code, removes each input in turn, and checks the live feeds daily.
- The reliability lab scores `skymap_learned` and `skymap_blend` on the same hours.
- To retrain: `scripts/train-learned-blend.mjs`. It never publishes by itself.
