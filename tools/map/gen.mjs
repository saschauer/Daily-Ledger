// Builds Europe quiz data from Natural Earth (world-atlas) + mledoze/countries (world-countries).
import { readFileSync, writeFileSync } from 'fs';
import { geoConicConformal, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';

const topo = JSON.parse(readFileSync('node_modules/world-atlas/countries-50m.json', 'utf8'));
const countries = JSON.parse(readFileSync('node_modules/world-countries/countries.json', 'utf8'));
const byNum = new Map(countries.map((c) => [String(c.ccn3), c]));

const W = 800, H = 560;
const fc = feature(topo, topo.objects.countries);
const proj = geoConicConformal().rotate([-12, 0]).center([0, 53]).parallels([35, 65]).scale(820).translate([W / 2, H / 2]).clipExtent([[0, 0], [W, H]]).precision(0.3);
const path = geoPath(proj);
const round = (d) => d.replace(/-?\d+\.\d+/g, (n) => Math.round(+n));

const quiz = [], context = [];
for (const f of fc.features) {
  const c = byNum.get(String(f.id).padStart(3, '0'));
  const d = path(f);
  if (!d) continue;
  const rd = round(d);
  if (c && c.region === 'Europe' && c.independent) {
    // Tiny countries get a clickable circle at their centre (like Seterra).
    const area = path.area(f), [cx, cy] = path.centroid(f);
    quiz.push({ id: c.cca3, name: c.name.common, capital: (c.capital || [])[0] || '', d: rd,
      ...(area < 40 ? { dot: [Math.round(cx), Math.round(cy)] } : {}) });
  } else {
    context.push(rd);
  }
}
quiz.sort((a, b) => a.name.localeCompare(b.name));
const meta = { source: 'Natural Earth via world-atlas 2.0.2 (public domain); names and capitals: mledoze/countries via world-countries 5.1.0 (ODbL)', width: W, height: H };
writeFileSync('../../public/data/europe.json', JSON.stringify({ meta, quiz, context }));
console.log('quiz', quiz.length, 'context', context.length, 'bytes', JSON.stringify({ quiz, context }).length);
console.log(quiz.map((q) => q.name + ':' + q.capital).join(', '));
