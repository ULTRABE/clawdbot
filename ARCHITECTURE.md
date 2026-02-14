# System Architecture

## Overview

Production-grade AI assistant platform with strict RBAC, provider-agnostic design, and horizontal scalability.

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         Telegram API                         │
└──────────────────────────┬──────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────┐
│                      Telegraf Bot                            │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              Middleware Chain                        │   │
│  │  ┌────────────┐  ┌────────────┐  ┌────────────┐    │   │
│  │  │   Error    │→ │    Auth    │→ │   Group    │    │   │
│  │  │  Handler   │  │ Middleware │  │   Auth     │    │   │
│  │  └────────────┘  └────────────┘  └────────────┘    │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────┐   │
│  │                  Bot Handlers                        │   │
│  │  • /login  • /sudo  • /auth  • /models              │   │
│  │  • /usage  • /budget  • /status                     │   │
│  │  • text    • document  • voice                      │   │
│  └──────────────────────────────────────────────────────┘   │
└───────────┬──────────────────────────────────┬──────────────┘
            │                                  │
            ▼                                  ▼
┌───────────────────────┐          ┌───────────────────────┐
│   Services Layer      │          │   HTTP Server         │
│  ┌─────────────────┐  │          │  ┌─────────────────┐  │
│  │  Auth Service   │  │          │  │  GET /health    │  │
│  │  • Login        │  │          │  │  • DB status    │  │
│  │  • Session      │  │          │  │  • Redis status │  │
│  │  • Promotion    │  │          │  │  • LLM status   │  │
│  └─────────────────┘  │          │  └─────────────────┘  │
│  ┌─────────────────┐  │          └───────────────────────┘
│  │ Budget Service  │  │
│  │  • Track usage  │  │
│  │  • Check limit  │  │
│  │  • Get stats    │  │
│  └─────────────────┘  │
│  ┌─────────────────┐  │
│  │  File Service   │  │
│  │  • Download     │  │
│  │  • Extract text │  │
│  │  • Validate     │  │
│  └─────────────────┘  │
│  ┌─────────────────┐  │
│  │ Voice Service   │  │
│  │  • Convert      │  │
│  │  • Transcribe   │  │
│  └─────────────────┘  │
└───────────┬───────────┘
            │
            ▼
┌───────────────────────────────────────────────────────────┐
│                    LLM Provider Layer                      │
│  ┌─────────────────────────────────────────────────────┐  │
│  │              LLMProvider Interface                  │  │
│  │  • generateResponse(input): Promise<output>         │  │
│  │  • generateEmbedding(text): Promise<number[]>       │  │
│  └─────────────────────────────────────────────────────┘  │
│  ┌─────────────────────┐      ┌─────────────────────┐    │
│  │ OpenAI Compatible   │      │   Mock Provider     │    │
│  │  • OpenAI           │      │  • Development      │    │
│  │  • Azure OpenAI     │      │  • Testing          │    │
│  │  • Any compatible   │      └─────────────────────┘    │
│  └─────────────────────┘                                  │
└───────────────────────────────────────────────────────────┘
            │
            ▼
┌───────────────────────────────────────────────────────────┐
│                    Data Layer                              │
│  ┌─────────────────────┐      ┌─────────────────────┐    │
│  │    PostgreSQL       │      │       Redis         │    │
│  │  ┌───────────────┐  │      │  ┌───────────────┐  │    │
│  │  │ users         │  │      │  │ sessions      │  │    │
│  │  │ sessions      │  │      │  │ cache         │  │    │
│  │  │ usage_logs    │  │      │  └───────────────┘  │    │
│  │  │ auth_groups   │  │      │                     │    │
│  │  │ model_prefs   │  │      │  TTL: 30 days      │    │
│  │  └───────────────┘  │      └─────────────────────┘    │
│  │                     │                                  │
│  │  Persistent Storage │      Session & Cache            │
│  └─────────────────────┘                                  │
└───────────────────────────────────────────────────────────┘
```

## Component Details

### 1. Telegram Bot Layer

**Technology**: Telegraf.js

**Responsibilities**:
- Receive messages from Telegram
- Route to appropriate handlers
- Apply middleware chain
- Send responses

**Middleware Chain**:
1. **Error Handler** - Catch and log all errors
2. **Auth Middleware** - Validate session, load user
3. **Group Auth Middleware** - Check group authorization
4. **RBAC Middleware** - Enforce role-based access

### 2. Services Layer

#### Auth Service
```typescript
class AuthService {
  async login(username, password, chatId): Promise<LoginResult>
  async validateSession(chatId): Promise<User | null>
  async promoteUser(username, role): Promise<Result>
}
```

**Features**:
- Bcrypt password hashing (12 rounds)
- JWT token generation (30-day expiry)
- Session management (DB + Redis)
- First user becomes owner

#### Budget Service
```typescript
class BudgetService {
  async checkBudget(): Promise<BudgetStatus>
  async logUsage(userId, model, input, output, duration): Promise<void>
  async getUserStats(userId): Promise<Stats>
}
```

**Features**:
- Character-based tracking (provider-agnostic)
- Monthly limit enforcement
- Per-user statistics
- Global budget monitoring

#### File Service
```typescript
class FileService {
  async downloadFile(url, token): Promise<Buffer>
  async extractText(buffer, mimeType): Promise<string>
  validateMimeType(mimeType): boolean
}
```

**Features**:
- Support: txt, pdf, docx
- Max size: 10MB
- MIME validation
- Temp file cleanup

#### Voice Service
```typescript
class VoiceService {
  async convertOggToWav(oggPath): Promise<string>
  async transcribeAudio(audioPath): Promise<string>
}
```

**Features**:
- FFmpeg conversion
- Transcription ready (extensible)
- Temp file cleanup

### 3. LLM Provider Layer

**Interface**:
```typescript
interface LLMProvider {
  generateResponse(input: LLMInput): Promise<LLMOutput>
  generateEmbedding?(text: string): Promise<number[]>
}
```

**Implementations**:
- **OpenAICompatibleProvider** - Production
- **MockLLMProvider** - Development/Testing

**Features**:
- 10-second timeout
- Graceful error handling
- No vendor lock-in
- Easy to extend

### 4. Data Layer

#### PostgreSQL Schema

```sql
users
  - id (PK)
  - username (UNIQUE)
  - password_hash
  - role (owner/admin/user)
  - chat_id (UNIQUE)
  - created_at, updated_at

