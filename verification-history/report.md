# SkyMap Historical Forecast Intelligence — lossless v2

Updated: 2026-12-05T08:27:54.090Z
Runs: 362 · atmospheric analogs: 0

## Archive progress

| Source | Cursor | Successful chunks | Empty chunks | Failures | Scored pairs |
|---|---|---:|---:|---:|---:|
| Best Match | 2026-11-27 | 97 | 0 | 160 | 135066 |
| GEM seamless | 2026-11-27 | 96 | 0 | 164 | 134982 |
| ECMWF IFS 0.25° | 2026-11-27 | 97 | 1 | 157 | 133002 |
| GFS seamless | 2026-11-28 | 97 | 0 | 164 | 135228 |
| ECMWF AIFS | 2026-11-27 | 97 | 19 | 159 | 81201 |
| Atmospheric analogs | 2022-01-01 | 0 | 0 | 362 | 0 |

## +24 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 45114 | 88.8% | 51.8% | 44.6% | 36.6% | 88.9% | 36.3% | 0.14 mm |
| ifs | 44378 | 87.7% | 51.9% | 49.3% | 34.5% | 87.7% | 34.0% | 0.14 mm |
| aifs | 27114 | 85.4% | 61.2% | 57.0% | 33.8% | 85.2% | 33.0% | 0.15 mm |
| best_match | 45066 | 88.3% | 44.4% | 46.0% | 32.2% | 88.9% | 30.7% | 0.16 mm |
| gfs | 45120 | 89.1% | 37.5% | 39.5% | 30.1% | 89.2% | 29.3% | 0.17 mm |

## +48 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 45066 | 83.8% | 59.9% | 59.9% | 31.7% | 83.8% | 31.1% | 0.16 mm |
| best_match | 45018 | 84.3% | 57.7% | 59.1% | 31.4% | 84.4% | 30.5% | 0.15 mm |
| aifs | 27067 | 84.2% | 57.6% | 60.5% | 30.6% | 84.0% | 29.9% | 0.15 mm |
| gfs | 45072 | 85.0% | 52.0% | 58.0% | 30.2% | 84.6% | 29.8% | 0.17 mm |
| ifs | 44334 | 86.4% | 45.9% | 54.5% | 29.6% | 86.3% | 29.0% | 0.15 mm |

## +72 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 44802 | 80.6% | 59.7% | 65.7% | 27.8% | 80.9% | 27.7% | 0.17 mm |
| aifs | 27020 | 83.3% | 54.5% | 62.9% | 28.3% | 83.1% | 27.6% | 0.16 mm |
| best_match | 44982 | 82.5% | 52.5% | 63.7% | 27.3% | 82.8% | 26.6% | 0.16 mm |
| ifs | 44290 | 85.5% | 42.0% | 58.2% | 26.5% | 85.5% | 26.4% | 0.16 mm |
| gfs | 45036 | 83.5% | 46.9% | 62.7% | 26.3% | 83.1% | 25.9% | 0.17 mm |

Missing values are not interpreted as zero. A source that is absent from an early archive period contributes no score for that period. Network/API failures do not advance that source cursor, so the missing chunk is retried later.

Last run: {"at":"2026-12-05T08:27:54.090Z","sources":[{"source":"best_match","status":"retry","scored":0},{"source":"gem","status":"retry","scored":0},{"source":"ifs","status":"retry","scored":0},{"source":"gfs","status":"success","scored":138,"usable":3456,"chunk":{"startMs":1795651200000,"endMs":1795737600000,"start":"2026-11-26","end":"2026-11-27","next":"2026-11-28","days":2}},{"source":"aifs","status":"retry","scored":0}],"regime":{"status":"retry","added":0}}