// Etapa 3 — experimento pareado: cada URL elegível é coletada pelas duas estratégias, 3 repetições,
// ordem A/B sorteada a cada repetição, mesma máquina/rede/user-agent/timeout/seletor.
import fs from 'node:fs'; import puppeteer from 'puppeteer'; import * as cheerio from 'cheerio';
import { UA, CHROME, TIMEOUT, SELETOR, parsePreco, ehDesafio, dormir, LER_EXIBIDO } from './comum.mjs';
const ler = new Function('e', 'return (' + LER_EXIBIDO.toString() + ')(e)');

const amostra = JSON.parse(fs.readFileSync('dados/amostra.json'));
let s = 424242; const rnd = () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const b = await puppeteer.launch({ executablePath: CHROME, headless: true });

async function estrategiaA(u) {
  const t0 = performance.now(); const ctx = await b.createBrowserContext(); const p = await ctx.newPage();
  await p.setUserAgent(UA);
  try {
    let status = null;
    const resp = await p.goto(u.url, { waitUntil: 'domcontentloaded', timeout: TIMEOUT }).catch((e) => { if (/timeout/i.test(e.message)) throw e; return null; });
    status = resp ? resp.status() : null;
    const resto = Math.max(500, TIMEOUT - (performance.now() - t0));
    // espera o seletor-alvo ter um preço (scripts executados); se não vier, classifica a falha
    const ok = await p.waitForFunction((sel) => { const e = document.querySelector(sel); return e && (/\d+,\d{2}/.test(e.innerText || '') || /valueAsString/.test(e.getAttribute('data') || '')); },
      { timeout: resto }, SELETOR[u.loja]).then(() => true).catch(() => false);
    const html = await p.content();
    const lido = ok ? await p.$eval(SELETOR[u.loja], ler) : {};
    return { status, preco: parsePreco(lido.texto), preco_alt: parsePreco(lido.texto) ?? parsePreco(lido.viaData), ms: performance.now() - t0, desafio: !ok && ehDesafio(status ?? 200, html), timeout: !ok && performance.now() - t0 >= TIMEOUT - 50 };
  } catch (e) {
    return { status: null, preco: null, ms: performance.now() - t0, desafio: false, timeout: /timeout/i.test(e.message), erro: e.message };
  } finally { await ctx.close(); }
}

async function estrategiaB(u) {
  const t0 = performance.now();
  try {
    const r = await fetch(u.url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(TIMEOUT) });
    const h = await r.text(); const $ = cheerio.load(h);
    const pr = parsePreco($(SELETOR[u.loja]).first().text());
    return { status: r.status, preco: pr, preco_alt: pr, ms: performance.now() - t0, desafio: ehDesafio(r.status, h), timeout: false };
  } catch (e) {
    return { status: null, preco: null, ms: performance.now() - t0, desafio: false, timeout: /timeout|abort/i.test(e.name + e.message), erro: e.message };
  }
}

function classifica(r, gab) {
  if (r.preco != null && Math.abs(r.preco - gab) < 0.005) return { sucesso: 1, falha: null };
  if (r.desafio) return { sucesso: 0, falha: 'bloqueio_captcha' };
  if (r.timeout) return { sucesso: 0, falha: 'timeout' };
  if (r.preco == null) return { sucesso: 0, falha: 'seletor_ausente' };
  return { sucesso: 0, falha: 'valor_divergente' };
}

const linhas = []; const inicio = new Date().toISOString();
for (let rep = 1; rep <= 3; rep++) {
  for (const u of amostra) {
    const ordem = rnd() < 0.5 ? ['A', 'B'] : ['B', 'A'];
    for (const est of ordem) {
      const r = est === 'A' ? await estrategiaA(u) : await estrategiaB(u);
      const c = classifica(r, u.gabarito);
      const cAlt = classifica({ ...r, preco: r.preco_alt }, u.gabarito);
      linhas.push({ id: u.id, loja: u.loja, estrato: u.estrato, jsonld_no_bruto: u.jsonld_no_bruto, rep, estrategia: est,
        ordem: ordem.join(''), carimbo: new Date().toISOString(), http_status: r.status, preco_extraido: r.preco,
        gabarito: u.gabarito, sucesso: c.sucesso, falha: c.falha, sucesso_alt: cAlt.sucesso, ms: Math.round(r.ms) });
      await dormir(1500); // intervalo mínimo entre requisições (as URLs são intercaladas por loja)
    }
    fs.writeFileSync('dados/medicoes.json', JSON.stringify({ inicio, linhas }, null, 2));
  }
  console.log('repetição', rep, 'concluída', new Date().toISOString());
}
await b.close();
const csv = ['id,loja,estrato,jsonld_no_bruto,rep,estrategia,ordem,carimbo,http_status,preco_extraido,gabarito,sucesso,falha,sucesso_alt,ms',
  ...linhas.map((l) => Object.values(l).join(','))].join('\n');
fs.writeFileSync('dados/medicoes.csv', csv);
console.log('fim', linhas.length, 'medições');
