# Etapa 4 — análise estatística pré-especificada. Unidade de análise: URL (média das 3 repetições).
import json, numpy as np, pandas as pd
from scipy import stats
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt

d = pd.DataFrame(json.load(open('dados/brutos/medicoes.json'))['linhas'])
d['estrato2'] = np.where(d.estrato == 'server_side', 'server_side', 'nao_server_side')
rng = np.random.default_rng(20261122); B = 10000
R = {}

def por_url(col='sucesso'):
    w = d.pivot_table(index=['id', 'loja', 'estrato', 'estrato2'], columns='estrategia', values=col, aggfunc='mean').reset_index()
    w['dif'] = w['A'] - w['B']; return w

def boot_ci(x, f=np.mean):
    x = np.asarray(x); bs = [f(x[rng.integers(0, len(x), len(x))]) for _ in range(B)]
    return [float(np.percentile(bs, 2.5)), float(np.percentile(bs, 97.5))]

def rank_biserial(dif):
    x = dif[dif != 0]
    if len(x) == 0: return 0.0
    r = stats.rankdata(np.abs(x)); return float((r[x > 0].sum() - r[x < 0].sum()) / r.sum())

def bloco(w, rotulo):
    dif = w['dif'].to_numpy(); out = {'n_urls': int(len(w)), 'taxa_A': float(w.A.mean()), 'taxa_B': float(w.B.mean()),
        'dif_media': float(dif.mean()), 'ic95_dif': boot_ci(dif), 'pares_nao_nulos': int((dif != 0).sum())}
    if (dif != 0).sum() > 0:
        wt = stats.wilcoxon(dif, alternative='greater', zero_method='wilcox'); out['wilcoxon_W'] = float(wt.statistic); out['wilcoxon_p'] = float(wt.pvalue)
        wp = stats.wilcoxon(dif, alternative='greater', zero_method='pratt'); out['wilcoxon_pratt_p'] = float(wp.pvalue)
    else: out['wilcoxon_p'] = None
    out['r_rank_biserial'] = rank_biserial(dif); out['ic95_r'] = boot_ci(dif, rank_biserial)
    # alternativo: McNemar exato (binômio sobre pares discordantes) com sucesso por maioria (>= 2 de 3)
    a = (w.A >= 2/3).astype(int); b_ = (w.B >= 2/3).astype(int)
    n10 = int(((a == 1) & (b_ == 0)).sum()); n01 = int(((a == 0) & (b_ == 1)).sum())
    out['mcnemar_n10_A_so'] = n10; out['mcnemar_n01_B_so'] = n01
    out['mcnemar_p_unilateral'] = float(stats.binomtest(n10, n10 + n01, 0.5, alternative='greater').pvalue) if n10 + n01 else None
    out['odds_ratio_discordantes'] = (n10 + .5) / (n01 + .5)
    # alternativo 2: teste de permutação pareado (troca de sinal) sobre a diferença média
    signs = rng.choice([-1, 1], size=(B, len(dif))); perm = (signs * dif).mean(1)
    out['permutacao_p_unilateral'] = float((np.sum(perm >= dif.mean()) + 1) / (B + 1))
    R[rotulo] = out; return out

w = por_url(); w.to_csv('dados/limpos/por_url.csv', index=False); bloco(w, 'H1_geral')
for e in ['server_side', 'nao_server_side']: bloco(w[w.estrato2 == e], f'estrato_{e}')
for e in sorted(w.estrato.unique()): bloco(w[w.estrato == e], f'subestrato_{e}')
for l in sorted(w.loja.unique()): R.setdefault('por_loja', {})[l] = {'n': int((w.loja == l).sum()), 'taxa_A': float(w[w.loja == l].A.mean()), 'taxa_B': float(w[w.loja == l].B.mean())}
# H1b: a diferença é maior no estrato não server-side?
d1 = w[w.estrato2 == 'nao_server_side'].dif; d0 = w[w.estrato2 == 'server_side'].dif
mw = stats.mannwhitneyu(d1, d0, alternative='greater')
R['H1b'] = {'dif_media_nao_ssr': float(d1.mean()), 'dif_media_ssr': float(d0.mean()), 'U': float(mw.statistic), 'p_unilateral': float(mw.pvalue),
            'interacao_pp': float(d1.mean() - d0.mean()),
            'ic95_interacao': [float(x) for x in np.percentile([rng.choice(d1, len(d1)).mean() - rng.choice(d0, len(d0)).mean() for _ in range(B)], [2.5, 97.5])]}
