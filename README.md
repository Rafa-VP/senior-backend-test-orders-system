## Senior Backend Technical Test – Orders System (Node.js + MySQL + Docker + Lambda)

Minimal B2B Orders System delivered as a monorepo. It contains two APIs (Customers and Orders), a MySQL database managed via Docker Compose, and an HTTP-invoked Lambda orchestrator built with Serverless Framework. Each service exposes OpenAPI documentation and supports JWT authentication, input validation, and parameterized SQL queries.

### Repository Layout

```
.
├─ customers-api/
│  ├─ src/
│  ├─ openapi.yaml
│  ├─ package.json
│  └─ .env.example
├─ orders-api/
│  ├─ src/
│  ├─ openapi.yaml
│  ├─ package.json
│  └─ .env.example
├─ lambda-orchestrator/
│  ├─ src/
│  ├─ serverless.yml
│  ├─ package.json
│  └─ .env.example
├─ db/
│  ├─ schema.sql
│  └─ seed.sql
├─ docker-compose.yml
└─ README.md
```

## Objectives

- Provide two APIs: `Customers API` and `Orders API`, each documented and running via Docker Compose.
- Provide a `Lambda Orchestrator` that validates a customer, creates an order, and confirms it, returning a consolidated JSON.
- Ensure JWT auth (simple), input validation (Zod/Joi), parameterized SQL, and idempotent confirmation using `X-Idempotency-Key`.

## Tech Stack

- Node.js (runtime 22 for Lambda) + Express
- MySQL
- Docker + Docker Compose
- Serverless Framework (local via serverless-offline; optional AWS deploy)
- Validation: Zod or Joi
- Auth: JWT (simple shared secret)

## Prerequisites

- Docker and Docker Compose
- Node.js 20+ (22 recommended for local parity with Lambda)
- npm
- (Optional) AWS credentials configured for `serverless deploy`
- (Optional) `ngrok` to expose local orchestrator endpoint

## Quickstart

**Note:** This project uses AWS Aurora RDS MySQL. Make sure you have:
- The database `b2b_orders_db` created in your Aurora RDS instance
- The schema and seed data applied (run `db/schema.sql` and `db/seed.sql` on your RDS instance)
- Network connectivity from your Docker containers to the RDS instance

1) Clone repo and copy envs

```
cp customers-api/.env.example customers-api/.env
cp orders-api/.env.example orders-api/.env
cp lambda-orchestrator/.env.example lambda-orchestrator/.env
```

2) Configure database connection

Create a `.env` file in the root directory from the example:

```bash
cp .env.example .env
```

Then edit `.env` with your actual RDS connection details:

```
DATABASE_HOST=jeloudb-proxy.proxy-cnwm0o4yom0h.us-east-2.rds.amazonaws.com
DATABASE_PORT=3306
DATABASE_USER=rafael.vacape
DATABASE_PASSWORD=your-actual-password
DATABASE_NAME=b2b_orders_db
```

**Note:** Docker Compose automatically reads the `.env` file from the root directory. Make sure it's in the same directory as `docker-compose.yml`.

3) Build and start services

```
docker-compose build
docker-compose up -d
```

4) Verify health endpoints

- Customers: `http://localhost:3001/health`
- Orders: `http://localhost:3002/health`

## Environment Variables

Each service has its own `.env` file. Minimal variables (examples):

### customers-api/.env

- `PORT=3001`
- `DATABASE_HOST=<your-rds-endpoint>` (e.g., `jeloudb-proxy.proxy-cnwm0o4yom0h.us-east-2.rds.amazonaws.com`)
- `DATABASE_PORT=3306`
- `DATABASE_USER=<your-rds-username>`
- `DATABASE_PASSWORD=<your-rds-password>`
- `DATABASE_NAME=b2b_orders_db`
- `JWT_SECRET=supersecret`

### orders-api/.env

