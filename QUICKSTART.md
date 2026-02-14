# Quick Start Guide

Get the AI Assistant Platform running in 5 minutes.

## Prerequisites

- Node.js 20+
- Docker and Docker Compose
- Telegram account

## Step 1: Get Telegram Bot Token

1. Open Telegram and search for [@BotFather](https://t.me/botfather)
2. Send `/newbot`
3. Follow prompts to create your bot
4. Copy the bot token (looks like `123456789:ABCdefGHIjklMNOpqrsTUVwxyz`)

## Step 2: Clone and Configure

```bash
# Clone repository
git clone https://github.com/yourusername/ai-assistant-platform.git
cd ai-assistant-platform

# Copy environment template
cp .env.example .env

# Edit configuration
nano .env
```

**Minimum required configuration:**
```bash
BOT_TOKEN=your_telegram_bot_token_here
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/ai_assistant
REDIS_URL=redis://localhost:6379
JWT_SECRET=your_random_32_character_secret_here
ADMIN_USERNAME=admin
ADMIN_PASSWORD=your_secure_password_here
```

**Generate secure JWT secret:**
```bash
openssl rand -base64 32
```

## Step 3: Start Infrastructure

```bash
# Start PostgreSQL and Redis
docker-compose up -d postgres redis

# Wait for services to be ready (about 10 seconds)
sleep 10
```

## Step 4: Install and Build

```bash
# Navigate to backend
cd backend

# Install dependencies
npm install

# Build TypeScript
npm run build

# Run database migrations
npm run migrate
```

## Step 5: Start Application

```bash
# Development mode (with hot reload)
npm run dev

# Or production mode
npm start
```

You should see:
```
[INFO] Starting AI Assistant Platform
[INFO] Running database migrations
[INFO] All migrations completed successfully
[INFO] Initializing LLM provider
[INFO] HTTP server started on port 3000
[INFO] Starting Telegram bot
[INFO] AI Assistant Platform started successfully
```

## Step 6: Test Your Bot

1. **Open Telegram** and find your bot
2. **Send `/start`** to begin
3. **Login as owner:**
   ```
   /login admin your_password
   ```
4. **Test AI chat:**
   ```
   Hello! How are you?
   ```

## Step 7: Create Additional Users

**As owner, promote a user to admin:**
```
/sudo username
```

**Test access control:**
- Login as different user: `/login testuser testpass`
- Try sending a message (should be ignored - user role has no access)
- Promote user: `/sudo testuser`
- Now user can interact with AI

## Quick Commands Reference

| Command | Description | Access |
|---------|-------------|--------|
| `/login <user> <pass>` | Authenticate | Anyone |
| `/sudo <username>` | Promote to admin | Owner only |
| `/auth <chat_id>` | Authorize group | Owner only |
| `/models` | View current model | Admin/Owner |
| `/usage` | View statistics | Admin/Owner |
| `/status` | System status | Admin/Owner |
| `/budget` | View budget limit | Owner only |

## Docker Compose (All-in-One)

**Easiest way to run everything:**

```bash
# Configure environment
cp .env.example .env
nano .env  # Add your BOT_TOKEN and other settings

# Start everything
docker-compose up -d

# View logs
docker-compose logs -f app

# Check health
curl http://localhost:3000/health
```

## Troubleshooting

### Bot not responding

**Check logs:**
```bash
docker-compose logs app
```

**Common issues:**
- Wrong bot token → Check `.env` file
- User not admin/owner → Use `/sudo username`
- Budget exceeded → Check `/status`

### Database connection failed

```bash
# Check PostgreSQL is running
docker-compose ps postgres

# Test connection
docker-compose exec postgres psql -U postgres -d ai_assistant -c "SELECT 1;"

# Restart if needed
docker-compose restart postgres
```

### Redis connection failed

```bash
# Check Redis is running
docker-compose ps redis

# Test connection
docker-compose exec redis redis-cli ping

# Should return: PONG
```

### Port already in use

```bash
# Change port in .env
PORT=3001

# Restart
docker-compose restart app
```

## Development Workflow

### Making Changes

```bash
# Edit code in backend/src/
nano backend/src/bot/handlers.ts

# Rebuild
cd backend
npm run build

# Restart
npm run dev
```

### Adding Dependencies

```bash
cd backend
npm install package-name
npm install -D @types/package-name
```

### Database Changes

```bash
# Add migration to backend/src/database/migrate.ts
# Then run:
npm run migrate
```

## Testing

### Manual Testing

1. **Test authentication:**
   ```
   /login admin password
   ```

2. **Test AI chat:**
   ```
   What is 2+2?
   ```

3. **Test file upload:**
   - Send a `.txt` file
   - Bot should analyze it

4. **Test access control:**
   - Login as user (not admin)
   - Send message
   - Should be ignored

5. **Test promotion:**
   ```
   /sudo username
   ```

### Health Check

```bash
curl http://localhost:3000/health
```

Expected:
```json
{
  "status": "ok",
  "redis": "connected",
  "database": "connected",
  "provider": "ready"
}
```

## Production Deployment

### Railway (Recommended)

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Initialize
railway init

# Add PostgreSQL and Redis in dashboard

# Configure environment variables in dashboard

# Deploy
railway up
```

See [DEPLOYMENT.md](DEPLOYMENT.md) for detailed instructions.

### VPS

```bash
# On your VPS
git clone https://github.com/yourusername/ai-assistant-platform.git
cd ai-assistant-platform
cp .env.example .env
nano .env  # Configure

# Start with Docker Compose
docker-compose up -d

# Setup auto-restart
sudo systemctl enable docker
```

## Next Steps

1. **Read [README.md](README.md)** - Full documentation
2. **Read [SECURITY.md](SECURITY.md)** - Security best practices
3. **Read [ARCHITECTURE.md](ARCHITECTURE.md)** - System design
4. **Configure LLM provider** - Add your API key
5. **Setup monitoring** - Health checks and logs
6. **Backup database** - Regular backups

## Common Use Cases

### Use Case 1: Personal AI Assistant

```bash
# Setup
1. Deploy to Railway
2. Login as owner
3. Start chatting

# No additional users needed
```

### Use Case 2: Team AI Assistant

```bash
# Setup
1. Deploy to VPS
2. Owner logs in
3. Create admin users:
   /sudo alice
   /sudo bob
4. Team members login and chat
```

### Use Case 3: Group Chat Bot

```bash
# Setup
1. Add bot to group
2. Get group chat_id (check logs)
3. Authorize group:
   /auth -1001234567890
4. Only admin/owner can trigger AI in group
```

## Environment Variables Explained

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `BOT_TOKEN` | ✅ | - | Telegram bot token |
| `DATABASE_URL` | ✅ | - | PostgreSQL connection |
| `REDIS_URL` | ✅ | - | Redis connection |
| `JWT_SECRET` | ✅ | - | Secret for JWT signing |
| `ADMIN_USERNAME` | ✅ | - | Initial owner username |
| `ADMIN_PASSWORD` | ✅ | - | Initial owner password |
| `MONTHLY_BUDGET_LIMIT` | ❌ | 100000 | Character limit per month |
| `PORT` | ❌ | 3000 | HTTP server port |
| `NODE_ENV` | ❌ | production | Environment mode |
| `LLM_API_KEY` | ❌ | - | LLM provider API key |
| `LLM_BASE_URL` | ❌ | OpenAI | LLM API endpoint |
| `LLM_DEFAULT_MODEL` | ❌ | gpt-3.5-turbo | Default model |

## Tips

### Tip 1: Use Mock Provider for Testing

Don't have an LLM API key? The system uses a mock provider automatically:

```bash
# Don't set LLM_API_KEY
# Bot will use mock responses for testing
```

### Tip 2: Monitor Usage

```bash
# Check usage as admin/owner
/usage

# View system status
/status
```

### Tip 3: Secure Your Deployment

```bash
# Generate strong secrets
openssl rand -base64 32  # JWT_SECRET
openssl rand -base64 24  # ADMIN_PASSWORD

# Never commit .env to git
echo ".env" >> .gitignore
```

### Tip 4: Backup Regularly

```bash
# Backup database
docker-compose exec postgres pg_dump -U postgres ai_assistant > backup.sql

# Restore
docker-compose exec -T postgres psql -U postgres ai_assistant < backup.sql
```

## Getting Help

1. **Check logs first:**
   ```bash
   docker-compose logs -f app
   ```

2. **Review documentation:**
   - [README.md](README.md) - Overview
   - [DEPLOYMENT.md](DEPLOYMENT.md) - Deployment
   - [SECURITY.md](SECURITY.md) - Security
   - [ARCHITECTURE.md](ARCHITECTURE.md) - Design

3. **Common issues:**
   - Bot not responding → Check role with `/sudo`
   - Database error → Run migrations
   - Redis error → Check connection
   - LLM error → Check API key

4. **Open an issue:**
   - Include error logs
   - Describe steps to reproduce
   - Mention deployment platform

## Success Checklist

- [ ] Bot token obtained
- [ ] Environment configured
- [ ] Infrastructure running (PostgreSQL + Redis)
- [ ] Migrations completed
- [ ] Application started
- [ ] Health check passes
- [ ] Owner login successful
- [ ] AI chat working
- [ ] Access control tested
- [ ] Production deployed (optional)

## What's Next?

You now have a fully functional AI assistant platform! Here are some ideas:

1. **Customize AI behavior** - Edit system prompts in handlers
2. **Add more commands** - Extend bot handlers
3. **Integrate other LLM providers** - Implement LLMProvider interface
4. **Add analytics** - Track usage patterns
5. **Setup monitoring** - Add Prometheus metrics
6. **Scale horizontally** - Deploy multiple instances
7. **Add rate limiting** - Prevent abuse
8. **Implement caching** - Cache common responses

Happy building! 🚀
