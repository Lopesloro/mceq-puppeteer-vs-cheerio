# Browser headless ou requisição HTTP? Extração de preços em e-commerce brasileiro de hardware

Repositório do trabalho final da disciplina 12576 – Métodos de Computação Experimental e Quantitativa (PUC-Campinas, 2º semestre de 2026).

Equipe: Gabriel Lopes Londe Rodrigues e Matheus Roçafa.

Vídeo de apresentação (YouTube, não listado): https://youtu.be/AgOEgxwFAZU

## Pergunta de pesquisa

Em páginas de produto de e-commerce brasileiro de hardware, o uso de browser headless (Puppeteer) aumenta a taxa de extração bem-sucedida do preço em comparação com a requisição HTTP com parsing estático (Cheerio)?

- H0: pA = pB
- H1 (unilateral): pA > pB
- H1b (moderação): a diferença pA − pB é maior nas páginas cujo preço não está no HTML inicial.

Resultado: H1 não foi sustentada (61,7% contra 75,0%; diferença de −13,3 p.p., IC 95% [−28,9; 2,8], Wilcoxon unilateral p = 0,799). H1b foi sustentada (p < 0,001).

## Base de dados

| Campo | Valor |
|---|---|
| Nome e versão | PRECOS-HW-BR-2026, versão 1.0 (congelada em 22/11/2026) |
| Origem | Páginas públicas de produto de KaBuM!, Pichau, Chipart, Gigantec e Waz; URLs obtidas dos sitemaps públicos das lojas |
| Data de acesso | 22/11/2026 (triagem à tarde; medição das 18h55 às 19h11, horário de Brasília) |
| Tamanho | 190 URLs no quadro amostral, 60 na amostra final, 360 tentativas (60 URLs × 2 estratégias × 3 repetições) |
| Ética | Só caminhos permitidos pelo robots.txt; sem login, formulário ou dado pessoal; uma tentativa a cada 1,5 s ou mais |
| Uso | Acadêmico. Os preços pertencem às lojas; a base guarda apenas URL, preço, status HTTP e tempo |

Integridade dos arquivos (SHA-256):

| Arquivo | SHA-256 |
|---|---|
| dados/brutos/quadro_amostral.json | ab85a33a709087549e7428efea028d844b193cce48b76ecdf54aa11990132e74 |
| dados/brutos/triagem.json | 0936050ce5769e6f75ef41a59ec6778458794ff5d39c49e4da11353d012af6b2 |
| dados/brutos/amostra.json | e704e9ebe86e9b666891ce67d94e294db0a6b3522c08f63dcf941c20e21f02c4 |
| dados/brutos/medicoes.csv | 6b2f25fa326201a40e76063ac1458ef76acce072d6cf0ba31d5304ff09dce6e5 |
| dados/brutos/medicoes.json | ff66799f7a1a4cb19ee8e6586a55746557d6381f7f41ae4eaa600723e7030bef |

Dicionário de `medicoes.csv` (uma linha por tentativa):

| Variável | Definição |
|---|---|
| id | Identificador da URL no quadro amostral (1 a 190) |
| loja | kabum, pichau, chipart ou gigantec |
| estrato | server_side (preço no HTML inicial) ou bloqueio_antibot (HTTP simples recebe 403 ou página de desafio) |
| jsonld_no_bruto | O HTML inicial traz Offer/price em JSON-LD (schema.org) |
| rep | Repetição (1, 2 ou 3) |
| estrategia | A = Puppeteer (headless); B = HTTP + Cheerio |
| ordem | Ordem sorteada das estratégias naquela repetição (AB ou BA) |
| carimbo | Instante da tentativa, ISO 8601 em UTC |
| http_status | Status HTTP da resposta principal |
| preco_extraido | Valor lido pelo seletor-alvo, em R$ (vazio se nada foi lido) |
| gabarito | Preço exibido na tela durante a triagem, em R$ |
| sucesso | 1 se preco_extraido = gabarito (tolerância de R$ 0,005) |
| falha | bloqueio_captcha, timeout, seletor_ausente ou valor_divergente |
| sucesso_alt | Sucesso pela leitura alternativa do valor exibido (análise exploratória) |
| ms | Tempo da requisição até a extração, em milissegundos |

## Estrutura

```
coleta/            scripts Node.js da coleta (etapas 1 a 4) e package.json
dados/brutos/      quadro amostral, triagem, amostra e medições, como saíram da coleta
                   (exceção: nos arquivos .log, o caminho local da máquina foi trocado por
                   "file:///.../" por privacidade; nenhum valor medido foi alterado)
dados/limpos/      gerado por analise.py: diferenças por URL e resultados dos testes
figuras/           gerado pelos scripts de análise
evidencias/        prints de tela da triagem (gabarito de cada URL)
analise.py         análise estatística pré-especificada
figura_artigo.py   Figura 1 do artigo
```

## Como reproduzir os números do artigo

Requer Python 3.11 ou mais recente.

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python analise.py
python figura_artigo.py
```

`analise.py` lê `dados/brutos/medicoes.json`, grava `dados/limpos/resultados.json` e `dados/limpos/por_url.csv` e gera as figuras. As reamostragens usam semente fixa (`default_rng(20261122)`), então os intervalos de confiança saem iguais aos do artigo.

## Como refazer a coleta (opcional)

A coleta depende do estado das lojas no momento da execução: preços, estoque e regras anti-bot mudam, então uma nova coleta gera uma base nova, não a mesma. Requer Node.js 24 e Google Chrome.

```bash
cd coleta
npm install
node coletar_urls.mjs        # etapa 1: quadro amostral a partir dos sitemaps
node coletar_extra.mjs       # etapa 1b: URLs extras da Pichau
node triagem.mjs kabum       # etapa 2: repetir para pichau, chipart, gigantec e waz
python selecionar.py         # etapa 3: amostra final
node experimento.mjs         # etapa 4: medição pareada, 3 repetições
```

Os arquivos da nova coleta saem em `coleta/dados/` e `coleta/prints/`, sem sobrescrever a base original. Antes de rodar, confira o robots.txt e os termos de uso de cada loja e mantenha o intervalo entre requisições.

## Ambiente da coleta original

Apple M5 com 16 GB, macOS 26.5.1, Node.js 24.19.0, Puppeteer 23.11.1, Cheerio 1.0.0, Google Chrome 157.0.8103.80.
