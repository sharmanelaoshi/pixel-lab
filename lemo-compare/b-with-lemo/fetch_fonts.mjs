// Download the style's fonts (OFL, Google Fonts) into fonts/ and write fonts.css. Run once; not at render time.
import fs from 'fs';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const get = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw new Error(`${u}: HTTP ${r.status}`); return r; };
let out = '', n = 0; fs.mkdirSync('fonts', { recursive: true });
for (const f of ['family=Caveat:wght@500;600&text=' + encodeURIComponent('0123456789:—·apmwaitingstillhome. '), 'family=IBM+Plex+Mono:wght@400&text=' + encodeURIComponent('0123456789:.APMpm ')]) {
  let css = await (await get(`https://fonts.googleapis.com/css2?${f}&display=block`, { headers: { 'User-Agent': UA } })).text();
  for (const u of [...new Set(css.match(/https:\/\/[^)]+/g) || [])]) { const name = `f${n++}.woff2`; fs.writeFileSync('fonts/' + name, Buffer.from(await (await get(u)).arrayBuffer())); css = css.split(u).join('fonts/' + name); }
  out += css;
}
fs.writeFileSync('fonts.css', out);