- `PORT=3002`
- `DATABASE_HOST=<your-rds-endpoint>` (e.g., `jeloudb-proxy.proxy-cnwm0o4yom0h.us-east-2.rds.amazonaws.com`)
- `DATABASE_PORT=3306`
- `DATABASE_USER=<your-rds-username>`
- `DATABASE_PASSWORD=<your-rds-password>`
- `DATABASE_NAME=b2b_orders_db`
- `JWT_SECRET=supersecret`
- `CUSTOMERS_INTERNAL_BASE=http://customers-api:3001/internal`

### lambda-orchestrator/.env

- `CUSTOMERS_API_BASE=http://localhost:3001`
- `ORDERS_API_BASE=http://localhost:3002`
- `JWT_TOKEN_FOR_ORDERS=<optional JWT to call Orders if required>`

## Database

- Schema and seed are under `db/`.
- On `docker-compose up`, the MySQL container runs `schema.sql` and `seed.sql` (if configured via image/init or service entrypoint).

Tables included:

- `customers` (id, name, email unique, phone, created_at)
- `products` (id, sku unique, name, price_cents, stock, created_at)
- `orders` (id, customer_id FK, status ENUM('CREATED','CONFIRMED','CANCELED'), total_cents, created_at)
- `order_items` (id, order_id FK, product_id FK, qty, unit_price_cents, subtotal_cents)
- `idempotency_keys` (key PK unique, target_type, target_id, status, response_body, created_at, expires_at)

## Services

### Customers API (port 3001)

Endpoints (minimal):

- `POST /customers` → create customer `{ name, email (unique), phone }`
- `GET /customers/:id` → details
- `GET /customers?search=&cursor=&limit=` → search + cursor pagination
- `PUT /customers/:id` / `DELETE /customers/:id` → update / soft-delete (optional)
- `GET /internal/customers/:id` → internal version of GET by id (requires `Authorization: Bearer TOKEN`)

OpenAPI: `customers-api/openapi.yaml` (served via route or static file, depending on implementation).

Example cURL:

```
curl -X POST http://localhost:3001/customers \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <JWT>" \
  -d '{"name":"ACME","email":"ops@acme.com","phone":"+1-555-0000"}'

curl -X GET http://localhost:3001/customers/1 \
  -H "Authorization: Bearer <JWT>"

curl -X GET "http://localhost:3001/customers?search=acme&limit=10" \
  -H "Authorization: Bearer <JWT>"

curl -X GET http://localhost:3001/internal/customers/1 \
  -H "Authorization: Bearer internal-service-token"
```

### Orders API (port 3002)

Products:

- `POST /products`
- `PATCH /products/:id` (price/stock)
- `GET /products/:id`
- `GET /products?search=&cursor=&limit=`

Orders:

- `POST /orders` → body `{ customer_id, items: [{ product_id, qty }] }`
  - Validates customer via Customers `/internal`
  - Verifies stock
  - Calculates totals
  - Creates order with status `CREATED`
  - Deducts stock in a DB transaction
- `GET /orders/:id` → includes items
- `GET /orders?status=&from=&to=&cursor=&limit=`
- `POST /orders/:id/confirm` → idempotent via header `X-Idempotency-Key`
- `POST /orders/:id/cancel` → if `CREATED`, cancels and restores stock; if `CONFIRMED`, cancels within 10 minutes

OpenAPI: `orders-api/openapi.yaml`.

Example cURL:

```
curl -X POST http://localhost:3002/products \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <JWT>" \
  -d '{"sku":"SKU-001","name":"Widget","price_cents":129900,"stock":100}'

curl -X POST http://localhost:3002/orders \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <JWT>" \
  -d '{"customer_id":1,"items":[{"product_id":1,"qty":2}]}'

curl -X POST http://localhost:3002/orders/101/confirm \
  -H "Authorization: Bearer <JWT>" \
  -H "X-Idempotency-Key: abc-123"

curl -X POST http://localhost:3002/orders/101/cancel \
  -H "Authorization: Bearer <JWT>"
```

## Lambda Orchestrator (HTTP)

Endpoint: `POST /orchestrator/create-and-confirm-order`

Request body:

```
{
  "customer_id": 1,
  "items": [ { "product_id": 2, "qty": 3 } ],
  "idempotency_key": "abc-123",
  "correlation_id": "req-789"
}
```

