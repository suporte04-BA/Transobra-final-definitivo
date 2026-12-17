# TransObra — status dos serviços no servidor

**Última atualização:** 2026-12-17

## Estado atual: SERVIÇOS DO SERVIDOR FECHADOS

| Serviço | Estado | Porta | Como religar |
|---|---|---|---|
| Preview web (SPA + proxy `/api`) | ⛔ **Parado** | 2999 | `bash iniciar.sh` (repo) ou `npm run serve` |
| Evolution API (WhatsApp) | ⛔ **Parada** | 8080 | `cd /opt/transobras && docker-compose up -d` |
| Túnel ngrok | ⛔ **Parado** | 4040 (painel) | `bash deploy/scripts/start-ngrok.sh` |
| Worker Cloudflare | ✅ **No ar** (público) | — | gerenciado na Cloudflare, não usa este servidor |

### O que foi feito em 2026-12-17

1. Preview local encerrado (SIGTERM no `npm run serve`; PID 2830211).
2. ngrok encerrado (`pkill -f "ngrok http"`).
3. Evolution API encerrada (`docker-compose stop` em `/opt/transobras`).
   Os 3 containers ficaram em estado `Exited` — **nenhum container foi removido**,
   então os volumes (`transobras_evolution_instances`, `transobras_postgres_data`,
   `transobras_redis`) continuam intactos com a sessão do WhatsApp pareada.
4. Inicialização automática no boot **bloqueada** pelo lock file:
   `/home/transobra/.transobras-service.disabled`

> ⚠️ O `systemctl disable transobras.service` exige root e não foi possível
> executá-lo. O lock file é o mecanismo previsto pelo próprio
> `transobras-service.sh` (linha 10) e tem o **mesmo efeito**: testado
> executando o `ExecStart` do unit — o script imprime
> *"TransObra/Evolution desativado: inicialização automática bloqueada."*
> e sai com código 0, sem subir nada.
>
> Para religar o boot automático (requer root):
> ```bash
> sudo systemctl disable transobras.service
> rm -f /home/transobra/.transobras-service.disabled
> ```

---

## Como religar tudo

### Opção A — servidor completo (com WhatsApp)

```bash
cd /home/transobra/transobras-plataforma-completa

# 1. remover o lock de boot (só se quiser religar no boot também)
rm -f /home/transobra/.transobras-service.disabled

# 2. subir Evolution + ngrok + preview
COMPOSE_DIR=/opt/transobras bash iniciar.sh
```

Verificar:
```bash
curl http://localhost:2999/__local/health
curl http://localhost:8080/manager/instance
curl http://127.0.0.1:4040/api/tunnels
```

### Opção B — só a aplicação web (sem WhatsApp)

```bash
cd /home/transobra/transobras-plataforma-completa
nohup env PORT=2999 npm run serve > preview.log 2>&1 &
echo $! > .preview.pid
```

### Opção C — via Docker (imagem já pronta no host)

```bash
cd /home/transobra/transobras-plataforma-completa
docker load -i docker/transobras-plataforma.tar.gz
docker compose -f docker-compose.imagem.yml up -d
```

---

## O que NÃO foi tocado (intencionalmente)

| Item | Motivo |
|---|---|
| Worker `https://transobras.suporte04.workers.dev` | Deployment na Cloudflare, fora deste servidor. Segue no ar e funcionando (HTTP 200). |
| Cron `keepalive-supabase.sh` / `keepalive-watchdog.sh` | Pertencem ao projeto Supabase `rdmbayprbfqbjhfqcasp`, **não** ao TransObra (`mbcdbclosomqpfboyffj`). |
| Containers Zabbix (`zbx-*`) | Serviço de monitoramento do servidor. |
| Container `agenda-ba-postgres` | Projeto da agenda. |
| Processos Node de `marcador-de-reuniao`, `controle-coletores`, `inventario-ti` | Outros projetos. |
| Imagem Docker `transobras-plataforma:latest` | Mantida para uso via Docker; não ocupa serviço rodando. |

---

## Impacto no WhatsApp

Com a Evolution API parada, o Worker público continua respondendo
(`/api/health` → HTTP 200), mas **`/api/whatsapp/status` retorna
`{"connected":false}`** — é o comportamento esperado, pois o Worker não
encontra a Evolution atrás do túnel ngrok.

O banco do Supabase continua com os dados (logs, contratos, devoluções).
Nenhum dado foi apagado.
