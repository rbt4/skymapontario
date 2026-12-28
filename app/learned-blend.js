/* SkyMap learned rain chance, 24 to 78 hours ahead.
   Eleven forecast models plus moisture, cloud, wind, pressure and storm energy go
   through two small models trained on past forecasts and Ontario station reports.
   The same file builds the training rows, so the app and the training cannot drift.
   Any gap in the inputs returns null, and the standard blend is used instead. */
(() => {
  'use strict';
  const HOUR = 3600000, TTL = 20 * 60000, MIN_LEAD = 24, MAX_LEAD = 78;
  const API = 'https://api.open-meteo.com/v1/forecast';
  const WET_CODES = new Set([51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,99]);
  const MAIN = ['gem_seamless', 'ecmwf_ifs025', 'gfs_seamless', 'ecmwf_aifs025_single'];
  const EXTRA = ['icon_seamless', 'meteofrance_seamless', 'ukmo_seamless', 'jma_seamless', 'gem_hrdps_continental', 'gem_regional', 'ncep_nbm_conus'];
  // Extra models whose range covers each day ahead. Others are ignored on that day.
  const REACH = { 1: EXTRA, 2: EXTRA.filter(id => id !== 'gem_hrdps_continental'), 3: EXTRA.filter(id => id !== 'gem_hrdps_continental' && id !== 'gem_regional') };
  const CODED = ['gem_seamless', 'gfs_seamless'];
  const GFS = ['dew_point_2m', 'temperature_2m', 'cloud_cover', 'cape', 'lifted_index', 'pressure_msl', 'wind_speed_10m', 'wind_direction_10m'];
  const IFS = ['dew_point_2m', 'temperature_2m', 'cloud_cover', 'pressure_msl', 'wind_speed_10m', 'wind_direction_10m'];

  const ok = value => value !== null && value !== undefined && Number.isFinite(value);
  const amount = value => Math.log1p(5 * value);
  const energy = value => ok(value) ? Math.log1p(Math.max(0, value) / 100) : NaN;
  const sigmoid = z => 1 / (1 + Math.exp(-z));
  const logOdds = p => Math.log(p / (1 - p));
  function mean(series, from, to) {
    let sum = 0, count = 0;
    for (let i = from; i <= to; i++) if (ok(series?.[i])) { sum += series[i]; count++; }
    return count ? sum / count : NaN;
  }

  // get(model, variable) returns an hourly array; hourUtc is the UTC hour of index i.
  function features(get, i, day, hourUtc) {
    const main = MAIN.map(id => get(id, 'precipitation'));
    if (main.some(series => !ok(series?.[i]))) return null;
    const extra = EXTRA.map(id => REACH[day].includes(id) ? get(id, 'precipitation') : null);
    const at = (id, name, offset = 0) => { const value = get(id, name)?.[i + offset]; return ok(value) ? value : NaN; };
    const now = [...main, ...extra].map(series => series?.[i]).filter(ok);
    const near = [...main, ...extra].map(series => mean(series, i - 1, i + 1));
    const nearKnown = near.filter(ok), average = now.reduce((a, b) => a + b, 0) / now.length;
    const share = nearKnown.filter(value => value >= .1).length / nearKnown.length;
    const g = 'gfs_seamless', e = 'ecmwf_ifs025', rad = Math.PI / 180;
    const ifsDry = at(e, 'temperature_2m') - at(e, 'dew_point_2m'), cape = energy(at(g, 'cape'));
    const wind = (id, fn) => at(id, 'wind_speed_10m') * fn(at(id, 'wind_direction_10m') * rad) / 20;
    return [
      ...main.map(series => amount(series[i])),
      ...main.map(series => amount(((series[i - 1] || 0) + (series[i + 1] || 0)) / 2)),
      ...main.map((series, k) => series[i] >= .12 || (CODED.includes(MAIN[k]) && WET_CODES.has(get(MAIN[k], 'weather_code')?.[i])) ? 1 : 0),
      ...main.map(series => amount(mean(series, i - 3, i + 3))),
      ...main.map(series => amount(mean(series, i - 6, i + 6))),
      ...extra.map(series => ok(series?.[i]) ? amount(series[i]) : NaN),
      ...near.slice(MAIN.length).map(value => ok(value) ? amount(value) : NaN),
      share, now.filter(value => value >= .1).length / now.length, amount(average),
      Math.sqrt(now.reduce((a, b) => a + (b - average) ** 2, 0) / now.length),
      at('ncep_nbm_conus', 'precipitation_probability') / 100,
      at(g, 'dew_point_2m') / 10, at(g, 'temperature_2m') / 10, (at(g, 'temperature_2m') - at(g, 'dew_point_2m')) / 5, ifsDry / 5,
      at(g, 'cloud_cover') / 100, at(e, 'cloud_cover') / 100, at('gem_seamless', 'cloud_cover') / 100,
      cape, at(g, 'lifted_index') / 5,
      (at(g, 'pressure_msl') - 1013) / 10, (at(g, 'pressure_msl') - at(g, 'pressure_msl', -3)) / 3,
      (at(e, 'pressure_msl') - at(e, 'pressure_msl', -3)) / 3, (at(e, 'pressure_msl') - at(e, 'pressure_msl', -12)) / 5,
      wind(g, Math.sin), wind(g, Math.cos), wind(e, Math.sin), wind(e, Math.cos),
      Math.sin(hourUtc * 15 * rad), Math.cos(hourUtc * 15 * rad), share * ifsDry / 5, share * cape
    ];
  }

  // model = { mu, sd, w, b0, trees:[[splits:{node:[feature,cut,]}, leaves:{node:value}]] }
  function predict(model, x) {
    // Training used 32-bit numbers, so values that sit exactly on a cutoff need the same rounding.
    x = x.map(value => ok(value) ? Math.fround(value) : value);
    let z = model.w[0];
    for (let k = 0; k < x.length; k++) if (ok(x[k])) z += model.w[k + 1] * Math.max(-6, Math.min(6, (x[k] - model.mu[k]) / model.sd[k]));
    let v = model.b0;
    for (const [splits, leaves] of model.trees) {
      let node = 1;
      // Missing values always go left, exactly as in training.
      while (splits[node]) { const [f, cut] = splits[node]; node = 2 * node + (ok(x[f]) && x[f] >= Math.fround(cut) ? 1 : 0); }
      v += leaves[node];
    }
    return (sigmoid(z) + sigmoid(v)) / 2;
  }

  // Refuse to answer when an input the model relies on is missing.
  function complete(get, i, day) {
    const has = (id, name, offset = 0) => ok(get(id, name)?.[i + offset]);
    return MAIN.every(id => has(id, 'precipitation')) && CODED.every(id => has(id, 'weather_code'))
      && REACH[day].filter(id => !has(id, 'precipitation')).length <= 1
      && has('ncep_nbm_conus', 'precipitation_probability') && has('gem_seamless', 'cloud_cover')
      && GFS.every(name => has('gfs_seamless', name)) && IFS.every(name => has('ecmwf_ifs025', name))
      && has('gfs_seamless', 'pressure_msl', -3) && has('ecmwf_ifs025', 'pressure_msl', -12);
  }

  // Blends the day-1, day-2 and day-3 models by how far ahead the hour really is.
  function chanceAt(get, i, hourUtc, leadHours, pack) {
    if (!pack?.days || !(leadHours >= MIN_LEAD && leadHours <= MAX_LEAD)) return null;
    const position = Math.max(1, Math.min(3, leadHours / 24)), low = Math.floor(position), part = position - low;
    let z = 0, cut = 0;
    for (const [day, weight] of part ? [[low, 1 - part], [low + 1, part]] : [[low, 1]]) {
      if (!complete(get, i, day)) return null;
      const x = features(get, i, day, hourUtc), model = pack.days[day];
      if (!x || !model || model.mu.length !== x.length) return null;
      const p = predict(model, x);
      if (!Number.isFinite(p)) return null;
      z += weight * logOdds(Math.max(.001, Math.min(.999, p))); cut += weight * model.cut;
    }
    return { probability: 100 * sigmoid(z), cut: 100 * cut, leadHours, trained: pack.trained };
  }

  // --- Live loading -----------------------------------------------------------
  function urls(lat, lon) {
    const make = (models, hourly) => `${API}?${new URLSearchParams({ latitude: lat, longitude: lon, timezone: 'UTC', timeformat: 'unixtime', forecast_days: '5', cell_selection: 'land', models: models.join(','), hourly: hourly.join(',') })}`;
    return [
      make([...MAIN, ...EXTRA], ['precipitation']),
      make(['gem_seamless', 'gfs_seamless', 'ecmwf_ifs025'], [...GFS, 'weather_code']),
      make(['ncep_nbm_conus', 'gfs_seamless'], ['precipitation_probability'])
    ];
  }
  // parts are the three responses for one place, with "<variable>_<model>" keys.
  function reader(parts) {
    const times = parts[0]?.hourly?.time;
    if (!Array.isArray(times) || parts.some(part => part?.hourly?.time?.[0] !== times[0])) return null;
    const table = Object.assign({}, ...parts.map(part => part.hourly));
    return { times, get: (id, name) => table[`${name}_${id}`] };
  }
  function lookup(data, target, now, pack) {
    if (!data) return null;
    const hour = Math.round(target / HOUR) * HOUR, i = Math.round((hour / 1000 - data.times[0]) / 3600);
    if (i < 0 || i >= data.times.length) return null;
    return chanceAt(data.get, i, new Date(hour).getUTCHours(), (hour - now) / HOUR, pack);
  }

  const cache = new Map(), pending = new Map();
  const key = (lat, lon) => `${Number(lat).toFixed(2)},${Number(lon).toFixed(2)}`;
  async function warm(lat, lon) {
    const id = key(lat, lon), saved = cache.get(id);
    if (saved && Date.now() - saved.at < TTL) return saved.data;
    if (pending.has(id)) return pending.get(id);
    const task = (async () => {
      const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 12000);
      try {
        const parts = await Promise.all(urls(Number(lat).toFixed(4), Number(lon).toFixed(4)).map(async url => {
          const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.json();
        }));
        const data = reader(parts);
        if (!data) throw new Error('Unexpected forecast shape');
        if (cache.size >= 12) cache.delete(cache.keys().next().value);
        cache.delete(id); cache.set(id, { at: Date.now(), data, results: new Map() });
        window.dispatchEvent?.(new CustomEvent('skymap:learned', { detail: { placeKey: id } }));
        return data;
      } catch (_) { return null; } finally { clearTimeout(timer); pending.delete(id); }
    })();
    pending.set(id, task);
    return task;
  }
  function at(lat, lon, target) {
    const saved = cache.get(key(lat, lon));
    // Forecasts older than three hours are not trusted; the standard blend takes over.
    if (!saved || Date.now() - saved.at > 3 * HOUR) return null;
    const hour = Math.round(new Date(target).getTime() / HOUR), now = Date.now(), slot = `${hour}|${Math.floor(now / 600000)}`;
    if (!saved.results.has(slot)) {
      if (saved.results.size > 2000) saved.results.clear();
      let result = null;
      try { result = lookup(saved.data, hour * HOUR, now, window.SkyMapLearnedModel); } catch (_) {}
      saved.results.set(slot, result);
    }
    return saved.results.get(slot);
  }

  window.SkyMapLearnedBlend = Object.freeze({ warm, at, contract: Object.freeze({ MAIN, EXTRA, REACH, CODED, GFS, IFS, MIN_LEAD, MAX_LEAD, features, predict, complete, chanceAt, urls, reader, lookup }) });
})();
