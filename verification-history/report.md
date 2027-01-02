# SkyMap Historical Forecast Intelligence — lossless v2

Updated: 2027-01-02T18:44:03.184Z
Runs: 423 · atmospheric analogs: 784

## Archive progress

| Source | Cursor | Successful chunks | Empty chunks | Failures | Scored pairs |
|---|---|---:|---:|---:|---:|
| Best Match | 2026-12-26 | 114 | 0 | 185 | 137628 |
| GEM seamless | 2026-12-26 | 113 | 0 | 188 | 137544 |
| ECMWF IFS 0.25° | 2026-12-26 | 114 | 1 | 181 | 135564 |
| GFS seamless | 2026-12-26 | 113 | 0 | 190 | 137787 |
| ECMWF AIFS | 2026-12-26 | 114 | 19 | 183 | 83763 |
| Atmospheric analogs | 2025-03-01 | 14 | 0 | 409 | 784 |

## +24 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 45968 | 88.7% | 51.9% | 44.4% | 36.7% | 88.7% | 36.6% | 0.14 mm |
| ifs | 45232 | 87.7% | 51.8% | 48.9% | 34.6% | 87.5% | 34.3% | 0.14 mm |
| aifs | 27968 | 85.3% | 60.6% | 56.5% | 33.9% | 85.1% | 33.3% | 0.15 mm |
| best_match | 45920 | 88.2% | 44.2% | 45.8% | 32.2% | 88.7% | 30.7% | 0.16 mm |
| gfs | 45973 | 89.0% | 37.5% | 39.4% | 30.1% | 88.9% | 29.4% | 0.17 mm |

## +48 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 45920 | 83.7% | 60.2% | 59.6% | 31.9% | 83.6% | 31.6% | 0.16 mm |
| best_match | 45872 | 84.2% | 57.6% | 58.8% | 31.6% | 84.3% | 30.9% | 0.15 mm |
| aifs | 27921 | 84.1% | 57.2% | 59.9% | 30.8% | 83.9% | 30.3% | 0.15 mm |
| gfs | 45925 | 84.9% | 52.0% | 57.7% | 30.4% | 84.5% | 30.2% | 0.17 mm |
| ifs | 45188 | 86.4% | 45.9% | 54.1% | 29.8% | 86.2% | 29.4% | 0.15 mm |

## +72 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 45656 | 80.5% | 59.9% | 65.4% | 28.1% | 80.8% | 28.2% | 0.17 mm |
| aifs | 27874 | 83.2% | 54.3% | 62.3% | 28.6% | 83.0% | 28.1% | 0.16 mm |
| best_match | 45836 | 82.5% | 52.5% | 63.3% | 27.5% | 82.7% | 27.1% | 0.16 mm |
| ifs | 45144 | 85.4% | 42.0% | 58.0% | 26.6% | 85.3% | 26.6% | 0.16 mm |
| gfs | 45889 | 83.4% | 47.1% | 62.2% | 26.5% | 83.1% | 26.5% | 0.17 mm |

Missing values are not interpreted as zero. A source that is absent from an early archive period contributes no score for that period. Network/API failures do not advance that source cursor, so the missing chunk is retried later.

Last run: {"at":"2027-01-02T18:44:03.184Z","sources":[{"source":"best_match","status":"caught-up","scored":0},{"source":"gem","status":"caught-up","scored":0},{"source":"ifs","status":"caught-up","scored":0},{"source":"gfs","status":"caught-up","scored":0},{"source":"aifs","status":"caught-up","scored":0}],"regime":{"status":"success","added":56,"chunk":{"startMs":1738368000000,"endMs":1740783600000,"start":"2025-02-01","end":"2025-02-28","next":"2025-03-01","days":28}}}