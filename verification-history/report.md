# SkyMap Historical Forecast Intelligence — lossless v2

Updated: 2026-12-12T09:56:06.766Z
Runs: 373 · atmospheric analogs: 0

## Archive progress

| Source | Cursor | Successful chunks | Empty chunks | Failures | Scored pairs |
|---|---|---:|---:|---:|---:|
| Best Match | 2026-12-05 | 101 | 0 | 164 | 135639 |
| GEM seamless | 2026-12-05 | 100 | 0 | 168 | 135555 |
| ECMWF IFS 0.25° | 2026-12-05 | 101 | 1 | 161 | 133575 |
| GFS seamless | 2026-12-04 | 100 | 0 | 171 | 135654 |
| ECMWF AIFS | 2026-12-05 | 101 | 19 | 163 | 81774 |
| Atmospheric analogs | 2022-01-01 | 0 | 0 | 373 | 0 |

## +24 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 45305 | 88.8% | 52.0% | 44.5% | 36.7% | 89.0% | 36.6% | 0.14 mm |
| ifs | 44569 | 87.8% | 52.1% | 49.1% | 34.7% | 87.8% | 34.4% | 0.14 mm |
| aifs | 27305 | 85.5% | 61.4% | 56.8% | 34.0% | 85.4% | 33.3% | 0.15 mm |
| best_match | 45257 | 88.3% | 44.5% | 45.9% | 32.3% | 88.9% | 31.0% | 0.16 mm |
| gfs | 45262 | 89.1% | 37.5% | 39.4% | 30.2% | 89.2% | 29.5% | 0.17 mm |

## +48 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 45257 | 83.8% | 60.0% | 59.8% | 31.7% | 83.8% | 31.2% | 0.16 mm |
| best_match | 45209 | 84.3% | 57.8% | 59.0% | 31.5% | 84.5% | 30.7% | 0.15 mm |
| aifs | 27258 | 84.2% | 57.8% | 60.3% | 30.8% | 84.1% | 30.2% | 0.15 mm |
| gfs | 45214 | 85.0% | 52.1% | 58.0% | 30.3% | 84.7% | 29.9% | 0.17 mm |
| ifs | 44525 | 86.5% | 46.1% | 54.4% | 29.7% | 86.4% | 29.3% | 0.15 mm |

## +72 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 44993 | 80.6% | 59.8% | 65.7% | 27.9% | 81.0% | 27.9% | 0.17 mm |
| aifs | 27211 | 83.4% | 54.7% | 62.7% | 28.5% | 83.2% | 27.8% | 0.16 mm |
| best_match | 45173 | 82.6% | 52.6% | 63.6% | 27.4% | 82.8% | 26.8% | 0.16 mm |
| ifs | 44481 | 85.5% | 42.1% | 58.1% | 26.6% | 85.6% | 26.5% | 0.16 mm |
| gfs | 45178 | 83.5% | 47.0% | 62.6% | 26.3% | 83.2% | 26.0% | 0.17 mm |

Missing values are not interpreted as zero. A source that is absent from an early archive period contributes no score for that period. Network/API failures do not advance that source cursor, so the missing chunk is retried later.

Last run: {"at":"2026-12-12T09:56:06.766Z","sources":[{"source":"best_match","status":"success","scored":144,"usable":3456,"chunk":{"startMs":1796256000000,"endMs":1796342400000,"start":"2026-12-03","end":"2026-12-04","next":"2026-12-05","days":2}},{"source":"gem","status":"success","scored":144,"usable":3456,"chunk":{"startMs":1796256000000,"endMs":1796342400000,"start":"2026-12-03","end":"2026-12-04","next":"2026-12-05","days":2}},{"source":"ifs","status":"success","scored":144,"usable":1728,"chunk":{"startMs":1796256000000,"endMs":1796342400000,"start":"2026-12-03","end":"2026-12-04","next":"2026-12-05","days":2}},{"source":"gfs","status":"retry","scored":0},{"source":"aifs","status":"success","scored":144,"usable":1728,"chunk":{"startMs":1796256000000,"endMs":1796342400000,"start":"2026-12-03","end":"2026-12-04","next":"2026-12-05","days":2}}],"regime":{"status":"retry","added":0}}