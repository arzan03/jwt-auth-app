# Production Authentication Service

A streamlined JWT-based authentication service using Google OAuth for secure user authentication and redirection.

## Overview

This application provides a clean authentication portal that:
- Authenticates users via Google OAuth 2.0
- Issues JWT tokens stored in HTTP-only cookies
- Redirects users back to their original destination
- Provides JWT verification for nginx auth_request module

## Key Features

### 🔐 **Secure Authentication**
- Google OAuth 2.0 integration
- JWT tokens with configurable expiration
- HTTP-only cookies for XSS protection
- CSRF protection via SameSite cookies

### 🎨 **Modern UI**
- Clean, responsive design
- Mobile-friendly interface
- Loading states and smooth animations
- Professional authentication portal

### 🛡️ **Production Security**
- Helmet.js for security headers
- Rate limiting to prevent abuse
- Environment-based configuration
- Input validation and sanitization

### 🔄 **Smart Redirection**
- Preserves return URLs through OAuth flow
- Automatic redirection after authentication
- Fallback mechanisms for state preservation

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Authentication portal |
| GET | `/auth/google` | Start OAuth flow |
| GET | `/auth/google/callback` | OAuth callback |
| GET | `/verify-jwt` | JWT verification (for nginx) |
| GET | `/logout` | Sign out and clear session |

## Environment Configuration

### Required Variables

```bash
# Google OAuth (from Google Cloud Console)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=https://yourdomain.com/auth/google/callback

# Security Secrets (CHANGE IN PRODUCTION!)
JWT_SECRET=your-super-secret-jwt-key-512-bits-minimum
SESSION_SECRET=your-super-secret-session-key-minimum-32-chars

# Application Settings
NODE_ENV=production
APP_BASE_URL=https://yourdomain.com
COOKIE_DOMAIN=.yourdomain.com
```

### Optional Variables

```bash
# Performance & Security
RATE_LIMIT=100              # Requests per minute per IP
LOG_LEVEL=error             # error, warn, info, debug
PORT=3000                   # Server port

# Proxy Settings (REQUIRED when behind nginx/reverse proxy)
TRUST_PROXY=true            # Enable proxy trust for rate limiting
```

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Setup

**Development:**
```bash
# Uses .env file with development settings
npm run dev
```

**Production:**
```bash
# Set NODE_ENV=production and use .env.production
NODE_ENV=production npm start
```

### 3. Security Configuration

⚠️ **IMPORTANT**: Before deploying to production, update these values in `.env.production`:

```bash
# Generate strong secrets (32+ characters)
JWT_SECRET=your-super-secret-jwt-key-change-me-in-production-512-bits-minimum
SESSION_SECRET=your-super-secret-session-key-change-me-in-production-minimum-32-chars

# Update Google OAuth credentials for your domain
GOOGLE_CLIENT_ID=your-production-google-client-id
GOOGLE_CLIENT_SECRET=your-production-google-client-secret
```

## Production Deployment

### 1. **Environment Setup**
```bash
# Copy production environment
cp .env.production .env

# Edit with your production values
nano .env
```

### 2. **Install Dependencies**
```bash
npm ci --production
```

### 3. **Start Service**
```bash
npm start
```

### 4. **Nginx Integration**
```nginx
# Example nginx auth_request configuration
location /auth {
    internal;
    proxy_pass http://auth-service/verify-jwt;
    proxy_pass_request_body off;
    proxy_set_header Content-Length "";
    proxy_set_header X-Original-URI $request_uri;
}

location /protected-app {
    auth_request /auth;
    proxy_pass http://your-protected-application;
}

location /login {
    proxy_pass http://auth-service/;
}
```

## Security Considerations

### 🔒 **JWT Secrets**
- Use cryptographically secure secrets (minimum 512 bits)
- Rotate secrets regularly
- Never commit secrets to version control

### 🍪 **Cookie Security**
- HTTP-only cookies prevent XSS attacks
- Secure flag ensures HTTPS-only transmission
- SameSite=lax provides CSRF protection

### 🚦 **Rate Limiting**
- Default: 100 requests per minute per IP
- Adjust based on your traffic patterns
- Monitor for abuse patterns

### 🌐 **CORS Configuration**
- Production: Restricted to your domain only
- Development: Allows all origins for testing

## UI Features

- **Responsive Design**: Works on all device sizes
- **Modern Styling**: Clean, professional appearance
- **Loading States**: Visual feedback during authentication
- **Error Handling**: User-friendly error messages
- **Animations**: Smooth transitions and hover effects
- **Accessibility**: Proper semantic HTML and ARIA labels

## Monitoring & Logging

### Log Levels
- **Production**: `error` - Only critical issues
- **Development**: `debug` - Detailed information

### Key Metrics to Monitor
- Authentication success/failure rates
- Rate limit violations
- JWT token validation errors
- Response times for OAuth flows

## Troubleshooting

### Common Issues

**Authentication Fails**
- Verify Google OAuth credentials
- Check callback URL matches Google Console
- Ensure domain configuration is correct

**Cookies Not Set**
- Verify COOKIE_DOMAIN setting
- Check HTTPS configuration in production
- Ensure secure flag is properly set

**Redirects Not Working**
- Check returnUrl parameter encoding
- Verify session storage configuration
- Monitor OAuth state parameter handling

**Rate Limiting Errors (X-Forwarded-For)**
If you see `ERR_ERL_UNEXPECTED_X_FORWARDED_FOR` errors:
- Set `TRUST_PROXY=true` in your environment file
- This tells Express to trust the X-Forwarded-For header from nginx
- Essential when running behind a reverse proxy

**Proxy Configuration Issues**
- Ensure `trust proxy` is enabled for production deployments
- Rate limiting needs proper IP detection behind proxies
- Check nginx is sending correct forwarded headers

## Development vs Production

| Feature | Development | Production |
|---------|-------------|------------|
| CORS | Allow all origins | Restricted to APP_BASE_URL |
| Cookies | Secure=false | Secure=true |
| Logging | Debug level | Error level only |
| Rate Limiting | 1000/min | 100/min |
| Security Headers | Minimal | Full helmet.js |

## File Structure

```
/
├── public/
│   ├── css/styles.css      # Modern UI styles
│   └── js/app.js          # Client-side functionality
├── index.js               # Main application server
├── .env                   # Development environment
├── .env.production        # Production environment
├── package.json           # Dependencies and scripts
└── PRODUCTION_README.md   # This documentation
```

---

**Security Note**: This service handles authentication tokens and user data. Ensure proper security practices, regular updates, and security audits in production environments.
