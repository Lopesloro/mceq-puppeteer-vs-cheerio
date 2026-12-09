import json, numpy as np, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
R = json.load(open('dados/limpos/resultados.json'))
plt.rcParams.update({'font.size': 7, 'font.family': 'DejaVu Sans'})
keys = ['H1_geral', 'estrato_server_side', 'estrato_nao_server_side']
labs = ['Geral\n(n = 60)', 'Server-side\n(n = 45)', 'Anti-bot\n(n = 15)']
fig, (a1, a2) = plt.subplots(2, 1, figsize=(3.33, 3.4), gridspec_kw={'height_ratios': [1.25, 1]})
x = np.arange(3); wd = .36
for k, (e, c, l) in enumerate([('A', '#1f3b5c', 'A: Puppeteer'), ('B', '#a9b4bf', 'B: HTTP + Cheerio')]):
    v = [R[kk][f'taxa_{e}'] * 100 for kk in keys]
    a1.bar(x + (k - .5) * wd, v, wd, color=c, label=l)
    for xi, vi in zip(x + (k - .5) * wd, v): a1.text(xi, vi + 2, f'{vi:.1f}%'.replace('.', ','), ha='center', fontsize=6)
a1.set_xticks(x, labs); a1.set_ylim(0, 132); a1.set_yticks([0,25,50,75,100]); a1.set_ylabel('Taxa validada (%)')
a1.legend(frameon=False, fontsize=6, loc='upper left', ncol=2); a1.spines[['top', 'right']].set_visible(False)
a1.set_title('(a) Taxa por estratégia', fontsize=7, loc='left')
d = [R[k]['dif_media'] * 100 for k in keys]; ci = [np.array(R[k]['ic95_dif']) * 100 for k in keys]
a2.errorbar(d, range(3), xerr=[[di - c[0] for di, c in zip(d, ci)], [c[1] - di for di, c in zip(d, ci)]], fmt='o', color='#1f3b5c', capsize=3, ms=4)
for i, (di, c) in enumerate(zip(d, ci)): a2.text(c[1] + 3, i, f'{di:+.1f}'.replace('.', ',').replace('-', '−'), va='center', fontsize=6)
a2.axvline(0, color='#777', lw=.8, ls='--'); a2.set_yticks(range(3), [l.replace('\n', ' ') for l in labs]); a2.invert_yaxis()
a2.set_xlim(-60, 110); a2.set_xlabel('Diferença A − B (p.p.), IC 95%')
a2.spines[['top', 'right']].set_visible(False); a2.set_title('(b) Tamanho de efeito', fontsize=7, loc='left')
plt.tight_layout(); plt.savefig('figuras/fig1_artigo.png', dpi=300); print('ok')
