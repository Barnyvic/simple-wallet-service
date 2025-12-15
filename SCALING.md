# Production Scaling Guide

## How to Scale to Production

- Database: Replace in-memory Map with PostgreSQL;  tables include wallets, transactions, idempotency_keys, and audit_log; add indexes on wallet_id, user_id, created_at, and idempotency_key; use TypeORM with connection pooling (max 20, min 5).

- Concurrency: Use pessimistic row-level locking for transfers; optimistic locking with a version field for funding operations; apply distributed locks using Redis + Redlock for multi-instance consistency.

- Idempotency: Migrate idempotency handling from in-memory storage to Redis with a 24-hour TTL; use key format idempotency:{key}; provide a database table as fallback; run a daily cleanup job for expired keys.

- Caching: Use Redis to cache wallet details (TTL 5 minutes) and transaction lists (TTL 1 minute); invalidate cache entries on updates to ensure consistency.

- Infrastructure: Deploy behind a load balancer (AWS ALB or NGINX); run multiple NestJS instances with horizontal scaling; enable auto-scaling based on CPU, memory, and request rate; deploy across multiple availability zones; use a Redis cluster with Sentinel; configure PostgreSQL with a primary node and read replicas.

- Security: Enforce JWT-based authentication; verify wallet ownership on every operation; apply rate limiting (100 requests/min globally, 10 requests/min for transfers); manage secrets with AWS Secrets Manager; enforce HTTPS-only communication.

- Monitoring: Implement structured logging with Winston or Pino; expose Prometheus metrics for transfers, request duration, and balance changes; add health check endpoints (/health); configure alerts for error spikes, slow responses, and balance mismatches.

- Data Integrity: Wrap all financial operations in ACID-compliant database transactions; run daily reconciliation jobs to compare wallet balances against transaction history; maintain immutable audit logs; enable automated daily backups; support point-in-time recovery.
