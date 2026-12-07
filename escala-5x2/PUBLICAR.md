# Publicar o Escala5x2 na Cloudflare

O aplicativo é um único arquivo estático (`index.html`). As métricas anônimas usam uma Worker à parte (`metricas-worker/`).

## 1) Publicar a página em `masmix.pdv.tech/escala-5x2`

**Opção A — o site masmix.pdv.tech já está num repositório/Pages:** copie `index.html` para a pasta `escala-5x2/` do projeto desse site, faça o deploy normal. A URL fica `https://masmix.pdv.tech/escala-5x2/`.

**Opção B — projeto Pages separado (mais simples de isolar):**
```bash
npx wrangler pages deploy ./escala-5x2 --project-name escala5x2
```
No painel: Workers & Pages → escala5x2 → Custom domains → adicione um subdomínio (ex.: `escala.masmix.pdv.tech`).
(Para servir sob o caminho `/escala-5x2` num site que NÃO está em Pages, use uma Worker Route que encaminhe esse caminho ao projeto.)

## 2) Métricas anônimas (opcional, recomendado)
```bash
cd escala-5x2/metricas-worker
npx wrangler kv namespace create STATS        # copie o id gerado para wrangler.toml
npx wrangler secret put STATS_TOKEN           # escolha uma senha longa
npx wrangler deploy
```
Anote a URL da Worker (ex.: `https://escala5x2-metricas.SEU-USUARIO.workers.dev`).
Em `wrangler.toml`, confira `ALLOWED_ORIGIN` (domínio onde a página está publicada).

Depois, em `index.html`, preencha:
```js
const CONFIG={contactUrl:'https://wa.me/5593991527318',analyticsUrl:'https://escala5x2-metricas.SEU-USUARIO.workers.dev/collect'};
```
e publique a página de novo. O aviso de consentimento passa a aparecer.

## 3) Ver os números
```bash
curl -H "Authorization: Bearer SEU_TOKEN" "https://escala5x2-metricas.SEU-USUARIO.workers.dev/stats?days=14"
```
Retorna, por dia: aberturas, escalas geradas, CSVs baixados, cliques em "Quero testar" e visitantes únicos.

**Como ler:** visitantes que geram escala em mais de um mês (volta no mês seguinte) são o sinal de retenção que importa. As contagens são aproximadas.

## Privacidade
Só é enviado `{evento, id aleatório, data}` e só após o visitante aceitar. Nenhum nome de empresa/funcionário sai do navegador.
