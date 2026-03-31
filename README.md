# SVTrends Backend

Backend inicial do SVTrends para servir a galeria de produtos, integrar SVDown + Shopee e registrar tracking de cliques com Prisma + SQLite.

## Stack

- Express + TypeScript
- Prisma + SQLite
- `tslog` para logging

## Arquitetura

```txt
src/
  app/            bootstrap da aplicação
  domain/         contratos e tipos de negócio
  http/           rotas, middlewares e parsing HTTP
  lib/            infra compartilhada (env, logger, prisma, cache, http)
  repositories/   acesso ao banco via Prisma
  services/       regras de negócio e orquestração
```

## Setup

1. Copie `.env.example` para `.env`.
2. Ajuste `DATABASE_URL` e, se quiser integração real, preencha SVDown/Shopee.
3. Rode `npm install`.
4. Rode `npm run prisma:generate`.
5. Rode `npm run prisma:push`.
6. Rode `npm run dev`.

Por padrão o backend sobe em `http://localhost:4000`.

Com `USE_MOCK_PROVIDERS=true`, a API sobe com dados mockados e já permite validar a base do backend sem credenciais reais.

Com `USE_MOCK_PROVIDERS=false`, a integração da Shopee usa o mesmo padrão do `PainelShopee`:

- `SHOPEE_PARTNER_ID`
- `SHOPEE_PARTNER_KEY`
- GraphQL em `SHOPEE_API_BASE_URL`
- header `Authorization` assinado em SHA-256

## Endpoints

- `GET /health`
- `GET /api/gallery`
- `POST /api/admin/gallery/refresh`
- `POST /api/products/:id/convert-link`
- `GET /go/:id`

O refresh admin aceita `slot` opcional:

- `POST /api/admin/gallery/refresh?slot=08h`
- slots válidos: `00h`, `08h`, `12h`, `16h`, `20h`

Conversão de link de produto:

- `POST /api/products/:id/convert-link`
- converte o link da Shopee uma única vez
- salva o link convertido no banco
- os próximos cliques passam a reutilizar esse link salvo

## Query params de `/api/gallery`

- `minCommission`
- `maxCommission`
- `minRating`
- `keyword`
- `sort`
- `page`
- `pageSize`

Valores aceitos em `sort`:

- `relevance`
- `commission_desc`
- `rating_desc`
- `sales_desc`
- `price_asc`
- `price_desc`

## Prisma

O schema atual persiste:

- execuções de refresh da galeria
- snapshots dos produtos normalizados
- eventos de clique para o redirect interno

## Próximos passos

- encaixar autenticação real do SVDown
- adicionar endpoint para gerar short link afiliado da Shopee com `subIds`
- adicionar testes para adapters e serviços
- avaliar mover o scheduler interno para cron externo em produção
