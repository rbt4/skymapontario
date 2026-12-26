# SkyMap Historical Forecast Intelligence — lossless v2

Updated: 2026-12-26T13:47:14.965Z
Runs: 406 · atmospheric analogs: 0

## Archive progress

| Source | Cursor | Successful chunks | Empty chunks | Failures | Scored pairs |
|---|---|---:|---:|---:|---:|
| Best Match | 2026-12-19 | 108 | 0 | 182 | 136644 |
| GEM seamless | 2026-12-19 | 107 | 0 | 185 | 136560 |
| ECMWF IFS 0.25° | 2026-12-19 | 108 | 1 | 178 | 134580 |
| GFS seamless | 2026-12-19 | 107 | 0 | 187 | 136803 |
| ECMWF AIFS | 2026-12-19 | 108 | 19 | 180 | 82779 |
| Atmospheric analogs | 2022-01-01 | 0 | 0 | 406 | 0 |

## +24 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 45640 | 88.7% | 51.9% | 44.4% | 36.7% | 88.9% | 36.5% | 0.14 mm |
| ifs | 44904 | 87.8% | 52.0% | 49.0% | 34.6% | 87.7% | 34.3% | 0.14 mm |
| aifs | 27640 | 85.5% | 61.2% | 56.7% | 34.0% | 85.3% | 33.3% | 0.15 mm |
| best_match | 45592 | 88.3% | 44.4% | 45.9% | 32.3% | 88.9% | 30.9% | 0.16 mm |
| gfs | 45645 | 89.1% | 37.6% | 39.4% | 30.2% | 89.1% | 29.6% | 0.17 mm |

## +48 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 45592 | 83.8% | 60.1% | 59.8% | 31.7% | 83.7% | 31.2% | 0.16 mm |
| best_match | 45544 | 84.3% | 57.6% | 59.0% | 31.5% | 84.4% | 30.7% | 0.15 mm |
| aifs | 27593 | 84.2% | 57.7% | 60.1% | 30.8% | 84.1% | 30.3% | 0.15 mm |
| gfs | 45597 | 84.9% | 52.0% | 57.9% | 30.3% | 84.6% | 30.0% | 0.17 mm |
| ifs | 44860 | 86.4% | 46.0% | 54.3% | 29.7% | 86.3% | 29.3% | 0.15 mm |

## +72 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 45328 | 80.6% | 59.9% | 65.6% | 28.0% | 80.9% | 28.0% | 0.17 mm |
| aifs | 27546 | 83.4% | 54.5% | 62.6% | 28.5% | 83.2% | 27.9% | 0.16 mm |
| best_match | 45508 | 82.6% | 52.5% | 63.5% | 27.4% | 82.8% | 26.8% | 0.16 mm |
| ifs | 44816 | 85.5% | 42.1% | 58.1% | 26.6% | 85.5% | 26.5% | 0.16 mm |
| gfs | 45561 | 83.5% | 47.0% | 62.5% | 26.4% | 83.1% | 26.2% | 0.17 mm |

Missing values are not interpreted as zero. A source that is absent from an early archive period contributes no score for that period. Network/API failures do not advance that source cursor, so the missing chunk is retried later.

Last run: {"at":"2026-12-26T13:47:14.965Z","sources":[{"source":"best_match","status":"caught-up","scored":0},{"source":"gem","status":"caught-up","scored":0},{"source":"ifs","status":"caught-up","scored":0},{"source":"gfs","status":"caught-up","scored":0},{"source":"aifs","status":"caught-up","scored":0}],"regime":{"status":"retry","added":0}}