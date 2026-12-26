# API do Heloisa Beauty Studio

API Node.js + MySQL. O site público e a página administrativa ficam em `public/` (página inicial em `public/index.html`); imagens em `public/assets`. Use o esquema em `../database.sql` antes de iniciar.

## Estrutura MVC

- `models/`: consultas e persistência MySQL.
- `controllers/`: validação de entrada e respostas HTTP.
- `routes/`: definição e associação de endpoints.
- `middleware/`: autenticação Bearer e tratamento de erros.
- `config/`: conexão de banco e regras fixas de agendamento.
- `app.js`: aplicação Express (entrada da função na Vercel).
- `server.js`: servidor local que publica `public/` e a API na mesma porta.
- `public/`: site estático, servido pela CDN da Vercel.

## Configuração

1. Instale Node.js 18 ou superior.
2. Na pasta `backend`, instale as dependências com `npm install`.
3. Copie `.env.example` para `.env` e preencha as configurações do MySQL.
   `DB_SSL=true` e `DB_SSL_CA` são obrigatórios. Caminhos relativos de `DB_SSL_CA` são resolvidos a partir da pasta `backend`.
   Use `DB_SSL_MODE=VERIFY_IDENTITY` normalmente; ele valida CA e hostname. `VERIFY_CA` é aceito somente para loopback local, mantém TLS e valida a CA, mas não confirma a identidade do servidor. Não use esse modo para conexões remotas.
   Com `VERIFY_IDENTITY`, `DB_HOST` precisa ser um hostname presente no certificado; endereços IP são recusados para não ignorar a verificação de identidade.
4. O site e a API rodam na mesma origem e os HTML usam `api-base-url` = `/api`. `FRONTEND_ORIGIN` é opcional e só é necessário para liberar uma origem adicional (por exemplo, um domínio diferente do que serve a API).
5. `DB_SSL_CA` aceita um caminho (relativo à pasta `backend`) ou o próprio conteúdo PEM do certificado.
6. Gere um segredo aleatório de pelo menos 32 caracteres para `JWT_SECRET`.
7. Preencha `ADMIN_INITIAL_USERNAME` e `ADMIN_INITIAL_PASSWORD` temporariamente e rode `npm run create-admin`.
8. Remova os valores `ADMIN_INITIAL_*` do `.env` após criar a conta.
9. Inicie com `npm start` e abra `http://localhost:3000/` (não abra o HTML diretamente como `file://`).

## Publicação na Vercel

O projeto usa Root Directory `backend` e framework Express. A Vercel serve `public/` pela CDN e executa `app.js` como função. Como não há processo contínuo, a conclusão automática dos atendimentos vencidos roda sob demanda nas requisições da API (no máximo uma vez por minuto por instância). As variáveis do banco devem apontar para um MySQL acessível pela internet.

O arquivo `database.sql` cria o banco e as tabelas, mas não cria o usuário de conexão do MySQL. Depois de executar esse arquivo como administrador do MySQL, crie ou redefina o usuário da API no MySQL Workbench e use a mesma senha em `DB_PASSWORD`:

```sql
CREATE USER IF NOT EXISTS 'heloisa_api'@'localhost' IDENTIFIED BY 'SUBSTITUA_PELA_SENHA_DO_DB_PASSWORD';
ALTER USER 'heloisa_api'@'localhost' IDENTIFIED BY 'SUBSTITUA_PELA_SENHA_DO_DB_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE ON heloisa_beauty_studio.* TO 'heloisa_api'@'localhost';
```

Substitua as duas ocorrências do texto de exemplo pela mesma senha forte. Execute o SQL em uma conexão administrativa; não use a senha administrativa do MySQL como `DB_PASSWORD`.