Behavior:

1. Validate customer via Customers `/internal` using `Authorization: Bearer TOKEN`.
2. Create order via Orders `POST /orders`.
3. Confirm order via Orders `POST /orders/:id/confirm` including `X-Idempotency-Key`.
4. Return consolidated JSON: `{ customer, order (CONFIRMED + items) }`.

Example response (201):

```
{
  "success": true,
  "correlationId": "req-789",
  "data": {
    "customer": { "id": 1, "name": "ACME", "email": "ops@acme.com", "phone": "..." },
    "order": {
      "id": 101,
      "status": "CONFIRMED",
      "total_cents": 459900,
      "items": [
        { "product_id": 2, "qty": 3, "unit_price_cents": 129900, "subtotal_cents": 389700 }
      ]
    }
  }
}
```

### Run Orchestrator Locally

```
cd lambda-orchestrator
npm install
npm run build
npm run dev  # runs serverless-offline (port may vary, e.g., 3000 or 3003)
```

Optionally expose via ngrok:

```
ngrok http 3000
```

Invoke with cURL (replace base/port accordingly):

```
curl -X POST http://localhost:3000/orchestrator/create-and-confirm-order \
  -H "Content-Type: application/json" \
  -d '{
    "customer_id": 1,
    "items": [{"product_id": 2, "qty": 3}],
    "idempotency_key": "abc-123",
    "correlation_id": "req-789"
  }'
```

### Deploy Orchestrator to AWS (optional)

```
cd lambda-orchestrator
npm install
serverless deploy
```

Configure envs (e.g. via SSM/Secrets/Serverless vars):

- `CUSTOMERS_API_BASE` and `ORDERS_API_BASE` pointing to public URLs (ngrok or real hosts)

Then invoke the deployed HTTP endpoint with the same request JSON.

## Authentication

- External endpoints require `Authorization: Bearer <JWT>`.
- Internal validation from Orders → Customers uses `Authorization: Bearer <TOKEN>`.

## Idempotency

- `POST /orders/:id/confirm` is idempotent using `X-Idempotency-Key`.
- Repeating the same key returns the same response.

## Scripts

Each service exposes standard npm scripts (may vary slightly per package):

- `npm run build`
- `npm run dev`
- `npm run start`
- `npm run migrate`
- `npm run seed`
- `npm test` (optional)

## OpenAPI

OpenAPI 3.0 specs live per service at `customers-api/openapi.yaml` and `orders-api/openapi.yaml`. You may serve them via a route or open them in Swagger UI locally.

## Acceptance Criteria Checklist

- Customers and Orders APIs functional, documented, and run with Docker Compose
- Order creation validates customer, stock, totals; creates `CREATED` and deducts stock transactionally
- Confirmation is idempotent via `X-Idempotency-Key`
- Valid cancellation restores stock per rules
- Orchestrator HTTP endpoint returns consolidated JSON
- Repo contains `/db/schema.sql` and `/db/seed.sql`
- README explains setup, env vars, base URLs, cURL examples, and Lambda invocation (local and AWS)

## Troubleshooting

- Ensure Docker is running and ports 3001/3002 are free
- Check `.env` values and environment variables for RDS connection:
  - Verify `DATABASE_HOST` points to your RDS endpoint (proxy or direct)
  - Ensure `DATABASE_USER` and `DATABASE_PASSWORD` are correct
  - Check that `DATABASE_NAME=b2b_orders_db` exists in your RDS instance
- Verify schema and seed data are applied in RDS:
  - Connect to your RDS instance and run `db/schema.sql` and `db/seed.sql`
- Check network connectivity:
  - Docker containers must be able to reach your RDS instance
  - Security groups must allow connections from your Docker host IP
  - If using RDS Proxy, ensure it's configured correctly
- Inspect service logs: `docker-compose logs -f customers-api orders-api`
- For orchestrator, confirm `CUSTOMERS_API_BASE` and `ORDERS_API_BASE` are reachable
- If connection fails, verify SSL settings (RDS requires SSL; Sequelize handles this automatically)