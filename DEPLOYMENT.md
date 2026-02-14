# Deployment Guide

## Quick Start Checklist

- [ ] Get Telegram Bot Token from [@BotFather](https://t.me/botfather)
- [ ] Generate secure JWT secret (min 32 characters)
- [ ] Choose deployment platform (Railway/VPS/Docker)
- [ ] Configure environment variables
- [ ] Deploy application
- [ ] Test health endpoint
- [ ] Login as owner
- [ ] Verify strict access control

## Railway Deployment (Recommended)

### Step 1: Prepare Railway Project

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login to Railway
railway login

# Create new project
railway init
```

### Step 2: Add Services

In Railway dashboard:
1. Click "New" → "Database" → "PostgreSQL"
2. Click "New" → "Database" → "Redis"
3. Click "New" → "GitHub Repo" → Connect your repository

### Step 3: Configure Environment Variables

In Railway project settings, add these variables:

```
BOT_TOKEN=your_telegram_bot_token_from_botfather
DATABASE_URL=${{Postgres.DATABASE_URL}}
REDIS_URL=${{Redis.REDIS_URL}}
JWT_SECRET=generate_random_32_char_string_here
ADMIN_USERNAME=admin
ADMIN_PASSWORD=create_secure_password_here
MONTHLY_BUDGET_LIMIT=100000
PORT=3000
NODE_ENV=production
LLM_API_KEY=your_openai_or_compatible_api_key
LLM_BASE_URL=https://api.openai.com/v1
LLM_DEFAULT_MODEL=gpt-3.5-turbo
```

### Step 4: Deploy

```bash
# Deploy from CLI
railway up

# Or push to GitHub (auto-deploys)
git push origin main
```

### Step 5: Verify

```bash
# Check logs
railway logs

# Test health endpoint
curl https://your-app.railway.app/health
```

## VPS Deployment

### Prerequisites

- Ubuntu 20.04+ or Debian 11+
- Root or sudo access
- Domain name (optional)

### Step 1: Install Docker

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Install Docker Compose
sudo apt install docker-compose -y

# Add user to docker group
sudo usermod -aG docker $USER
newgrp docker
```

### Step 2: Clone Repository

```bash
# Clone your repository
git clone https://github.com/yourusername/ai-assistant-platform.git
cd ai-assistant-platform
```

### Step 3: Configure Environment

```bash
# Copy example environment file
cp .env.example .env

# Edit with your credentials
nano .env
```

Required values:
```
BOT_TOKEN=your_telegram_bot_token
DATABASE_URL=postgresql://postgres:postgres@postgres:5432/ai_assistant
REDIS_URL=redis://redis:6379
JWT_SECRET=your_secure_random_string_min_32_chars
ADMIN_USERNAME=admin
ADMIN_PASSWORD=your_secure_password
MONTHLY_BUDGET_LIMIT=100000
PORT=3000
LLM_API_KEY=your_llm_api_key
```

### Step 4: Deploy with Docker Compose

```bash
# Start all services
docker-compose up -d

# Check status
docker-compose ps

# View logs
docker-compose logs -f app
```

### Step 5: Setup Auto-Restart

```bash
# Create systemd service
sudo nano /etc/systemd/system/ai-assistant.service
```

Add:
```ini
[Unit]
Description=AI Assistant Platform
Requires=docker.service
After=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/path/to/ai-assistant-platform
ExecStart=/usr/bin/docker-compose up -d
ExecStop=/usr/bin/docker-compose down
TimeoutStartSec=0

[Install]
WantedBy=multi-user.target
```

Enable:
```bash
sudo systemctl enable ai-assistant
sudo systemctl start ai-assistant
```

### Step 6: Setup Nginx (Optional)

```bash
# Install Nginx
sudo apt install nginx -y

# Create config
sudo nano /etc/nginx/sites-available/ai-assistant
```

Add:
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

Enable:
```bash
sudo ln -s /etc/nginx/sites-available/ai-assistant /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### Step 7: Setup SSL (Optional)

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx -y

# Get certificate
sudo certbot --nginx -d your-domain.com

# Auto-renewal is configured automatically
```

## GitHub Actions Deployment

### Railway Auto-Deploy

Create `.github/workflows/railway.yml`:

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
      
      - name: Install Railway CLI
        run: npm install -g @railway/cli
      
      - name: Deploy to Railway
        run: railway up
        env:
          RAILWAY_TOKEN: ${{ secrets.RAILWAY_TOKEN }}
```

Add `RAILWAY_TOKEN` to GitHub Secrets:
1. Get token: `railway login` then `railway whoami --token`
2. GitHub repo → Settings → Secrets → New repository secret
3. Name: `RAILWAY_TOKEN`, Value: your token

### VPS Auto-Deploy

Create `.github/workflows/vps.yml`:

```yaml
name: Deploy to VPS

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - name: Deploy via SSH
        uses: appleboy/ssh-action@master
        with:
          host: ${{ secrets.VPS_HOST }}
          username: ${{ secrets.VPS_USERNAME }}
          key: ${{ secrets.VPS_SSH_KEY }}
          script: |
            cd /path/to/ai-assistant-platform
            git pull origin main
            docker-compose down
            docker-compose up -d --build
```

Add to GitHub Secrets:
- `VPS_HOST`: Your VPS IP or domain
- `VPS_USERNAME`: SSH username
- `VPS_SSH_KEY`: Private SSH key

## Post-Deployment

### 1. Test Health Endpoint

```bash
curl https://your-domain.com/health
```

Expected response:
```json
{
  "status": "ok",
  "redis": "connected",
  "database": "connected",
  "provider": "ready"
}
```

### 2. Initial Owner Login

Open Telegram and message your bot:

```
/login admin your_admin_password
```

Expected response:
```
Owner account created successfully
```

### 3. Test Natural Conversation

As owner/admin, send any message:

```
Hello, how are you?
```

Bot should respond with AI-generated text.

### 4. Test Access Control

Create a test user:
1. Login with different credentials: `/login testuser testpass`
2. Send a message
3. Bot should NOT respond (user role has no AI access)

Promote user:
```
/sudo testuser
```

Now testuser can interact with AI.

### 5. Test File Upload

Send a `.txt`, `.pdf`, or `.docx` file to the bot.
Bot should process and respond with analysis.

### 6. Monitor Logs

```bash
# Railway
railway logs

# Docker Compose
docker-compose logs -f app

# Systemd
sudo journalctl -u ai-assistant -f
```

## Troubleshooting

### Bot Not Responding

**Check 1: Bot Token**
```bash
# Test token
curl https://api.telegram.org/bot<YOUR_TOKEN>/getMe
```

**Check 2: User Role**
```bash
# Check database
docker-compose exec postgres psql -U postgres -d ai_assistant -c "SELECT username, role FROM users;"
```

**Check 3: Logs**
```bash
docker-compose logs app | grep ERROR
```

### Database Connection Failed

**Check 1: PostgreSQL Running**
```bash
docker-compose ps postgres
```

**Check 2: Connection String**
```bash
# Test connection
docker-compose exec postgres psql -U postgres -d ai_assistant -c "SELECT 1;"
```

**Check 3: Migrations**
```bash
# Run migrations manually
docker-compose exec app npm run migrate
```

### Redis Connection Failed

**Check 1: Redis Running**
```bash
docker-compose ps redis
```

**Check 2: Test Connection**
```bash
docker-compose exec redis redis-cli ping
```

### Budget Exceeded

**Check Current Usage**
```bash
# Query database
docker-compose exec postgres psql -U postgres -d ai_assistant -c "
SELECT SUM(input_size + output_size) as total_chars
FROM usage_logs
WHERE timestamp >= DATE_TRUNC('month', NOW());
"
```

**Increase Limit**
```bash
# Edit .env
nano .env
# Change MONTHLY_BUDGET_LIMIT=200000

# Restart
docker-compose restart app
```

### LLM Provider Errors

**Check 1: API Key**
```bash
# Test OpenAI API
curl https://api.openai.com/v1/models \
  -H "Authorization: Bearer $LLM_API_KEY"
```

**Check 2: Base URL**
```bash
# Verify endpoint
curl $LLM_BASE_URL/models \
  -H "Authorization: Bearer $LLM_API_KEY"
```

**Check 3: Model Availability**
```bash
# List available models
curl $LLM_BASE_URL/models \
  -H "Authorization: Bearer $LLM_API_KEY" | jq '.data[].id'
```

## Monitoring

### Health Checks

Setup monitoring service (UptimeRobot, Pingdom, etc.):
- URL: `https://your-domain.com/health`
- Interval: 5 minutes
- Expected: HTTP 200, `"status":"ok"`

### Log Aggregation

**Railway**: Built-in log viewer

**VPS with Loki**:
```bash
# Install Loki
docker run -d --name=loki -p 3100:3100 grafana/loki

# Configure Promtail
# See: https://grafana.com/docs/loki/latest/clients/promtail/
```

### Metrics

Add Prometheus metrics (optional):
```bash
# Install prom-client
cd backend
npm install prom-client
```

## Backup

### Database Backup

```bash
# Manual backup
docker-compose exec postgres pg_dump -U postgres ai_assistant > backup.sql

# Automated daily backup
crontab -e
# Add: 0 2 * * * cd /path/to/project && docker-compose exec -T postgres pg_dump -U postgres ai_assistant > backups/backup-$(date +\%Y\%m\%d).sql
```

### Restore

```bash
# Restore from backup
docker-compose exec -T postgres psql -U postgres ai_assistant < backup.sql
```

## Scaling

### Horizontal Scaling

The application is stateless and can be scaled horizontally:

**Railway**: Adjust replicas in dashboard

**Docker Swarm**:
```bash
docker swarm init
docker stack deploy -c docker-compose.yml ai-assistant
docker service scale ai-assistant_app=3
```

**Kubernetes**: Create deployment with multiple replicas

### Database Scaling

**Read Replicas**: Configure PostgreSQL replication

**Connection Pooling**: Already configured in application (max 20 connections)

### Redis Scaling

**Redis Cluster**: For high availability

**Redis Sentinel**: For automatic failover

## Security Hardening

### 1. Firewall

```bash
# Allow only necessary ports
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

### 2. Fail2Ban

```bash
# Install
sudo apt install fail2ban -y

# Configure
sudo cp /etc/fail2ban/jail.conf /etc/fail2ban/jail.local
sudo systemctl enable fail2ban
sudo systemctl start fail2ban
```

### 3. Regular Updates

```bash
# Auto-updates
sudo apt install unattended-upgrades -y
sudo dpkg-reconfigure -plow unattended-upgrades
```

### 4. Secrets Management

Use environment-specific secrets:
- Railway: Built-in secrets
- VPS: Use `.env` with restricted permissions (`chmod 600 .env`)
- Production: Consider HashiCorp Vault or AWS Secrets Manager

## Support

For issues:
1. Check logs first
2. Review troubleshooting section
3. Open GitHub issue with:
   - Deployment platform
   - Error logs
   - Steps to reproduce
