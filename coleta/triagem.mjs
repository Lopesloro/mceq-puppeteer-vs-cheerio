// Etapa 2 — triagem (antes do experimento): gabarito do preço exibido, print e estrato de renderização.
import fs from 'node:fs'; import puppeteer from 'puppeteer'; import * as cheerio from 'cheerio';
import { UA, CHROME, SELETOR, parsePreco, ehDesafio, dormir, LER_EXIBIDO } from './comum.mjs';
const LOJA = process.argv[2];
const quadro = JSON.parse(fs.readFileSync('dados/quadro_amostral.json')).map((q, i) => ({ ...q, id: i + 1 })).filter((q) => q.loja === LOJA && q.id >= Number(process.argv[3] || 0));
const SAIDA = process.argv[3] ? `dados/triagem_${LOJA}_${process.argv[3]}.json` : `dados/triagem_${LOJA}.json`;
fs.mkdirSync('prints/triagem', { recursive: true });
const b = await puppeteer.launch({ executablePath: CHROME, headless: true });
const out = [];
for (const { id, loja, url } of quadro) {
  const i = id - 1;
  const reg = { id, loja, url };
  // 1) HTML bruto (sem JavaScript): decide o estrato
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) });
    const h = await r.text();
    reg.http_status = r.status; reg.html_bytes = h.length;
    reg.bruto_desafio = ehDesafio(r.status, h);
    const $ = cheerio.load(h);
    reg.bruto_preco = parsePreco($(SELETOR[loja]).first().text());
    reg.jsonld_no_bruto = /"@type"\s*:\s*"Offer"[\s\S]{0,400}"price"/.test(h);
  } catch (e) { reg.http_status = 'erro'; reg.bruto_desafio = false; reg.bruto_preco = null; reg.erro_http = e.message; }
  // 2) Página renderizada com espera longa (gabarito) + print para auditoria visual
  const p = await b.newPage(); await p.setUserAgent(UA); await p.setViewport({ width: 1280, height: 900 });
  try {
    await p.goto(url, { waitUntil: 'networkidle2', timeout: 40000 }).catch(() => {});
    await dormir(6000);
    const lido = await p.$eval(SELETOR[loja], new Function('e', 'return (' + LER_EXIBIDO.toString() + ')(e)')).catch(() => ({}));
    reg.gabarito = parsePreco(lido.texto) ?? parsePreco(lido.viaData);
    reg.render_texto_vazio = !lido.texto && !!lido.viaData;
    reg.titulo = (await p.title()).slice(0, 90);
    await p.screenshot({ path: `prints/triagem/${String(i + 1).padStart(3, '0')}_${loja}.png` });
  } catch (e) { reg.gabarito = null; reg.erro_render = e.message; }
  await p.close();
  reg.elegivel = reg.gabarito != null && reg.gabarito > 0;
  reg.estrato = !reg.elegivel ? null
    : reg.bruto_desafio ? 'bloqueio_antibot'
    : reg.bruto_preco === reg.gabarito ? 'server_side' : 'client_side';
  out.push(reg);
  console.log(i + 1, loja, reg.http_status, 'gab', reg.gabarito, 'bruto', reg.bruto_preco, reg.estrato);
  fs.writeFileSync(SAIDA, JSON.stringify(out, null, 2));
  await dormir(2500);
}
await b.close();
