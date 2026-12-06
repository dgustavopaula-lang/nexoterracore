# Turing — rascunhos diários automáticos (Nexora)

## O que o worker faz
- Executa **uma vez por dia por organização configurada**, depois das 08h (America/Sao_Paulo), com checagem horária.
- Gera um cenário rotativo entre Segurança, Agro/TerraMind, SEO, Edutech, Play Farm, Nexora e Turing.
- Insere somente em `turing_conhecimento` com `status='rascunho'`.
- Usa transação e trava consultiva PostgreSQL para evitar concorrência e compara a pergunta para não duplicar o registro do mesmo dia.
- Não aprova, não publica, não chama serviços externos e não altera registros antigos.
- Está **desativado por padrão**.

## Variáveis obrigatórias para ativação (somente após conferir o deploy real)
```dotenv
TURING_DAILY_DRAFTS_ENABLED=false
TURING_DAILY_ORG_ID=
TURING_DAILY_AUTHOR_ID=
TURING_DAILY_HOUR=8
```
`TURING_DAILY_AUTHOR_ID` deve ser um usuário autorizado **da organização selecionada**; validar no banco antes de ativar. Nunca colocar segredos no GitHub.

## Testes de preparação
```bash
cd backend
node --check src/server.js
node --check src/services/turing-daily-drafts.js
node --test test/turing-daily-drafts.test.js
```

## Bloqueio de implantação
A branch de origem `fix/turing-security-health-20261020` pode não refletir o código da VPS atual. Confirmar commit em produção, serviços, migrações e backups antes de portar os dois pequenos ajustes. Não fazer merge/deploy cegamente: a base antiga pode reintroduzir mudanças já removidas, como NTCoins/PayPal.

## Critérios de aceite
1. Serviço atual continua acessível e os endpoints públicos de saúde respondem.
2. Contagens do Turing antes/depois diferem apenas pelo novo rascunho, sem perder aprovados.
3. Repetir a execução no mesmo dia não cria duplicações.
4. Alterar ou desativar a flag interrompe novas gerações após reiniciar o processo.
5. Testar política de tenant, permissões e logs de auditoria em ambiente não produtivo.
