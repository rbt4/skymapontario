# SkyMap Historical Forecast Intelligence — lossless v2

Updated: 2026-12-06T08:13:04.997Z
Runs: 364 · atmospheric analogs: 0

## Archive progress

| Source | Cursor | Successful chunks | Empty chunks | Failures | Scored pairs |
|---|---|---:|---:|---:|---:|
| Best Match | 2026-11-29 | 98 | 0 | 161 | 135207 |
| GEM seamless | 2026-11-29 | 97 | 0 | 165 | 135123 |
| ECMWF IFS 0.25° | 2026-11-29 | 98 | 1 | 158 | 133143 |
| GFS seamless | 2026-11-28 | 97 | 0 | 165 | 135228 |
| ECMWF AIFS | 2026-11-29 | 98 | 19 | 160 | 81342 |
| Atmospheric analogs | 2022-01-01 | 0 | 0 | 364 | 0 |

## +24 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 45161 | 88.8% | 52.0% | 44.5% | 36.7% | 88.9% | 36.5% | 0.14 mm |
| ifs | 44425 | 87.8% | 52.0% | 49.1% | 34.6% | 87.7% | 34.3% | 0.14 mm |
| aifs | 27161 | 85.4% | 61.3% | 56.8% | 33.9% | 85.2% | 33.2% | 0.15 mm |
| best_match | 45113 | 88.3% | 44.5% | 45.9% | 32.3% | 88.9% | 30.9% | 0.16 mm |
| gfs | 45120 | 89.1% | 37.5% | 39.5% | 30.1% | 89.2% | 29.3% | 0.17 mm |

## +48 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 45113 | 83.8% | 60.0% | 59.8% | 31.7% | 83.8% | 31.2% | 0.16 mm |
| best_match | 45065 | 84.3% | 57.8% | 59.0% | 31.5% | 84.4% | 30.6% | 0.15 mm |
| aifs | 27114 | 84.2% | 57.8% | 60.3% | 30.8% | 84.0% | 30.2% | 0.15 mm |
| gfs | 45072 | 85.0% | 52.0% | 58.0% | 30.2% | 84.6% | 29.8% | 0.17 mm |
| ifs | 44381 | 86.4% | 46.0% | 54.4% | 29.7% | 86.3% | 29.2% | 0.15 mm |

## +72 h historical skill

| Source | N | Accuracy | POD | FAR | CSI | Recency-weighted accuracy | Recency-weighted CSI | Amount MAE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| gem | 44849 | 80.6% | 59.8% | 65.6% | 27.9% | 80.9% | 27.9% | 0.17 mm |
| aifs | 27067 | 83.3% | 54.7% | 62.8% | 28.4% | 83.1% | 27.8% | 0.16 mm |
| best_match | 45029 | 82.5% | 52.5% | 63.6% | 27.4% | 82.8% | 26.7% | 0.16 mm |
| ifs | 44337 | 85.5% | 42.1% | 58.2% | 26.6% | 85.5% | 26.5% | 0.16 mm |
| gfs | 45036 | 83.5% | 46.9% | 62.7% | 26.3% | 83.1% | 25.9% | 0.17 mm |

Missing values are not interpreted as zero. A source that is absent from an early archive period contributes no score for that period. Network/API failures do not advance that source cursor, so the missing chunk is retried later.

Last run: {"at":"2026-12-06T08:13:04.997Z","sources":[{"source":"best_match","status":"success","scored":141,"usable":3456,"chunk":{"startMs":1795737600000,"endMs":1795824000000,"start":"2026-11-27","end":"2026-11-28","next":"2026-11-29","days":2}},{"source":"gem","status":"success","scored":141,"usable":3456,"chunk":{"startMs":1795737600000,"endMs":1795824000000,"start":"2026-11-27","end":"2026-11-28","next":"2026-11-29","days":2}},{"source":"ifs","status":"success","scored":141,"usable":1728,"chunk":{"startMs":1795737600000,"endMs":1795824000000,"start":"2026-11-27","end":"2026-11-28","next":"2026-11-29","days":2}},{"source":"gfs","status":"retry","scored":0},{"source":"aifs","status":"success","scored":141,"usable":1728,"chunk":{"startMs":1795737600000,"endMs":1795824000000,"start":"2026-11-27","end":"2026-11-28","next":"2026-11-29","days":2}}],"regime":{"status":"retry","added":0}}