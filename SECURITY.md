# Security & Access Control

## Strict Access Control System

This platform implements a **LOCKED MODE** security model where AI access is restricted by default.

### Role Hierarchy

```
owner > admin > user
```

### Role Permissions

| Feature | Owner | Admin | User |
|---------|-------|-------|------|
| Login | ✅ | ✅ | ✅ |
| AI Chat | ✅ | ✅ | ❌ |
| File Upload | ✅ | ✅ | ❌ |
| Voice Messages | ✅ | ✅ | ❌ |
| View Usage | ✅ | ✅ | ❌ |
| View Models | ✅ | ✅ | ❌ |
| View Status | ✅ | ✅ | ❌ |
| Promote Users (`/sudo`) | ✅ | ❌ | ❌ |
| Authorize Groups (`/auth`) | ✅ | ❌ | ❌ |
| View Budget | ✅ | ❌ | ❌ |

### Access Control Flow

```
┌─────────────────┐
│ User sends msg  │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Auth Middleware │ ◄── Check session in Redis
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Role Check      │ ◄── Query user role from DB
└────────┬────────┘
         │
         ▼
    ┌────┴────┐
    │ Role?   │
    └────┬────┘
         │
    ┌────┼────┐
    │    │    │
    ▼    ▼    ▼
  owner admin user
    │    │    │
    ▼    ▼    ▼
   ✅   ✅   ❌ SILENT IGNORE
    │    │
    ▼    ▼
┌─────────────────┐
│ Budget Check    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ AI Processing   │
└─────────────────┘
```

## Initial Setup

### 1. First Owner Creation

The first user to login becomes the owner:

```
User: /login admin your_password
Bot: Owner account created successfully
```

**Requirements:**
- Username must match `ADMIN_USERNAME` env var
- Password must match `ADMIN_PASSWORD` env var
- No other users exist in database

### 2. Subsequent Users

After owner exists, new users get `role=user` by default:

```
User: /login alice alicepass
Bot: Login successful
```

Alice can login but **CANNOT** interact with AI.

### 3. Promoting Users

Only owner can promote users to admin:

```
Owner: /sudo alice
Bot: User alice promoted to admin
```

Now Alice can interact with AI.

## Authentication System

### Password Security

- **Hashing**: bcrypt with 12 rounds
- **Storage**: Only hashed passwords stored in database
- **Validation**: Constant-time comparison

### Session Management

- **Token**: JWT with 30-day expiry
- **Storage**: Redis cache + PostgreSQL
- **Validation**: Every request validates token and role

### Session Flow

```
Login
  ↓
Generate JWT (userId, chatId, role)
  ↓
Store in PostgreSQL sessions table
  ↓
Cache in Redis (30 days TTL)
  ↓
Return token to user
```

### Session Validation

```
Request
  ↓
Check Redis cache
  ↓
If not found → Check PostgreSQL
  ↓
Verify JWT signature
  ↓
Check expiry
  ↓
Load user from database
  ↓
Verify role
  ↓
Allow/Deny
```

## Group Chat Authorization

### Private Chats

- Automatically allowed if user is authenticated
- Role check still applies

### Group Chats

- Must be explicitly authorized by owner
- Authorization command: `/auth <chat_id>`
- Even in authorized groups, only admin/owner can trigger AI

### Group Authorization Flow

```
Message in group
  ↓
Check if group authorized
  ↓
If not → IGNORE
  ↓
Check sender role
  ↓
If not admin/owner → IGNORE
  ↓
Process message
```

## Budget Enforcement

### Character-Based Tracking

- Tracks input + output character count
- Provider-agnostic (no token assumptions)
- Monthly limit enforced globally

### Budget Check Flow

```
AI Request
  ↓
Check current month usage
  ↓
If usage >= limit
  ↓
Block request
  ↓
Return budget exceeded message
```

### Budget Override

Only owner can view budget:
```
/budget
```

