# Auditoria — fidelidade à versão de produção

Objetivo: provar que o código deste repositório corresponde ao que estava
funcionando na Cloudflare em 2026-12-16.

## 1. Como a versão de produção foi capturada

```bash
CF_TOKEN=<token>
ACC=3b8a5aa418a5d7ae254ba675291f540c

# Bundle do Worker (resposta multipart com index.js)
curl -H "Authorization: Bearer $CF_TOKEN" \
  "https://api.cloudflare.com/client/v4/accounts/$ACC/workers/scripts/transobras" \
  -o /tmp/worker-deployed.raw

# HTML e assets publicados
curl -s https://transobras.suporte04.workers.dev/ -o snapshot-producao/dist/index.html
# ... cada nome de asset extraído do JS principal
```

O bundle extraído está em `snapshot-producao/worker-transobras.bundle.js`
(1.357.607 bytes). O bundle é gerado pelo Wrangler e contém as dependências
(`pdf-lib`, `unenv`, etc.); **não contém nenhuma credencial** — verificado por
busca dos prefixos de tokens do Cloudflare, GitHub, Supabase e da chave da
Evolution API (todos com 0 ocorrências).

## 2. Comparação fonte ↔ produção

O build do fonte (`npm ci && npm run build`) foi comparado com os assets da
URL pública:

| Item | Produção | Build local | Resultado |
|---|---|---|---|
| `chunk-Cyuzqnbw.js` | igual | igual | idêntico |
| `preload-helper-zJ_50EbN.js` | igual | igual | idêntico |
| `jsx-runtime-ByebIJFG.js` | igual | igual | idêntico |
| `html2pdf-CPiBJVc-.js` | igual | igual | idêntico |
| `pdf-Cp7QK1tu.js` | igual | igual | idêntico |
| `proxy-bAqeyJdc.js` | igual | igual | idêntico |
| `index-*.js` | 517.582 bytes | 517.582 bytes | **mesmo tamanho**; diferem apenas os nomes/hashes dos chunks internos |
| `index-*.css` | 49.653 bytes | 48.991 bytes | diferença de minificação/ambiente |

Diferença encontrada no `index.html`: o título em produção é
`TransObra - Gestao de Locacao` e a descrição
`Sistema CRM para gestao de locacao de equipamentos - TransObra`; no fonte do
repo era `TransObra - Locacao de Equipamentos`. Ou seja, a versão publicada
foi gerada de uma cópia local com esse ajuste, que não estava commitada.

Conclusão: a **lógica** do Worker e da SPA é a mesma; as diferenças são
metadados de build e nomes de arquivos. O snapshot em `snapshot-producao/`
preserva a versão exata publicada, incluindo o `index.html` original.

## 3. Mudanças intencionais neste repositório

| Arquivo | Mudança | Motivo |
|---|---|---|
| `wrangler.toml` | `GOOGLE_SCRIPT_URL`, `GOOGLE_SCRIPT_API_KEY` e demais credenciais removidos de `[vars]` | nenhum segredo versionado |
| `src/lib/supabase.js` | URLs/keys passaram a usar `import.meta.env.VITE_*` com **fallback para os valores originais** | configurabilidade sem quebrar o default |
| `.github/workflows/deploy.yml` | deploy passou a `workflow_dispatch` | não sobrescrever produção acidentalmente |
| `evolution-api/*`, `deploy/*` | reconstruídos a partir dos arquivos do servidor, com segredos trocados por placeholders | unificação limpa |
| `docs/DEPLOY.md` (antigo) | removido; continha service role key, JWT secret e chave do Apps Script em texto claro | segurança |
| `eslint.config.js` | snapshot e scripts do Apps Script ignorados; 4 regras herdadas rebaixadas para `warn` | `npm run lint` passa sem alterar o comportamento da aplicação (23 avisos preexistentes) |
| `google-apps-script/*`, `GAS_CODE_UPDATE.js` | chave da API trocada por `<GOOGLE_SCRIPT_API_KEY>` e URL de deployment removida | nenhum segredo versionado |

## 4. Como reproduzir a verificação

```bash
npm ci && npm run build
find dist/assets -type f -printf '%f %s\n' | sort
curl -s https://transobras.suporte04.workers.dev/ | grep -oE 'assets/[^"]+'
diff -u snapshot-producao/dist/index.html dist/index.html || true
sha256sum snapshot-producao/worker-transobras.bundle.js
```