O certificado automático do MySQL 8.0.46 desta instalação apresenta o CN `MySQL_Server_8.0.46_Auto_Generated_Server_Certificate`, que não corresponde a `localhost`. Para conectar com a validação de hostname habilitada, configure o MySQL para apresentar um certificado de servidor assinado pela CA configurada em `DB_SSL_CA` e com SAN `DNS:localhost`. Mantenha a chave privada somente no servidor MySQL.

Execute `npm run check:database` para testar `SELECT 1` e confirmar que `SHOW SESSION STATUS LIKE 'Ssl_cipher'` retorna uma cifra não vazia. Execute `npm test` para validar as opções TLS e as regras de configuração.

Não publique o arquivo `.env` nem exponha o MySQL diretamente à internet. Configure firewall para aceitar conexões somente do servidor da API e use HTTPS no servidor público.

## Rotas

- `GET /api/health`: estado da API e conexão ao banco.
- `GET /api/services`: lista procedimentos ativos.
- `GET /api/appointments/availability?date=AAAA-MM-DD&procedureCount=1`: horários livres da data para um ou dois procedimentos.
- `POST /api/appointments`: cria agendamento pendente; aceita `serviceIds` com um ou dois IDs (ou o `serviceId` legado), e `appointmentType` como `application`, `maintenance_15_days` ou `maintenance_20_days` (padrão: `application`).
- `GET /api/reviews`: média e avaliações publicadas com o nome da cliente e comentário.
- `POST /api/reviews`: recebe nome, nota, comentário e uma foto opcional (JPEG, PNG ou WebP, até 5 MB), sem exigir agendamento ou WhatsApp; a avaliação fica pendente até aprovação administrativa.
- `GET /api/reviews/:id/photo`: exibe a foto somente se a avaliação estiver aprovada.
- `POST /api/admin/login`: autentica a conta administrativa e retorna token Bearer.
- `GET /api/admin/appointments`: lista agendamentos, inclusive os ocultos para exportação; requer token.
- `PATCH /api/admin/appointments/:id/hide`: oculta um agendamento do painel sem apagar o registro; requer token.
- `GET /api/admin/metrics`: média mensal e valor dos agendamentos não cancelados, inclusive os ocultos e concluídos; requer token.
- `GET /api/admin/reviews`: lista avaliações e comentários de clientes; requer token.
- `GET /api/admin/reviews/:id/photo`: exibe a foto de uma avaliação para moderação; requer token.
- `POST /api/admin/appointments`: cria agendamento pelo painel; aceita as mesmas modalidades e requer token.
- `PATCH /api/admin/appointments/:id/status`: confirma, cancela ou conclui; requer token.
- `PATCH /api/admin/reviews/:id/approval`: aprova ou oculta avaliação; requer token.

Novas avaliações e suas fotos não aparecem publicamente até que um administrador as aprove no painel. As fotos são gravadas em `backend/uploads/reviews`; mantenha essa pasta em armazenamento persistente no servidor.

O painel permite concluir manualmente agendamentos pendentes ou confirmados. A API também conclui automaticamente agendamentos pendentes ou confirmados depois da duração registrada para cada agendamento (1h30 para um procedimento ou 2h30 para dois), verificando ao iniciar e a cada minuto.

Os horários começam às 9h e avançam em intervalos de uma hora, até às 21h para um procedimento e 20h para dois. A API serializa novas reservas por data e rejeita horários que se sobreponham à duração real de qualquer agendamento ativo, inclusive quando as solicitações chegam simultaneamente.

O catálogo também inclui design personalizado, design personalizado com henna e brow lamination. Esses serviços de sobrancelha aceitam somente o preço do procedimento; as opções de manutenção ficam disponíveis apenas para serviços com preços de manutenção cadastrados.

Um procedimento ocupa 1h30; dois procedimentos combinados ocupam 2h30. Ao atualizar uma instalação existente, execute novamente `database.sql`: as colunas novas são adicionadas sem alterar a duração registrada dos agendamentos antigos.
Ao combinar dois procedimentos, escolha no máximo um procedimento de cada categoria: cílios e sobrancelhas.
