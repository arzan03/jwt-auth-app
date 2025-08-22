# 🔐 JWT Authentication Service

A production-ready Google OAuth authentication service with JWT tokens and Proxmox-style UI.

## Features

- Google OAuth 2.0 authentication
- JWT tokens with HTTP-only cookies
- User access control (email/domain based)
- nginx integration ready
- Proxmox-inspired dark UI
- Docker support

## Quick Start

1. **Clone and install**
   ```bash
   git clone <repository-url>
   cd auth_app
   npm install
   ```

2. **Configure environment**
   ```bash
   cp .env.example .env
   # Edit .env with your Google OAuth credentials
   ```

3. **Start the application**
   ```bash
   npm start
   ```

## Configuration

### Required Environment Variables

```bash
# Google OAuth (from Google Cloud Console)
GOOGLE_CLIENT_ID=your-client-id
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_CALLBACK_URL=https://auth.example.com/auth/google/callback

# JWT & Security
JWT_SECRET=your-super-secret-key
SESSION_SECRET=your-session-secret

# Access Control
ALLOWED_USERS=user@example.com,admin@example.com
ALLOWED_DOMAINS=example.com,company.com
```

## Docker

```bash
docker build -t auth-service .
docker run -d -p 3000:3000 --env-file .env.production auth-service
```

## API Endpoints

- `GET /` - Authentication portal
- `GET /auth/google` - Start OAuth flow
- `GET /verify-jwt` - JWT verification (for nginx)
- `GET /logout` - Logout

## License

MIT
