import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';

// GeoMet compares WMS times as exact text. A frame sent as 12:00:00.000Z is answered with an
// XML error instead of a tile, which blanks every weather layer. Run the shipped code itself.
const files = ['app/app.js', 'app/accuracy-engine.js', 'assets/site.js'];
const slice = (source, start, file) => {
  const from = source.search(start);
  assert.ok(from >= 0, `${file}: ${start} not found`);
  const end = source.indexOf('\n  }\n', from);
  return source.slice(from, end + 5);
};

const expanders = await Promise.all(files.map(async file => {
  const source = await fs.readFile(file, 'utf8');
  const period = source.includes('function parsePeriod') ? 'parsePeriod' : 'durationMinutes';
  const helper = source.match(new RegExp(`  function ${period}\\(value\\) \\{(?:.*\\}\\n|[\\s\\S]*?\\n  \\}\\n)`))[0];
  const code = `${helper}\n${slice(source, /  const wmsTime ?=/, file)}\nexpandTimes`;
  return [file, vm.runInNewContext(code)];
}));

for (const [file, expandTimes] of expanders) {
  for (const value of ['2026-12-26T12:48:00Z/2026-12-26T13:00:00Z/PT6M', '2026-12-26T12:54:00Z,2026-12-26T13:00:00Z', '2026-12-26T13:00:00Z']) {
    const times = [...expandTimes(value)];
    assert.ok(times.length, `${file}: no times from ${value}`);
    assert.equal(times.at(-1), '2026-12-26T13:00:00Z', `${file}: ${value}`);
    for (const time of times) assert.match(time, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/, `${file}: GeoMet rejects ${time}`);
  }
}

// --live also asks GeoMet for a tile at the exact time each file would request.
if (process.argv.includes('--live')) {
  const geomet = 'https://geo.weather.gc.ca/geomet';
  const get = query => fetch(`${geomet}?${new URLSearchParams(query)}`, { cache: 'no-store', signal: AbortSignal.timeout(30000) });
  for (const layer of ['RADAR_1KM_RRAI', 'Radar_1km_RainPrecipRate-Extrapolation', 'HRDPS.CONTINENTAL.DIAG_PR_PT1H']) {
    const xml = await (await get({ service: 'WMS', version: '1.3.0', request: 'GetCapabilities', layer })).text();
    const dimension = xml.match(/<Dimension name="time"[^>]*>([^<]+)</)?.[1];
    assert.ok(dimension, `${layer}: no time dimension`);
    for (const [file, expandTimes] of expanders) {
      const time = [...expandTimes(dimension)].at(-1);
      const tile = await get({ service: 'WMS', version: '1.3.0', request: 'GetMap', layers: layer, styles: '', format: 'image/png', transparent: 'true', width: 256, height: 256, crs: 'EPSG:3857', bbox: '-8922952.93,5479006.18,-8766409.89,5635549.22', time });
      assert.match(tile.headers.get('content-type') || '', /^image\/png/, `${file}: GeoMet refused ${layer} at ${time}`);
    }
    console.log(`✓ ${layer} tiles load at the times the product requests`);
  }
}
console.log('✓ WMS time format check passed');
