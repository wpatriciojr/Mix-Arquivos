# Publicar o Escala5x2 no VPS (padrão do guia +Mix PDV, seção 4.7 "site só estático")

O Escala5x2 é **um único arquivo** (`index.html`): não precisa de serviço systemd, banco, porta nem `npm`.
É o caso mais seguro do guia — não toca no PDV (porta 3000) nem nos blocos existentes do Caddy.

> Domínio: o guia lista `maismixpdv.tech`. Abaixo uso `escala.maismixpdv.tech`; troque se preferir outro endereço.
> Por que subdomínio e não `/escala-5x2`: no domínio principal o Caddy redireciona qualquer caminho fora de `@loja` para o painel; adicionar um caminho exigiria editar o bloco do PDV. Subdomínio = só **acrescentar** um bloco.

## 1) DNS (painel da Hostinger)
Registro **A**: nome `escala`, valor `187.41.127.245`. Aguarde propagar.

## 2) Enviar o arquivo (PowerShell no PC, na pasta do repositório)
```powershell
ssh -i C:\Users\Nitro\.ssh\mixpdv_hostinger root@187.41.127.245 "mkdir -p /var/www/escala /var/log/caddy && chown caddy:caddy /var/log/caddy"
scp -i C:\Users\Nitro\.ssh\mixpdv_hostinger escala-5x2\index.html root@187.41.127.245:/var/www/escala/index.html
```
Para atualizar depois, repita só o `scp`.

## 3) Caddy (dentro do servidor)
Guarde cópia e **acrescente** no fim do `/etc/caddy/Caddyfile`, sem mexer nos blocos do +Mix PDV:
```bash
cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.antes-escala
```
```
escala.maismixpdv.tech {
	encode zstd gzip
	root * /var/www/escala
	header X-Content-Type-Options nosniff
	header Strict-Transport-Security "max-age=31536000"
	@m path /m
	handle @m {
		respond 204
	}
	log {
		output file /var/log/caddy/escala.log {
			roll_size 10MiB
			roll_keep 5
		}
	}
	file_server
}
```
Valide **antes** de recarregar (se der erro, restaure a cópia):
```bash
caddy validate --config /etc/caddy/Caddyfile && systemctl reload caddy
curl -I https://escala.maismixpdv.tech
```

## 4) Métricas anônimas (sem serviço extra)
Com o consentimento do visitante, a página chama `GET /m?e=<evento>&id=<id aleatório>`. O Caddy responde 204 e grava a linha no log; as contagens saem do log:
```bash
# eventos por dia
jq -r 'select(.request.uri|startswith("/m?")) | [(.ts|floor|strftime("%Y-%m-%d")), (.request.uri|capture("e=(?<e>[a-z_]+)").e)] | @tsv' /var/log/caddy/escala.log | sort | uniq -c
# visitantes únicos por dia
jq -r 'select(.request.uri|startswith("/m?")) | [(.ts|floor|strftime("%Y-%m-%d")), (.request.uri|capture("id=(?<i>[a-z0-9]+)").i)] | @tsv' /var/log/caddy/escala.log | sort -u | cut -f1 | uniq -c
```
(`apt install jq` se faltar.) O log guarda os últimos ~50 MB (5 arquivos de 10 MB).
**Retenção:** o mesmo `id` gerando escala em dias de meses diferentes = cliente que voltou.
Não é enviado nome de empresa nem de funcionário. Os endereços IP aparecem no log de acesso do Caddy, como em qualquer site — cite isso na política de privacidade.
Para desligar as métricas: em `index.html`, `CONFIG.analyticsUrl:''`.

## 5) Contato
`CONFIG.contactUrl` já aponta para o WhatsApp `https://wa.me/5593991527318`.

## 6) Cuidados (do guia)
- Este servidor atende clientes pagantes: valide o Caddyfile antes de recarregar.
- Não abra portas novas; não use a 3000.
- Backups do PDV ficam no próprio servidor; os arquivos do Escala5x2 são versionados no Git (`Mix-Arquivos`).
