# SkyMap Historical Forecast Intelligence — lossless v2

Updated: 2026-12-19T05:45:07.928Z
Runs: 386 · atmospheric analogs: 0

## Archive progress

| Source | Cursor | Successful chunks | Empty chunks | Failures | Scored pairs |
|---|---|---:|---:|---:|---:|
| Best Match | 2026-12-11 | 104 | 0 | 172 | 136071 |
| GEM seamless | 2026-12-11 | 103 | 0 | 176 | 135987 |
| ECMWF IFS 0.25° | 2026-12-11 | 104 | 1 | 169 | 134007 |
| GFS seamless | 2026-12-11 | 103 | 0 | 178 | 136230 |
| ECMWF AIFS | 2026-12-11 | 104 | 19 | 171 | 82206 |
| Atmospheric analogs | 2022-01-01 | 0 | 0 | 386 | 0 |

## +24 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 45449 | 88.8% | 52.0% | 44.5% | 36.7% | 88.9% | 36.6% | 0.14 mm |
| ifs | 44713 | 87.8% | 52.1% | 49.0% | 34.7% | 87.8% | 34.5% | 0.14 mm |
| aifs | 27449 | 85.5% | 61.5% | 56.7% | 34.1% | 85.4% | 33.4% | 0.15 mm |
| best_match | 45401 | 88.3% | 44.5% | 45.9% | 32.3% | 88.9% | 31.0% | 0.16 mm |
| gfs | 45454 | 89.1% | 37.6% | 39.4% | 30.2% | 89.2% | 29.6% | 0.17 mm |

## +48 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 45401 | 83.8% | 60.1% | 59.8% | 31.8% | 83.8% | 31.3% | 0.16 mm |
| best_match | 45353 | 84.3% | 57.7% | 59.0% | 31.5% | 84.5% | 30.7% | 0.15 mm |
| aifs | 27402 | 84.3% | 57.9% | 60.2% | 30.9% | 84.1% | 30.4% | 0.15 mm |
| gfs | 45406 | 85.0% | 52.0% | 57.9% | 30.3% | 84.7% | 30.0% | 0.17 mm |
| ifs | 44669 | 86.5% | 46.2% | 54.3% | 29.8% | 86.4% | 29.4% | 0.15 mm |

## +72 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 45137 | 80.6% | 59.9% | 65.6% | 28.0% | 81.0% | 28.0% | 0.17 mm |
| aifs | 27355 | 83.4% | 54.8% | 62.6% | 28.6% | 83.2% | 28.0% | 0.16 mm |
| best_match | 45317 | 82.6% | 52.6% | 63.5% | 27.4% | 82.9% | 26.9% | 0.16 mm |
| ifs | 44625 | 85.5% | 42.2% | 58.0% | 26.6% | 85.6% | 26.7% | 0.16 mm |
| gfs | 45370 | 83.5% | 47.1% | 62.4% | 26.4% | 83.2% | 26.2% | 0.17 mm |

Missing values are not interpreted as zero. A source that is absent from an early archive period contributes no score for that period. Network/API failures do not advance that source cursor, so the missing chunk is retried later.

Last run: {"at":"2026-12-19T05:45:07.928Z","sources":[{"source":"best_match","status":"retry","scored":0},{"source":"gem","status":"retry","scored":0},{"source":"ifs","status":"retry","scored":0},{"source":"gfs","status":"retry","scored":0},{"source":"aifs","status":"retry","scored":0}],"regime":{"status":"retry","added":0}}