sessions
  - id (PK)
  - user_id (FK)
  - token (UNIQUE)
  - chat_id
  - expires_at
  - created_at

usage_logs
  - id (PK)
  - user_id (FK)
  - model_identifier
  - input_size
  - output_size
  - execution_duration_ms
  - timestamp

authorized_groups
  - id (PK)
  - chat_id (UNIQUE)
  - authorized_by (FK)
  - created_at

model_preferences
  - id (PK)
  - user_id (FK, UNIQUE)
  - model_identifier
  - created_at, updated_at
```

#### Redis Structure

```
session:{chatId} → JWT token (TTL: 30 days)
```

## Data Flow

### Authentication Flow

```
1. User sends /login username password
   ↓
2. Bot receives message
   ↓
3. AuthService.login()
   ↓
4. Check if first user
   ↓
5. If yes: Create owner with provided credentials
   If no: Validate credentials against DB
   ↓
6. Generate JWT token
   ↓
7. Store session in PostgreSQL
   ↓
8. Cache session in Redis (30 days)
   ↓
9. Return success message
```

### AI Request Flow

```
1. User sends text message
   ↓
2. Error Handler middleware
   ↓
3. Auth Middleware
   - Check Redis for session
   - If not found, check PostgreSQL
   - Validate JWT
   - Load user from DB
   ↓
4. Group Auth Middleware (if group chat)
   - Check if group authorized
   - If not, IGNORE
   ↓
5. RBAC Middleware
   - Check user role
   - If not admin/owner, IGNORE
   ↓
6. Budget Check
   - Get current month usage
   - If exceeded, return error
   ↓
7. LLM Provider
   - Call generateResponse()
   - 10-second timeout
   - Handle errors gracefully
   ↓
8. Log Usage
   - Store in usage_logs table
   - Track input/output size
   - Record duration
   ↓
9. Send response to user
```

### File Processing Flow

```
1. User sends document
   ↓
2. Middleware chain (auth + RBAC)
   ↓
3. Validate file
   - Check size (max 10MB)
   - Check MIME type (txt/pdf/docx)
   ↓
4. Download file
   - Get file link from Telegram
   - Download to buffer
   ↓
5. Extract text
   - txt: direct read
   - pdf: pdf-parse
   - docx: mammoth
   ↓
6. Send to LLM
   - Truncate if needed (10k chars)
   - Generate response
   ↓
7. Log usage
   ↓
8. Send response
   ↓
9. Cleanup temp files
```

## Deployment Architecture

### Docker Compose (Development/VPS)

```
┌─────────────────────────────────────────┐
│              Docker Host                 │
│  ┌────────────────────────────────────┐ │
│  │  ai-assistant-app                  │ │
│  │  - Node.js 20                      │ │
│  │  - Port: 3000                      │ │
│  │  - Restart: unless-stopped         │ │
│  └────────────────────────────────────┘ │
│  ┌────────────────────────────────────┐ │
│  │  ai-assistant-postgres             │ │
│  │  - PostgreSQL 16                   │ │
│  │  - Port: 5432                      │ │
│  │  - Volume: postgres_data           │ │
│  └────────────────────────────────────┘ │
│  ┌────────────────────────────────────┐ │
│  │  ai-assistant-redis                │ │
│  │  - Redis 7                         │ │
│  │  - Port: 6379                      │ │
│  │  - Volume: redis_data              │ │
│  └────────────────────────────────────┘ │
└─────────────────────────────────────────┘
```

### Railway (Production)

```
┌─────────────────────────────────────────┐
│           Railway Project                │
│  ┌────────────────────────────────────┐ │
│  │  App Service                       │ │
│  │  - Auto-deploy from GitHub         │ │
│  │  - Auto-scaling                    │ │
│  │  - Health checks                   │ │
│  └────────────────────────────────────┘ │
│  ┌────────────────────────────────────┐ │
│  │  PostgreSQL Plugin                 │ │
│  │  - Managed database                │ │
│  │  - Auto-backups                    │ │
│  │  - Connection pooling              │ │
│  └────────────────────────────────────┘ │
│  ┌────────────────────────────────────┐ │
│  │  Redis Plugin                      │ │
│  │  - Managed cache                   │ │
│  │  - High availability               │ │
│  └────────────────────────────────────┘ │
└─────────────────────────────────────────┘
```

## Scalability

### Horizontal Scaling

**Stateless Design**:
- No in-memory state
- All state in PostgreSQL/Redis
- Multiple instances safe

**Load Balancing**:
```
┌─────────────┐
│ Load Balancer│
└──────┬──────┘
       │
   ┌───┴───┐
   │       │
   ▼       ▼
