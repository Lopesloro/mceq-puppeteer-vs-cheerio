// Etapa 1 — monta o quadro amostral a partir dos sitemaps públicos das lojas.
// Só entram páginas de produto de hardware e só caminhos permitidos pelo robots.txt.
import fs from 'node:fs';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const HW = /(placa-de-video|placa-video|processador|memoria|ssd|placa-mae|fonte|gabinete|cooler|water-cooler|hd-)/i;

async function get(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-encoding': 'gzip' } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.text();
}
const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());

async function sitemapUrls(root, depth = 0) {
  const xml = await get(root);
  const all = locs(xml);
  if (/<sitemapindex/i.test(xml) && depth < 2) {
    const out = [];
    for (const s of all.filter((u) => /produto|product|hardware|sitemap/i.test(u)).slice(0, 6)) {
      try { out.push(...(await sitemapUrls(s, depth + 1))); } catch (e) { console.error('falhou', s, e.message); }
    }
    return out;
  }
  return all;
}

function amostra(arr, n, seed) {
  // embaralhamento determinístico (semente fixa) para a seleção ser reproduzível
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}

const lojas = [
  { loja: 'kabum', sitemap: 'https://www.kabum.com.br/sitemap/hardware.xml', filtro: (u) => /\/produto\/\d+/.test(u) },
  { loja: 'pichau', sitemap: 'https://www.pichau.com.br/media/sitemap.xml', filtro: (u) => u.split('/').length === 4 && HW.test(u) && !u.includes('?') },
  { loja: 'chipart', sitemap: 'https://www.chipart.com.br/sitemap.xml', filtro: (u) => HW.test(u) },
  { loja: 'gigantec', sitemap: 'https://www.gigantec.com.br/sitemap.xml', filtro: (u) => HW.test(u) && !u.includes('?') },
  { loja: 'waz', sitemap: 'https://www.waz.com.br/sitemap.xml', filtro: (u) => /\/p$/.test(u) && HW.test(u) },
];

const quadro = [];
for (const l of lojas) {
  try {
    const urls = [...new Set((await sitemapUrls(l.sitemap)).filter(l.filtro))];
    const sel = amostra(urls, 30, 20261122);
    console.log(l.loja, 'candidatas no sitemap:', urls.length, 'sorteadas:', sel.length);
    for (const u of sel) quadro.push({ loja: l.loja, url: u });
  } catch (e) { console.error(l.loja, 'sitemap indisponível:', e.message); }
}
fs.writeFileSync('dados/quadro_amostral.json', JSON.stringify(quadro, null, 2));
console.log('total', quadro.length);