To change limit, update environment variable:
```
MONTHLY_BUDGET_LIMIT=200000
```

## Security Best Practices

### Environment Variables

**Never commit `.env` to git**

```bash
# Generate secure JWT secret
openssl rand -base64 32

# Generate secure password
openssl rand -base64 24
```

### Database Security

- Use strong PostgreSQL password
- Restrict network access
- Enable SSL for production
- Regular backups

### Redis Security

- Use password authentication
- Restrict network access
- Enable SSL for production
- Set maxmemory policy

### Bot Token Security

- Never share bot token
- Regenerate if compromised
- Use environment variables only
- Never log token

## Attack Prevention

### Brute Force Protection

- Bcrypt slows down password attempts
- Consider adding rate limiting
- Monitor failed login attempts

### SQL Injection

- All queries use parameterized statements
- No string concatenation in queries
- Input validation on all user data

### XSS/Injection

- No HTML rendering in bot
- File type validation
- MIME type checking
- File size limits

### Session Hijacking

- JWT signed with secret
- Short expiry (30 days)
- Stored in secure Redis
- No token in logs

## Monitoring & Auditing

### Log Security Events

```typescript
// Login attempts
logger.info({ userId, username }, 'User logged in');

// Role changes
logger.info({ userId, username, newRole }, 'User role updated');

// Failed auth
logger.warn({ username }, 'Failed login attempt');
```

### Audit Trail

All usage logged in `usage_logs` table:
- User ID
- Timestamp
- Model used
- Input/output size
- Duration

### Security Alerts

Monitor for:
- Multiple failed logins
- Budget exceeded
- Unusual usage patterns
- Database connection failures

## Compliance

### Data Protection

- Passwords hashed (never stored plain)
- Secrets redacted from logs
- Session data encrypted in transit
- Database backups encrypted

### User Privacy

- Minimal data collection
- No tracking beyond usage stats
- User can request data deletion
- Clear data retention policy

## Incident Response

### Compromised Bot Token

1. Revoke token via @BotFather
2. Generate new token
3. Update `BOT_TOKEN` env var
4. Restart application
5. Notify users

### Compromised Database

1. Disconnect database
2. Analyze breach
3. Reset all passwords
4. Invalidate all sessions
5. Restore from backup
6. Notify users

### Compromised User Account

1. Owner can reset user password
2. Delete user sessions
3. Force re-login
4. Review audit logs

## Security Checklist

### Deployment

- [ ] Strong JWT secret (min 32 chars)
- [ ] Strong admin password
- [ ] Database password set
- [ ] Redis password set (if applicable)
- [ ] SSL/TLS enabled
- [ ] Firewall configured
- [ ] Regular backups enabled
- [ ] Monitoring configured
- [ ] Logs reviewed regularly

### Application

- [ ] No secrets in code
- [ ] No secrets in logs
- [ ] All inputs validated
- [ ] All queries parameterized
- [ ] Error messages sanitized
- [ ] File uploads restricted
- [ ] Rate limiting considered
- [ ] RBAC enforced everywhere

### Operations

- [ ] Regular security updates
- [ ] Dependency updates
- [ ] Backup testing
- [ ] Incident response plan
- [ ] Access control review
- [ ] Log retention policy
- [ ] Data deletion policy

## Reporting Security Issues

If you discover a security vulnerability:

1. **DO NOT** open a public issue
2. Email security contact (set this up)
3. Include:
   - Description of vulnerability
   - Steps to reproduce
   - Potential impact
   - Suggested fix (if any)

We will respond within 48 hours.

## Security Updates

Subscribe to security advisories:
- Node.js security releases
- npm security advisories
- PostgreSQL security announcements
- Redis security announcements
- Telegram Bot API changes

## Additional Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Node.js Security Best Practices](https://nodejs.org/en/docs/guides/security/)
- [PostgreSQL Security](https://www.postgresql.org/docs/current/security.html)
- [Redis Security](https://redis.io/docs/management/security/)