┌─────┐ ┌─────┐
│App 1│ │App 2│
└──┬──┘ └──┬──┘
   │       │
   └───┬───┘
       │
   ┌───┴───┐
   │       │
   ▼       ▼
┌──────┐ ┌──────┐
│ DB   │ │Redis │
└──────┘ └──────┘
```

### Database Scaling

**Read Replicas**:
```
┌─────────┐
│ Primary │
└────┬────┘
     │
  ┌──┴──┐
  │     │
  ▼     ▼
┌───┐ ┌───┐
│R1 │ │R2 │
└───┘ └───┘
```

**Connection Pooling**:
- Max 20 connections per instance
- Idle timeout: 30s
- Connection timeout: 10s

### Redis Scaling

**Cluster Mode**:
```
┌─────┐ ┌─────┐ ┌─────┐
│Node1│ │Node2│ │Node3│
└─────┘ └─────┘ └─────┘
```

**Sentinel Mode**:
```
┌────────┐
│ Master │
└───┬────┘
    │
┌───┴───┐
│       │
▼       ▼
┌────┐ ┌────┐
│Slv1│ │Slv2│
└────┘ └────┘
```

## Security Architecture

### Defense in Depth

```
Layer 1: Network
  - Firewall rules
  - SSL/TLS encryption
  - DDoS protection

Layer 2: Application
  - Input validation
  - RBAC enforcement
  - Rate limiting

Layer 3: Authentication
  - Bcrypt hashing
  - JWT tokens
  - Session management

Layer 4: Data
  - Encrypted at rest
  - Encrypted in transit
  - Regular backups

Layer 5: Monitoring
  - Structured logging
  - Health checks
  - Audit trails
```

### RBAC Enforcement Points

```
┌─────────────────────────────────────┐
│         Every Request               │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│    1. Session Validation            │
│       - Check Redis cache           │
│       - Verify JWT signature        │
│       - Check expiry                │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│    2. User Lookup                   │
│       - Query PostgreSQL            │
│       - Load user record            │
│       - Get current role            │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│    3. Role Check                    │
│       - Compare required role       │
│       - owner > admin > user        │
│       - Allow or IGNORE             │
└──────────────┬──────────────────────┘
               │
               ▼
┌─────────────────────────────────────┐
│    4. Process Request               │
└─────────────────────────────────────┘
```

## Error Handling

### Error Propagation

```
Error Occurs
    ↓
Catch in handler
    ↓
Log with context
    ↓
Return safe message
    ↓
Never crash
```

### Graceful Degradation

```
LLM Provider Fails
    ↓
Return error message
    ↓
Log for monitoring
    ↓
Continue serving other requests

Database Connection Lost
    ↓
Retry with backoff
    ↓
Return service unavailable
    ↓
Alert monitoring

Redis Connection Lost
    ↓
Fall back to database
    ↓
Continue operation
    ↓
Alert monitoring
```

## Monitoring Architecture

### Health Checks

```
GET /health
    ↓
Check PostgreSQL
    ↓
Check Redis
    ↓
Check LLM Provider
    ↓
Return status
```

### Logging

```
Application Events
    ↓
Structured JSON logs
    ↓
Pino logger
    ↓
stdout/stderr
    ↓
Log aggregation service
```

### Metrics (Future)

```
Application
    ↓
Prometheus metrics
    ↓
Grafana dashboard
    ↓
Alerts
```

## Technology Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Runtime | Node.js | 20+ |
| Language | TypeScript | 5.3+ |
| Bot Framework | Telegraf | 4.16+ |
| Database | PostgreSQL | 16+ |
| Cache | Redis | 7+ |
| HTTP Server | Node http | Built-in |
| Logger | Pino | 8+ |
| Auth | JWT + Bcrypt | Latest |
| File Processing | pdf-parse, mammoth | Latest |
| Voice Processing | ffmpeg-static | Latest |

## Design Principles

1. **Stateless** - No in-memory state, horizontally scalable
2. **Provider-Agnostic** - No vendor lock-in for AI
3. **Security-First** - RBAC enforced at every layer
4. **Fail-Safe** - Graceful degradation, never crash
5. **Observable** - Structured logging, health checks
6. **Maintainable** - Clean architecture, typed code
7. **Deployable** - Docker, Railway, VPS ready
8. **Testable** - Mock providers, dependency injection
