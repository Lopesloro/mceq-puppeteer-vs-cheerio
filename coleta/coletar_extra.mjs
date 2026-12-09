// Etapa 1b — reforço do estrato não server-side: sitemap da Terabyte (só acessível com navegador)
// e mais 40 URLs da Pichau (continuação do mesmo sorteio). Mantém os IDs já usados.
import fs from 'node:fs'; import puppeteer from 'puppeteer'; import { UA, CHROME } from './comum.mjs';
const HW = /(placa-de-video|processador|memoria|ssd|placa-mae|fonte|gabinete|cooler|water-cooler)/i;
function amostra(arr, n, seed, skip = 0) { let s = seed; const rnd = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(skip, skip + n); }
const b = await puppeteer.launch({ executablePath: CHROME, headless: true }); const p = await b.newPage(); await p.setUserAgent(UA);
async function texto(u) { await p.goto(u, { waitUntil: 'networkidle2', timeout: 40000 }).catch(() => {}); await new Promise((r) => setTimeout(r, 3000)); return p.content(); }
const robots = await texto('https://www.terabyteshop.com.br/robots.txt');
const sms = [...robots.matchAll(/Sitemap:\s*(\S+)/gi)].map((m) => m[1].replace(/&amp;/g, '&'));
console.log('sitemaps terabyte', sms);
let tb = [];
for (const sm of sms.slice(0, 4)) { const x = await texto(sm); const locs = [...x.matchAll(/(https:\/\/www\.terabyteshop\.com\.br\/produto\/[^<"\s]+)/g)].map((m) => m[1]);
  tb.push(...locs); const filhos = [...x.matchAll(/(https:\/\/www\.terabyteshop\.com\.br\/[^<"\s]*sitemap[^<"\s]*\.xml)/gi)].map((m) => m[1]);
  for (const f of filhos.slice(0, 4)) { const y = await texto(f); tb.push(...[...y.matchAll(/(https:\/\/www\.terabyteshop\.com\.br\/produto\/[^<"\s]+)/g)].map((m) => m[1])); } }
await b.close();
tb = [...new Set(tb)].filter((u) => HW.test(u));
console.log('terabyte candidatas', tb.length);
const quadro = JSON.parse(fs.readFileSync('dados/quadro_amostral.json'));
const pich = JSON.parse(fs.readFileSync('dados/pichau_candidatas.json'));
const novos = [...amostra(tb, 30, 20261122).map((url) => ({ loja: 'terabyte', url })), ...amostra(pich, 40, 20261122, 30).map((url) => ({ loja: 'pichau', url }))];
fs.writeFileSync('dados/quadro_amostral.json', JSON.stringify([...quadro, ...novos], null, 2));
console.log('quadro agora', quadro.length + novos.length);
