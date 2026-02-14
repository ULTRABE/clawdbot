# AI Assistant Platform

Production-grade AI assistant platform with Telegram bot, strict RBAC, provider-agnostic AI layer, and deployment-ready configuration.

## Features

- **Telegram Bot** - Primary interface with natural conversation (no commands required)
- **Strict Access Control** - Role-based authentication (owner/admin/user)
- **Provider-Agnostic AI** - LLM adapter pattern supporting any OpenAI-compatible API
- **Persistent Storage** - PostgreSQL for data, Redis for sessions
- **Usage Tracking** - Provider-neutral character-based budget enforcement
- **File Support** - Process txt, pdf, docx files (max 10MB)
- **Voice Support** - Convert and transcribe voice messages
- **Health Monitoring** - `/health` endpoint for deployment monitoring
- **Zero Runtime Errors** - Comprehensive error handling and graceful degradation

## Architecture

```
backend/
├── src/
│   ├── bot/              # Telegram bot handlers and middleware
│   ├── cache/            # Redis session management
│   ├── config/           # Environment configuration
│   ├── database/         # PostgreSQL migrations and repositories
│   ├── llm/              # Provider-agnostic LLM interface
│   ├── server/           # HTTP health endpoint
│   ├── services/         # Business logic services
│   ├── types/            # TypeScript type definitions
│   ├── utils/            # Logging and utilities
│   └── index.ts          # Application entry point
├── Dockerfile
├── package.json
└── tsconfig.json
```

## Access Control

The system starts in **LOCKED MODE**:

1. **First Login** - Creates owner account using `ADMIN_USERNAME` and `ADMIN_PASSWORD`
2. **Default Role** - New authenticated users get `role=user` (no AI access)
3. **Role Hierarchy** - `owner > admin > user`
4. **AI Access** - Only `owner` and `admin` roles can trigger AI responses
5. **Promotion** - Only owner can promote users: `/sudo <username>`

### Commands

- `/login <username> <password>` - Authenticate (anyone)
- `/sudo <username>` - Promote user to admin (owner only)
- `/auth <chat_id>` - Authorize group chat (owner only)
- `/models` - View current model (admin/owner)
- `/usage` - View usage statistics (admin/owner)
- `/budget <amount>` - View budget limit (owner only)
- `/status` - System status (admin/owner)

## Environment Variables

```bash
# Required
BOT_TOKEN=                    # Telegram bot token from @BotFather
DATABASE_URL=                 # PostgreSQL connection string
REDIS_URL=                    # Redis connection string
JWT_SECRET=                   # Secure random string (min 32 chars)
ADMIN_USERNAME=               # Initial owner username
ADMIN_PASSWORD=               # Initial owner password

# Optional
MONTHLY_BUDGET_LIMIT=100000   # Character-based budget limit
PORT=3000                     # HTTP server port
NODE_ENV=production           # Environment mode

# LLM Provider (optional, uses mock if not set)
LLM_API_KEY=                  # API key for LLM provider
LLM_BASE_URL=https://api.openai.com/v1
LLM_DEFAULT_MODEL=gpt-3.5-turbo
```

## Local Development

### Prerequisites

- Node.js 20+
- Docker and Docker Compose
- Telegram Bot Token

### Setup

1. **Clone and configure**
   ```bash
   cp .env.example .env
   # Edit .env with your credentials
   ```

2. **Start infrastructure**
   ```bash
   docker-compose up -d postgres redis
   ```

3. **Install dependencies**
   ```bash
   cd backend
   npm install
   ```

4. **Run migrations**
   ```bash
   npm run migrate
   ```

5. **Start development server**
   ```bash
   npm run dev
   ```

6. **Health check**
   ```bash
   curl http://localhost:3000/health
   ```

## Docker Deployment

### Using Docker Compose

```bash
# Configure environment
cp .env.example .env
# Edit .env with your credentials

# Start all services
docker-compose up -d

# View logs
docker-compose logs -f app

# Stop services
docker-compose down
```

### Using Docker Only

```bash
# Build image
cd backend
docker build -t ai-assistant .

# Run container
docker run -d \
  --name ai-assistant \
  -p 3000:3000 \
  -e BOT_TOKEN=your_token \
  -e DATABASE_URL=your_db_url \
  -e REDIS_URL=your_redis_url \
  -e JWT_SECRET=your_secret \
  -e ADMIN_USERNAME=admin \
  -e ADMIN_PASSWORD=your_password \
  -e LLM_API_KEY=your_llm_key \
  ai-assistant
```

## Railway Deployment

1. **Create Railway project**
   ```bash
   # Install Railway CLI
   npm install -g @railway/cli
   
   # Login
   railway login
   
   # Initialize project
   railway init
   ```

2. **Add services**
   - Add PostgreSQL database
   - Add Redis database
   - Link to GitHub repository

