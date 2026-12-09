// Definições compartilhadas pela triagem e pelo experimento (mesmo seletor-alvo nas duas estratégias).
export const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
export const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const TIMEOUT = 15000;
export const SELETOR = {
  kabum: 'p.font-bold .text-2xl',
  pichau: '[class*="price_vista"]',
  chipart: 'strong._text-primary',
  gigantec: '.product-info-main [data-price-type="AvistaPrice"] .price, .product-info-main [data-price-type="finalPrice"] .price',
  waz: '.vtex-product-price-1-x-sellingPriceValue, [class*="sellingPriceValue"]',
};
export function parsePreco(txt) {
  if (!txt) return null;
  const m = String(txt).replace(/ /g, ' ').match(/R\$\s*([\d.]+,\d{2})/) || String(txt).match(/([\d.]+,\d{2})/);
  return m ? Number(m[1].replace(/\./g, '').replace(',', '.')) : null;
}
export function ehDesafio(status, html) {
  return status === 403 || status === 429 || status === 503 ||
    /Verificação de Segurança|challengeToken|cf-chl|Just a moment|captcha/i.test(html.slice(0, 5000));
}
export const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
// Leitura do valor exibido no DOM renderizado. innerText é a leitura padrão; quando o elemento virou
// um web component com shadow DOM (caso KaBuM: <number-flow-react>), o valor exibido está no atributo data.
export const LER_EXIBIDO = (e) => {
  if (!e) return { texto: null, viaData: null };
  const texto = (e.innerText || '').trim() || null;
  let viaData = null;
  try { const d = JSON.parse(e.getAttribute('data') || 'null'); viaData = d && d.valueAsString ? d.valueAsString : null; } catch {}
  return { texto, viaData };
};
