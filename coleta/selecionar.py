# Etapa 2b — seleciona a amostra final a partir da triagem: até 50 URLs server-side e até 50 não server-side
# (client-side ou bloqueio anti-bot), sorteio com semente fixa, ordem intercalada por loja.
import json, random
import glob
tri = sorted([r for f in glob.glob('dados/triagem_*.json') for r in json.load(open(f))], key=lambda r: r['id'])
json.dump(tri, open('dados/triagem.json', 'w'), indent=2, ensure_ascii=False)
# página 404 não é página de produto: o seletor pegaria preço de vitrine
for t in tri:
    if t.get('elegivel') and any(k in (t.get('titulo') or '').lower() for k in ['404', 'não encontrada']):
        t['elegivel'] = False; t['motivo_exclusao'] = 'pagina_404'
eleg = [t for t in tri if t.get('elegivel')]
rng = random.Random(20261122)
ssr = [t for t in eleg if t['estrato'] == 'server_side']
nao = [t for t in eleg if t['estrato'] != 'server_side']
rng.shuffle(ssr); rng.shuffle(nao)
sel = ssr[:50] + nao[:50]
por_loja = {}
for t in sel: por_loja.setdefault(t['loja'], []).append(t)
ordem = []
while any(por_loja.values()):
    for l in list(por_loja):
        if por_loja[l]: ordem.append(por_loja[l].pop())
json.dump(ordem, open('dados/amostra.json', 'w'), indent=2, ensure_ascii=False)
from collections import Counter
print('triadas', len(tri), 'elegiveis', len(eleg), 'selecionadas', len(ordem))
print('estratos', Counter(t['estrato'] for t in ordem)); print('lojas', Counter((t['loja'], t['estrato']) for t in ordem))
print('inelegiveis por loja', Counter(t['loja'] for t in tri if not t.get('elegivel')))