3. **Configure environment variables**
   ```
   BOT_TOKEN=your_telegram_bot_token
   DATABASE_URL=${{Postgres.DATABASE_URL}}
   REDIS_URL=${{Redis.REDIS_URL}}
   JWT_SECRET=your_secure_jwt_secret
   ADMIN_USERNAME=admin
   ADMIN_PASSWORD=your_secure_password
   MONTHLY_BUDGET_LIMIT=100000
   PORT=3000
   LLM_API_KEY=your_llm_api_key
   LLM_BASE_URL=https://api.openai.com/v1
   LLM_DEFAULT_MODEL=gpt-3.5-turbo
   ```

4. **Deploy**
   ```bash
   railway up
   ```

5. **Monitor**
   - Check logs: `railway logs`
   - Health endpoint: `https://your-app.railway.app/health`

## VPS Deployment

### Using Docker Compose

1. **Install Docker**
   ```bash
   curl -fsSL https://get.docker.com -o get-docker.sh
   sh get-docker.sh
   ```

2. **Clone repository**
   ```bash
   git clone https://github.com/yourusername/ai-assistant-platform.git
   cd ai-assistant-platform
   ```

3. **Configure environment**
   ```bash
   cp .env.example .env
   nano .env  # Edit with your credentials
   ```

4. **Deploy**
   ```bash
   docker-compose up -d
   ```

5. **Setup auto-restart**
   ```bash
   # Add to crontab
   @reboot cd /path/to/ai-assistant-platform && docker-compose up -d
   ```

### Using PM2 (Node.js)

1. **Install dependencies**
   ```bash
   # Install Node.js 20
   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
   sudo apt-get install -y nodejs
   
   # Install PostgreSQL and Redis
   sudo apt-get install -y postgresql redis-server
   
   # Install PM2
   npm install -g pm2
   ```

2. **Setup application**
   ```bash
   git clone https://github.com/yourusername/ai-assistant-platform.git
   cd ai-assistant-platform/backend
   npm install
   npm run build
   ```

3. **Configure environment**
   ```bash
   cp ../.env.example .env
   nano .env  # Edit with your credentials
   ```

4. **Start with PM2**
   ```bash
   pm2 start dist/index.js --name ai-assistant
   pm2 save
   pm2 startup
   ```

## GitHub Deployment

### GitHub Actions (to Railway)

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Railway

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Install Railway
        run: npm install -g @railway/cli
      
      - name: Deploy
        run: railway up
        env:
          RAILWAY_TOKEN: ${{ secrets.RAILWAY_TOKEN }}
```

### GitHub Actions (to VPS)

Create `.github/workflows/deploy-vps.yml`:

```yaml
name: Deploy to VPS

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to VPS
        uses: appleboy/ssh-action@master
        with:
          host: ${{ secrets.VPS_HOST }}
          username: ${{ secrets.VPS_USERNAME }}
          key: ${{ secrets.VPS_SSH_KEY }}
          script: |
            cd /path/to/ai-assistant-platform
            git pull
            docker-compose down
            docker-compose up -d --build
```

## Usage Flow

1. **Initial Setup**
   ```
   User: /login admin your_password
   Bot: Owner account created successfully
   ```

2. **Create Additional Users**
   - Users authenticate with `/login username password`
   - Default role is `user` (no AI access)

3. **Promote to Admin**
   ```
   Owner: /sudo username
   Bot: User username promoted to admin
   ```

4. **Natural Conversation** (admin/owner only)
   ```
   Admin: What is the weather like?
   Bot: [AI response]
   ```

5. **File Processing** (admin/owner only)
   - Send document (txt/pdf/docx)
   - Bot processes and responds

6. **Voice Messages** (admin/owner only)
   - Send voice message
   - Bot transcribes and responds

## Budget Enforcement

- Tracks character count (input + output)
- Monthly limit enforced globally
- When exceeded:
  - AI calls blocked
  - Users notified
  - Owner can adjust via environment variable

## Security Features

- Bcrypt password hashing (12 rounds)
- JWT session tokens (30-day expiry)
- Redis session caching
- Role-based middleware enforcement
- No hardcoded credentials
- Structured logging (secrets redacted)
- Input validation
- File size limits (10MB)
- MIME type validation

## Monitoring

### Health Endpoint

```bash
curl http://localhost:3000/health
```

Response:
```json
{
  "status": "ok",
  "redis": "connected",
  "database": "connected",
  "provider": "ready"
}
```

### Logs

```bash
# Docker Compose
docker-compose logs -f app

# PM2
pm2 logs ai-assistant

# Railway
railway logs
```

## Troubleshooting

### Bot not responding
- Check bot token is correct
- Verify user has admin/owner role
- Check budget not exceeded
- Review logs for errors

### Database connection failed
- Verify DATABASE_URL is correct
- Check PostgreSQL is running
- Ensure migrations ran successfully

### Redis connection failed
- Verify REDIS_URL is correct
- Check Redis is running
- Test with `redis-cli ping`

### LLM provider errors
- Verify LLM_API_KEY is set
- Check LLM_BASE_URL is correct
- Test API key with curl
- Review provider-specific rate limits

## License

MIT

## Support

For issues and questions, please open a GitHub issue.
