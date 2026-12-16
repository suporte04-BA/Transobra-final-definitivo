# Snapshot da versão de produção

Conteúdo **baixado diretamente da Cloudflare** em 2026-12-16, sem alterações.
É a referência da versão que está funcionando em
`https://transobras.suporte04.workers.dev`.

```
dist/                              SPA completa (index.html + 50 assets)
worker-transobras.bundle.js        bundle do Worker baixado via API
MANIFEST.json                      tamanhos e SHA-256 de todos os arquivos
```

## Uso

- **Comparar** o build local com o que está publicado (`docs/AUDITORIA.md`).
- **Restaurar** a versão anterior, se um deploy novo causar problema.
- **Inspecionar** exatamente quais arquivos a Cloudflare está servindo.

O bundle do Worker é código já empacotado pelo Wrangler (não é editável);
a fonte editável está em `src/worker/`.

## Verificar integridade

```bash
sha256sum -c <<< "$(python3 -c 'import json;d=json.load(open("MANIFEST.json"));print(f"{d[\"index_html\"][\"sha256\"]}  dist/index.html")')"
```

Ou, de forma geral:

```bash
python3 - <<'PY'
import json, hashlib, pathlib
m = json.load(open('MANIFEST.json'))
checks = [('worker-transobras.bundle.js', m['worker']),
          ('dist/index.html', m['index_html'])]
checks += [(f'dist/assets/{n}', v) for n, v in m['assets'].items()]
checks += [(f'dist/{n}', v) for n, v in m['static'].items()]
for path, expected in checks:
    h = hashlib.sha256(pathlib.Path(path).read_bytes()).hexdigest()
    print('OK  ' if h == expected['sha256'] else 'FALHA', path)
PY
```

> Este diretório é um arquivo histórico. Não edite os arquivos daqui para
> alterar o comportamento do sistema — edite `src/` e faça um novo build.