# sensibilidade: leitura alternativa do valor exibido (atributo data do web component)
w_alt = por_url('sucesso_alt'); R['sensibilidade_leitura_alt'] = {}
bk = dict(R); bloco(w_alt, '_tmp'); R['sensibilidade_leitura_alt']['geral'] = R.pop('_tmp')
bloco(w_alt[w_alt.estrato2 == 'server_side'], '_tmp'); R['sensibilidade_leitura_alt']['server_side'] = R.pop('_tmp')
bloco(w_alt[w_alt.estrato2 == 'nao_server_side'], '_tmp'); R['sensibilidade_leitura_alt']['nao_server_side'] = R.pop('_tmp')
# VD secundária: tempo (mediana por URL das 3 repetições; todas as tentativas)
t = d.pivot_table(index='id', columns='estrategia', values='ms', aggfunc='median')
wt = stats.wilcoxon(np.log(t.A), np.log(t.B), alternative='two-sided')
ratio = t.A / t.B
R['tempo'] = {'mediana_A_ms': float(t.A.median()), 'mediana_B_ms': float(t.B.median()), 'IQR_A': [float(t.A.quantile(.25)), float(t.A.quantile(.75))],
              'IQR_B': [float(t.B.quantile(.25)), float(t.B.quantile(.75))], 'wilcoxon_p_bilateral': float(wt.pvalue),
              'razao_mediana_A_sobre_B': float(ratio.median()), 'ic95_razao': boot_ci(ratio.to_numpy(), np.median)}
# taxonomia de falhas
R['falhas'] = d[d.sucesso == 0].groupby(['estrategia', 'falha']).size().unstack(fill_value=0).to_dict('index')
R['falhas_por_estrato'] = d[d.sucesso == 0].groupby(['estrategia', 'estrato', 'falha']).size().reset_index(name='n').to_dict('records')
R['tentativas'] = int(len(d)); R['inicio'] = json.load(open('dados/brutos/medicoes.json'))['inicio']; R['fim'] = d.carimbo.max()
# consistência entre repetições
R['urls_com_resultado_instavel'] = {s: int(((g.groupby('id').sucesso.nunique()) > 1).sum()) for s, g in d.groupby('estrategia')}
json.dump(R, open('dados/limpos/resultados.json', 'w'), indent=2, ensure_ascii=False)

# Figuras
fig, ax = plt.subplots(figsize=(7, 3.6)); labs = ['Geral', 'Server-side', 'Não server-side']; keys = ['H1_geral', 'estrato_server_side', 'estrato_nao_server_side']
x = np.arange(3); wd = .36
for k, (est, cor) in enumerate([('A', '#1f3b5c'), ('B', '#9aa7b4')]):
    vals = [R[kk][f'taxa_{est}'] * 100 for kk in keys]; ax.bar(x + (k - .5) * wd, vals, wd, color=cor, label='A · Puppeteer' if est == 'A' else 'B · HTTP + Cheerio')
    for xi, v in zip(x + (k - .5) * wd, vals): ax.text(xi, v + 1.5, f'{v:.0f}%', ha='center', fontsize=8)
ax.set_xticks(x, labs); ax.set_ylim(0, 112); ax.set_ylabel('Taxa de extração validada (%)'); ax.legend(frameon=False, fontsize=8, loc='upper left')
ax.spines[['top', 'right']].set_visible(False); plt.tight_layout(); plt.savefig('figuras/fig_taxas.png', dpi=200); plt.close()
fig, ax = plt.subplots(figsize=(7, 2.8)); ks = keys; difs = [R[k]['dif_media'] * 100 for k in ks]; ci = [np.array(R[k]['ic95_dif']) * 100 for k in ks]
ax.errorbar(difs, range(3), xerr=[[dv - c[0] for dv, c in zip(difs, ci)], [c[1] - dv for dv, c in zip(difs, ci)]], fmt='o', color='#1f3b5c', capsize=4)
ax.axvline(0, color='#888', lw=.8, ls='--'); ax.set_yticks(range(3), labs); ax.invert_yaxis(); ax.set_xlabel('Diferença A − B em pontos percentuais (IC 95% bootstrap)')
ax.spines[['top', 'right']].set_visible(False); plt.tight_layout(); plt.savefig('figuras/fig_efeito.png', dpi=200); plt.close()
print(json.dumps({k: R[k] for k in ['H1_geral', 'estrato_server_side', 'estrato_nao_server_side', 'H1b', 'tempo', 'falhas']}, indent=1, ensure_ascii=False))
