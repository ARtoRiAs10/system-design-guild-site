/* Real-world applications, production usage and real interview questions per lesson. */
export const REAL_WORLD = {
  requirements: {
    usedIn: ['Stripe payment APIs: non-functional requirements (idempotency, consistency, PCI scope) drive the whole API and ledger design.', 'Netflix playback vs recommendations: different SLOs and consistency needs for the same user.', 'Amazon product page: read-heavy, availability over freshness, with inventory writes needing stronger guarantees.'],
    interview: [
      { q: '“Design Twitter.” What clarifying questions do you ask first?', context: 'Google/Meta L4–L5 system design', answer: 'Ask DAU, read:write ratio, tweet size/media, timeline ranking vs chronological, latency targets, consistency (followers can see tweet within seconds?), retention, and regions. Those answers decide fanout, cache and storage choices.' },
      { q: 'Why can two products with the same features need completely different architectures?', context: 'Staff-level tradeoff question', answer: 'Because non-functional requirements differ: a hospital record system needs strong consistency and auditability while a social feed optimizes availability and eventual consistency. Requirements are the real constraints.' },
    ],
    scenario: { title: 'Whiteboard drill: scoping a flash-sale system', prompt: 'Design a limited-inventory flash sale. List 5 questions you must ask before drawing components, and name the architectural drivers each answer implies.', approach: 'Ask peak concurrency, oversell tolerance (must be zero?), hold duration, bot risk, global vs regional, payment latency and reconciliation. Drivers: strong consistency on inventory, virtual queue/rate limiting, idempotent payments, read caching for catalog.' },
  },
  estimation: {
    usedIn: ['Capacity reviews at cloud providers estimate QPS, storage and egress before committing to shard counts and commitments.', 'Startup architecture reviews use back-of-envelope math to choose managed Postgres vs sharding/Kafka.', 'SRE capacity planning uses peak-to-average ratios and headroom multipliers for autoscaling.'],
    interview: [
      { q: '“Estimate storage for 5 years of a photo app with 50M DAU.” How do you start?', context: 'Common snapshot interview estimation', answer: 'State assumptions: photos/day per active user (~0.2–0.5), average object size (~2–5 MB), replicas/versions (~2–3×), metadata size. Compute daily → yearly → 5-year with growth factor, then identify egress/bandwidth as the other dominant cost.' },
      { q: 'What is a quick sanity check for a QPS estimate?', context: 'HFT/quant-style estimation', answer: 'Divide daily operations by ~100k seconds, multiply by peak factor (2–5×), then compare against a single server’s realistic capacity (e.g., 1–5k QPS for simple stateless work) to get server order of magnitude.' },
    ],
    scenario: { title: 'Whiteboard drill: capacity for a global chat app', prompt: '50M DAU, 40 messages/day/user, 300 B/message, 3× replication, 3-year retention, peak 2×. Estimate QPS, storage/day and 3-year storage.', approach: 'Avg QPS = 50M×40/86400 ≈ 23k; peak ≈ 46k. Storage/day = 2B msgs × 300 B × 3 ≈ 1.8 TB/day; 3 years ≈ 1.97 PB raw (tier cold data + dedupe/compression in real designs).' },
  },
  availability: {
    usedIn: ['Google SRE error-budget policy: launches freeze when burn rate is too high.', 'AWS multi-AZ defaults target 99.99% by avoiding single-AZ failure domains.', 'Payment providers publish 99.99%+ SLAs with credits while internal SLOs are stricter.'],
    interview: [
      { q: '“How would you design for 99.99% availability?” What must you address?', context: 'Google/AWS SRE-style question', answer: 'Eliminate single points of failure (multi-AZ, replicas), define failure domains, health checks and failover with fencing, graceful degradation, tested backups/DR, and operational practices (SLOs, error budgets, on-call, chaos tests). Also state cost/complexity tradeoff.' },
      { q: 'A service has 99.9% availability and depends on 4 others at 99.9%. What do you do?', context: 'Reliability deep-dive', answer: 'Serial availability drops to ~99.6%. Add redundancy/timeouts/retries with budgets, remove synchronous dependencies, cache or degrade non-critical ones, and measure end-to-end SLIs instead of per-service uptime.' },
    ],
  },
  'dns-tls-http': {
    usedIn: ['Cloudflare/Route 53 anycast DNS and TLS termination at edge PoPs.', 'CDNs terminate TLS, negotiate HTTP/2 or HTTP/3 (QUIC) with browsers, and keep pooled connections to origins.', 'Browsers open ~6 HTTP/1.1 connections per host; HTTP/2 multiplexes over one TCP connection.'],
    interview: [
      { q: '“A user reports slow first load but fast reloads.” Where do you look?', context: 'Web performance/system design', answer: 'DNS/TLS handshake and connection setup on first load vs cached connection/TLS session on reload; check CDN cache hit, TCP slow start, HTTP version, payload/compression, redirects, and origin latency.' },
      { q: 'Why deploy HTTP/3 for mobile users?', context: 'Networking interview', answer: 'QUIC runs over UDP with independent streams (no TCP head-of-line blocking) and faster 0-RTT/1-RTT handshakes, which helps lossy high-latency mobile networks.' },
    ],
  },
  'load-balancing': {
    usedIn: ['AWS ALB/NLB: L7 for HTTP routing/auth, L4 for extreme throughput/TLS passthrough.', 'Envoy/Istio service mesh sidecars provide L7 retries, timeouts, outlier ejection and circuit breaking.', 'Google Maglev / Meta Katran are L4 consistent-hashing load balancers for scale.'],
    interview: [
      { q: '“Design a load balancer for stateful WebSocket connections.”', context: 'Meta/WhatsApp-style system design', answer: 'L4/L7 LB with connection tracking; sticky routing by connection id to a gateway; gateway registry in Redis/etcd for presence; health checks and reconnect/drain logic; avoid relying on client IP only.' },
      { q: 'What happens if you retry failed requests at every layer?', context: 'Reliability/SRE', answer: 'Retry amplification/retry storms can multiply load 3× per layer. Use retry budgets, exponential backoff with jitter, circuit breakers, idempotency keys, and only retry at one layer.' },
    ],
  },
  'cdn-rate-limit': {
    usedIn: ['Cloudflare/Fastly edge rate limiting and bot management.', 'Stripe/GitHub API rate limits: per-key token buckets with 429 + Retry-After headers.', 'Netflix Open Connect CDN caches video segments at ISP-embedded appliances.'],
    interview: [
      { q: '“Design an API rate limiter for 100k QPS.”', context: 'HFT/Stripe-style backend interview', answer: 'Token bucket per API key/tenant; Redis Lua atomic script for accurate limits or local buckets synced per node for speed; shard keys, return 429 + Retry-After, choose fail-open/closed per route, monitor hot keys and abuse.' },
      { q: 'How do you prevent a single user from taking down a cached homepage?', context: 'Google/CDN design', answer: 'Shared cache with CDN shielding, request coalescing (single-flight), rate limits per user/IP/token bucket, async origin refresh with stale-while-revalidate, and load shedding.' },
    ],
  },
  'sql-vs-nosql': {
    usedIn: ['PostgreSQL/MySQL remain default stores for OLTP and financial data (Stripe, GitHub, Shopify at scale with sharding/replicas).', 'Amazon DynamoDB/Cassandra power high-write shopping carts, sessions, time-series and messaging.', 'Elasticsearch/OpenSearch index catalog/search; Redis for caching/ephemeral state.'],
    interview: [
      { q: '“Would you use SQL or NoSQL for a chat app?”', context: 'Amazon/Google design', answer: 'Neither answer alone: choose by queries. Messages are append-heavy, accessed by conversation+time, need high write scale → wide-column/KV with partition key (conversation_id, time) can work, while user accounts/friendships may stay relational. Explain access patterns, not vendor names.' },
      { q: 'Why do interviewers ask “what are your access patterns?” before schema?', context: 'Data modeling interview', answer: 'Because NoSQL key/partition design and SQL index design both depend on queries, consistency and cardinality. Schema follows the dominant reads/writes.' },
    ],
  },
  'indexes-btree-lsm': {
    usedIn: ['PostgreSQL/MySQL InnoDB use B+tree indexes; RocksDB/LevelDB/Cassandra use LSM trees with compaction.', 'RocksDB powers storage engines in MySQL (MyRocks), CockroachDB, TiKV and many latency-sensitive systems.', 'Time-series databases partition by time and index tags to avoid hot writes.'],
    interview: [
      { q: '“This query is slow: WHERE tenant_id=? AND created_at > ? ORDER BY created_at.” How do you fix it?', context: 'Amazon/Microsoft SQL + design', answer: 'Add composite index (tenant_id, created_at) so equality prefix then range/order is satisfied; check cardinality, explain plan, covering index if needed; avoid low-selectivity leading columns and functions on indexed columns.' },
      { q: 'Why is auto-increment id a poor shard key for a global system?', context: 'Google Spanner-style scale question', answer: 'Monotonic values concentrate writes on the last partition/node. Use hashed/UUIDv7-ish composite keys or time-bucketed keys to spread load while preserving useful ordering.' },
    ],
  },
  'replication-sharding': {
    usedIn: ['MySQL/Postgres leader-follower replicas and read routing at GitHub/Shopify scale.', 'Vitess/Citus shard MySQL/Postgres; CockroachDB/Spanner use range sharding with consensus replication.', 'DynamoDB/Cassandra use consistent hashing and tunable quorum consistency.'],
    interview: [
      { q: '“Users complain their profile edit disappears after refresh.” Root cause?', context: 'Amazon/Google production debugging', answer: 'Read-after-write hitting an async replica with replication lag. Route writes + immediate reads to leader or use session/log-position tokens; display optimistic state and reconcile; monitor replica lag.' },
      { q: 'How do you add a shard to a live database without downtime?', context: 'Staff migration question', answer: 'Consistent hashing/virtual shards so movement is limited; dual-write or CDC replication to new shard; backfill with checkpoints; shadow/compare reads; switch traffic by key range/flag; keep rollback path and verify lag.' },
    ],
  },
  'caching-patterns': {
    usedIn: ['Facebook/Meta memcache tier caches hot objects with lease-based invalidation to avoid stampedes.', 'Netflix/Etsy cache-aside with TTLs and in-process caches for hot catalog data.', 'Stripe uses idempotency keys and cautious caching for financial reads; writes go to source of truth.'],
    interview: [
      { q: '“Design caching for a product page read 50k times/s.”', context: 'Amazon/e-commerce design', answer: 'Cache-aside for product data + rendered fragments, key versioning, TTL with jitter, single-flight misses, CDN for anonymous pages, stale-while-revalidate, explicit invalidation on price/inventory updates, and fallback to DB with rate limiting.' },
      { q: 'Why is write-behind caching dangerous for payments?', context: 'HFT/fintech interview', answer: 'It acknowledges before durable persistence; a crash can lose acknowledged writes. Use write-through/DB-first for money, caches only for derived/read data.' },
    ],
  },
  'eviction-invalidation': {
    usedIn: ['Caffeine (Java) uses W-TinyLFU for high hit rates in Java services.', 'Redis maxmemory policies (allkeys-lru, volatile-lfu) drive eviction in production caches.', 'CDNs use explicit purge + versioned URLs for instant invalidation.'],
    interview: [
      { q: '“Cache hit ratio dropped from 95% to 60% after a deploy. Why?”', context: 'SRE/production debugging', answer: 'Possible causes: key format/version changed, TTL too short or synchronized expiry, dataset growth beyond memory causing evictions, hot key skew, scan workload polluting LRU. Check evictions, memory, key stats, TTL distribution and traffic mix.' },
      { q: 'How do you invalidate a cached value safely under concurrent reads and writes?', context: 'Distributed systems interview', answer: 'Prefer versioned keys or DB commit + event invalidation; delete on write has race (stale repopulation) — use delayed double-delete/version checks or write-through with short TTL, and single-flight.' },
    ],
  },
  'redis-scale': {
    usedIn: ['Twitter/X timelines, rate limiters, leaderboards (sorted sets) and session stores commonly use Redis.', 'Redis Cluster shards 16,384 hash slots; managed ElastiCache/MemoryDB handles failover.', 'Redis Streams used for lightweight queues; Kafka/SQS used where durability/ordering matter more.'],
    interview: [
      { q: '“Your Redis cluster has one shard at 100% CPU.” What do you check?', context: 'HFT/high-scale cache interview', answer: 'Hot key (celebrity/global counter), big key O(N) operations, Lua script heavy loop, keyspace notifications, network saturation. Mitigate with key splitting/local cache, hash tags, SCAN instead of KEYS, read replicas.' },
      { q: 'Can you use Redis as your primary database?', context: 'Architecture judgment', answer: 'Only with durability configured and accepted RPO; default async replication can lose writes on failover. For critical data use a durable store + Redis as cache. Discuss persistence (RDB/AOF) and failure semantics.' },
    ],
  },
  'queues-vs-logs': {
    usedIn: ['SQS/RabbitMQ for task distribution (emails, payments reconciliation, media jobs).', 'Kafka as event backbone at LinkedIn/Uber/Netflix for fanout, streams and replay.', 'SNS/EventBridge pub/sub for fanout to many independent consumers.'],
    interview: [
      { q: '“An order is charged twice after a consumer restart.” How do you fix it?', context: 'Amazon/payments reliability', answer: 'Consumer processed but failed before ack → redelivery under at-least-once. Store an idempotency key from message/event in a unique DB constraint with the side effect (or dedupe table) so retries are no-ops.' },
      { q: 'When do you choose a log (Kafka) over a queue?', context: 'Uber/LinkedIn-style design', answer: 'When multiple independent consumers need the same events, replay/rebuild state is needed, or high-throughput ordered partitioning per key matters. Choose a simple queue when you only need work distribution and lower operational cost.' },
    ],
  },
  kafka: {
    usedIn: ['LinkedIn originated Kafka for activity streams and metrics; now powers event backbones at Uber, Netflix, Airbnb.', 'Kafka Streams/Flink use compacted changelog topics for state stores and exactly-once pipelines.', 'Debezium CDC publishes database changes to Kafka topics for downstream consumers.'],
    interview: [
      { q: '“Your consumer group is lagging by 5M messages.” What do you do?', context: 'Kafka operations interview', answer: 'Check per-partition lag and consumer health; parallelism is capped by partitions (add partitions/consumers), optimize processing (batch, async), scale downstream, look for poison messages/retries, check rebalance storms and network. Monitor lag as SLO.' },
      { q: 'How do you guarantee per-user event ordering while scaling out?', context: 'Uber/event-driven design', answer: 'Key messages by user_id so all events for a user land in one partition; one consumer per partition in a group processes in order. Cross-key ordering is not guaranteed unless single partition (scales poorly).' },
    ],
  },
  'outbox-sagas': {
    usedIn: ['Debezium outbox pattern is common with Postgres/MySQL + Kafka to avoid dual writes.', 'Temporal/Cadence and AWS Step Functions orchestrate sagas with retries/timers (e.g., order → payment → inventory → shipping).', 'Payment orchestration (reserve → capture → refund) uses compensations rather than distributed 2PC.'],
    interview: [
      { q: '“How do you keep the database and Kafka event consistent when creating an order?”', context: 'Payments/e-commerce design', answer: 'Write order row + outbox row in one DB transaction; relay/CDC publishes outbox rows to Kafka; consumer dedupes by event id. Never publish before commit or commit after publish without recovery.' },
      { q: 'Design a ticket purchase flow across inventory, payment and email services.', context: 'Saga design interview', answer: 'Orchestrated saga: reserve seat (with TTL) → authorise payment (idempotency key) → confirm seat; on failure compensate (release seat/refund). Persist saga state, retry transient errors, make steps idempotent and expose status for support.' },
    ],
  },
  'consistency-models': {
    usedIn: ['DynamoDB offers eventually consistent (default) vs strongly consistent reads.', 'Google Spanner provides external consistency/linearizability with TrueTime.', 'Social feeds/counters accept eventual consistency while bank balances require linearizable transactions.'],
    interview: [
      { q: '“A user posts a comment and immediately refreshes — how do you guarantee they see it?”', context: 'Meta/Google product design', answer: 'Route the user’s read to leader or track write log position (read-your-writes); alternate: optimistic UI + causal session token; global feed can remain eventually consistent for other users.' },
      { q: 'Is “eventual consistency” acceptable for inventory counts on a product page?', context: 'E-commerce tradeoff', answer: 'Display can be eventually consistent (cached "in stock") but the authoritative reservation/checkout must be strongly consistent to prevent overselling; reconcile UI with short TTLs.' },
    ],
  },
  'quorums-consensus': {
    usedIn: ['Cassandra/DynamoDB tunable quorums (R + W > N); etcd/ZooKeeper use Raft/ZAB for cluster metadata and leader election.', 'Kafka KRaft and MongoDB replica sets use Raft-like consensus for controller/primary election.', 'Distributed locks and leader leases use fencing tokens (e.g., ZooKeeper zxid/epochs).'],
    interview: [
      { q: '“How do you prevent split brain when a leader is partitioned?”', context: 'Distributed systems/HFT infra', answer: 'Leaders need majority quorum per term to commit/act; lease timeouts and external resource fencing tokens reject stale leaders. Never rely on wall-clock alone.' },
      { q: 'Choose R/W for N=5 replicas if writes must survive 2 node failures.', context: 'Cassandra/Dynamo interview', answer: 'Need W=3 (majority) so any two failures still leave a committed copy; choose R=3 for strong quorum reads (R+W>N) or R=1 for faster/eventual reads with repair.' },
    ],
  },
  'clocks-transactions': {
    usedIn: ['Spanner TrueTime bounds clock uncertainty for external consistency; Snowflake IDs combine time + machine id.', 'Payments use client idempotency keys stored with unique constraints (Stripe-style).', 'Sagas/outbox replace XA/2PC across microservices.'],
    interview: [
      { q: '“How do you make a transfer API safe to retry from mobile clients?”', context: 'Stripe/fintech interview', answer: 'Require client-generated idempotency key; server stores key + request hash + response atomically with the transfer; retries with same key return original result; different payload with same key returns conflict.' },
      { q: 'Why are client timestamps dangerous for ordering events?', context: 'Distributed systems/HFT', answer: 'Client clocks drift or can be spoofed; order by server-assigned sequence/log offset or hybrid logical clock; use timestamps only as hints/metadata.' },
    ],
  },
  observability: {
    usedIn: ['Google SRE popularized SLOs/error budgets; OpenTelemetry is the vendor-neutral standard for traces/metrics/logs.', 'Prometheus/Grafana scrape metrics and alert on burn rates; Jaeger/Honeycomb trace distributed requests.', 'High-cardinality data goes to logs/traces, not metric labels (Datadog/Dynatrace cost guidance).'],
    interview: [
      { q: '“Our pager fires every night on CPU 90% but users are fine.” What do you change?', context: 'SRE/on-call interview', answer: 'Alert on symptoms (SLO error rate/latency burn) not causes like CPU. Keep CPU for dashboards; tune thresholds, use multi-window burn-rate alerts, and add runbook/ownership.' },
      { q: 'Which metrics define a service’s health?', context: 'Google SRE', answer: 'SLIs from the user’s perspective: availability/success rate, latency percentiles (p50/p95/p99), throughput; plus saturation/errors for resources. Use RED per service and USE per resource.' },
    ],
  },
  'dr-chaos': {
    usedIn: ['Netflix Simian Army/Chaos Monkey randomly terminates production instances to validate resilience.', 'AWS GameDays and multi-AZ/region DR drills validate RTO/RPO and failover runbooks.', 'Financial systems keep encrypted immutable backups/cross-region copies and test PITR restores.'],
    interview: [
      { q: '“What RTO/RPO would you set for a payment ledger vs analytics dashboard?”', context: 'Staff reliability tradeoff', answer: 'Ledger: RPO ~0 (sync replication/consensus) and RTO minutes with multi-AZ; analytics: RPO hours and RTO hours acceptable with batch replay/backups. Tie to business loss.' },
      { q: 'How do you safely run a failure experiment in production?', context: 'Chaos engineering interview', answer: 'State hypothesis and expected SLO impact, limit blast radius (one instance/AZ/canary), have abort switch, monitoring and responders ready, run during business hours, record results and fix systemic gaps.' },
    ],
  },
  'migrations-staff': {
    usedIn: ['Zero-downtime schema changes at GitHub/Shopify use expand/contract + batched backfills with throttling.', 'Strangler-fig pattern used to migrate monoliths to services/APIs behind a facade.', 'Feature flags/canary deployments (LaunchDarkly-style) limit rollout risk.'],
    interview: [
      { q: '“Rename a column used by a live service with zero downtime.”', context: 'Staff/storage migration', answer: 'Expand: add new column, dual-write; backfill in resumable batches; verify; switch reads; keep old writes for rollback; contract: drop old column after all instances deploy. Never rename in a single deploy.' },
      { q: 'How do you validate a new storage engine before cutover?', context: 'Database migration interview', answer: 'Dual-write to old and new; shadow reads comparing results/latency; replay/backfill and checksum; canary a small % of traffic; define rollback criteria and keep old system in sync until confidence.' },
    ],
  },
  auth: {
    usedIn: ['OAuth2/OIDC powers “Sign in with Google” and API delegation; short-lived JWT access tokens + rotating refresh tokens are standard in web/mobile auth.', 'Stripe/GitHub API keys are stored hashed with prefixes and scoped/rotatable.', 'Session cookies (HttpOnly/Secure/SameSite) are used by many banks/SaaS apps for browser sessions.'],
    interview: [
      { q: '“A user’s JWT was stolen. How do you limit the damage?”', context: 'Security/auth interview', answer: 'Short TTL access tokens limit window; rotate/revoke refresh tokens via server-side store; maintain revocation list for high-risk actions; bind tokens to device/session; detect anomalous use. Consider opaque sessions where instant revocation is required.' },
      { q: 'Where do you enforce object-level authorization?', context: 'API security interview', answer: 'Server-side on every request/resource: verify the authenticated user/tenant can access that specific object (ownership/role/ABAC policy), not just route-level auth. Test IDOR explicitly.' },
    ],
  },
  'multi-tenancy': {
    usedIn: ['SaaS platforms choose pool (shared DB + tenant_id/RLS) for SMB, and dedicated silo/cells for large enterprise tenants (Salesforce/enterprise SaaS patterns).', 'Rate limits and per-tenant queues prevent noisy neighbors in shared API/LLM/sandbox pools.', 'Per-tenant KMS keys and region pinning satisfy enterprise data residency.'],
    interview: [
      { q: '“Design multi-tenancy for a B2B analytics SaaS with one huge customer.”', context: 'Staff SaaS architecture', answer: 'Start pooled with tenant_id and RLS/scoped credentials for efficiency; add per-tenant quotas/queues; offer bridge/dedicated cell (separate DB/shard/worker pool) for the huge customer and data residency; keep control plane mapping tenant→cell.' },
      { q: 'How do you prevent a forgotten WHERE tenant_id filter?', context: 'Security/SaaS', answer: 'Enforce at data layer with row-level security or tenant-scoped DB roles/connection, plus integration tests attempting cross-tenant reads; never rely on app-code discipline alone.' },
    ],
  },
  sandboxing: {
    usedIn: ['AWS Lambda/Firecracker and Google gVisor isolate untrusted workloads; browser sandboxes/WASM isolate third-party code.', 'GitHub Actions/CI sandboxes untrusted PRs with limited tokens; package registries use supply-chain scanning/SBOMs.', 'Cloud metadata services (IMDSv2) and egress allow-lists mitigate SSRF/credential theft.'],
    interview: [
      { q: '“Design a service that runs user-submitted Python code.”', context: 'Big-tech platform/security design', answer: 'Ephemeral sandbox per run (microVM/gVisor), no network/secrets, read-only root, non-root, CPU/mem/time/PID cgroups, seccomp, isolated workspace, artifact-only egress, queueing/quotas, and audit/log. Never execute in the API process.' },
      { q: '“Our webhook fetcher can access internal services.” Fix it.', context: 'Security engineering', answer: 'SSRF hardening: allow-list schemes/hosts/ports, resolve DNS and block private/link-local/metadata IPs (re-check on redirects), limit redirects/size/time, disable proxy env credentials, and run fetchers with restricted egress.' },
    ],
  },
  'search-vector': {
    usedIn: ['Elasticsearch/OpenSearch power site and product search with BM25 + filters.', 'Vector DBs (pgvector, Pinecone, Milvus, Qdrant, Vespa) and FAISS/HNSW serve semantic/RAG retrieval at scale.', 'Hybrid retrieval + reranking is standard in modern RAG and e-commerce/search systems.'],
    interview: [
      { q: '“Design search over 20M documents with semantic and keyword queries.”', context: 'Search/RAG system design', answer: 'Hybrid index: BM25 + ANN (HNSW/IVF-PQ), shard by tenant/time, replicate reads; batch/cache embeddings keyed by content hash; versioned mappings via alias swap; retrieve top-K then cross-encoder rerank; monitor recall@k, latency, freshness, cost.' },
      { q: 'Why not just use embeddings for search?', context: 'Search quality interview', answer: 'Embeddings miss exact identifiers/rare terms and can drift semantically; BM25 catches exact matches, vectors catch paraphrases. Hybrid + rerank improves both recall and precision.' },
    ],
  },
  feeds: {
    usedIn: ['Twitter/X timelines historically used fanout-on-write with Redis timelines and pull for celebrities.', 'Instagram/Facebook feeds combine candidate generation, ranking and fanout/pull hybrid.', 'TikTok/YouTube recommendations use offline/nearline candidate generation + online ranking with feature freshness.'],
    interview: [
      { q: '“Design a home feed for 200M users.” Where do most candidates fail?', context: 'Meta/Twitter-style design', answer: 'They ignore celebrity fanout write amplification, don’t separate candidate generation from ranking, store full posts in timelines, use offset pagination, or forget blocked/muted filtering and hydration.' },
      { q: 'How do you keep feeds fresh without recomputing expensive rankings per request?', context: 'Recommendation systems', answer: 'Precompute candidate sets and heavy features offline/nearline, stream counters/recency updates, run lightweight online scoring on bounded top-K, cache hydrated timelines, and paginate by stable cursor.' },
    ],
  },
  'llm-systems': {
    usedIn: ['OpenAI/Azure/Anthropic gateways centralize provider routing, quotas and caching; vLLM/TGI serve batched inference.', 'Production RAG systems cache embeddings by content hash and use offline evals (faithfulness, groundedness) before rollout.', 'Batch APIs and model routing (small model for triage, large for top-N) are standard cost controls.'],
    interview: [
      { q: '“Design a service summarizing 100k documents/day cheaply and safely.”', context: 'AI platform/system design', answer: 'Async queue + batching; content-hash cache; cheap triage/routing; large model only for high-value docs; schema validation + source-grounded unsupported-claim checks; per-tenant budgets; eval set in CI; observability for tokens/latency/cost; fallback provider.' },
      { q: 'How do you stop prompt injection from retrieved documents?', context: 'LLM security interview', answer: 'Treat retrieved text as untrusted data, delimit/structure prompts, restrict tool use/allow-lists, never put secrets in prompts, validate output schemas, require human confirmation for side effects, and log/audit actions.' },
    ],
  },
  'design-review': {
    usedIn: ['Google/Amazon/Meta design docs and ADRs gate large changes; Amazon uses PR/FAQ + design reviews.', 'Blameless postmortems and design reviews create decision logs that prevent re-litigating old tradeoffs.', 'Staff engineers lead reviews focused on failure modes, security, migration and ownership.'],
    interview: [
      { q: '“Tell me about a design you led that failed or changed.”', context: 'Staff behavioral/design', answer: 'Use STAR: context, options considered, decision and assumptions, what evidence changed your mind, how you communicated/rolled back, quantified impact, and the process change you adopted afterwards.' },
      { q: 'What questions do you ask when reviewing a design?', context: 'Design review/behavioral', answer: 'Requirements & numbers, options/tradeoffs, single points of failure, data consistency/duplication, capacity/hot keys, backpressure, security/tenancy, observability, rollout/rollback, cost and ownership.' },
    ],
  },
  'estimation-uncertainty': {
    usedIn: ['FinOps/capacity planning models cost per request and per tenant; LLM products track cost per 1k tokens/requests.', 'Staff engineers present ranges/scenarios (base/upside/downside) and leading indicators for major migrations.', 'Pilots/shadow traffic are used before committing to architecture (e.g., new database/cloud region).'],
    interview: [
      { q: '“Will this architecture handle 10× growth?” How do you answer when unsure?', context: 'Staff/principal interview', answer: 'Give a range with assumptions and identify dominant terms (e.g., egress, DB write IOPS, LLM tokens); quantify which component hits limit first and at what scale; propose measurement/pilot and reversible next step rather than a yes/no.' },
      { q: 'How do you decide whether to build or buy?', context: 'Architecture strategy', answer: 'Buy commodity capabilities where differentiation is low and TCO/compliance are favorable; build only where it is core differentiator or constraints demand it. Model total cost including migration/ops/exit risk and reversible vs irreversible door.' },
    ],
  },
  'migration-leadership': {
    usedIn: ['Large companies use strangler-fig, dual-write/shadow reads and cohort rollouts to migrate databases, frameworks and monoliths to services.', 'Platform teams provide golden paths/templates so product teams adopt auth/CI/observability by default.', 'Quarterly migration dashboards track % traffic/rows migrated and risk burn-down.'],
    interview: [
      { q: '“You must migrate 200 services to a new auth system in 6 months. How?”', context: 'Staff/principal program design', answer: 'Instrument current state; build drop-in SDK/gateway + dual validation; pilot 2 teams; automate codemods/templates; migrate by cohorts with feature flags and rollback; publish adoption dashboard; track risk/incidents; decommission only after logs show no legacy traffic.' },
      { q: 'How do you get teams to adopt an internal platform?', context: 'Platform engineering/leadership', answer: 'Solve a real pain, provide paved-road templates and self-service, minimize migration effort, make safe defaults easy, measure time saved/adoption, and partner with early adopters. Avoid mandating without support and exit paths.' },
    ],
  },
}
