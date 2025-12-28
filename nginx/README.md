# NGINX JWT Configuration Guide

This directory contains NGINX configuration files for JWT-based authentication and role-based access control.

## Prerequisites

You need NGINX with the `ngx_http_auth_jwt_module` compiled in. This is available in:
- [nginx-jwt](https://github.com/TeslaGov/ngx-http-auth-jwt-module)
- NGINX Plus (commercial)

## Files

- **`jwt.conf`** - Main JWT configuration to include in your domain configs
- **`generate-binhex.sh`** - Script to convert JWT_SECRET to binhex format
- **`example-admin-domain.conf`** - Example for admin-only domains (*.w453y.xyz)
- **`example-pve-domain.conf`** - Example for PVE domain (admin + user access)
- **`complete-example.conf`** - Complete working example with all domains

## Setup Instructions

### 1. Generate Binhex Key

Convert your JWT_SECRET to binhex format for NGINX:

```bash
./nginx/generate-binhex.sh "your-jwt-secret"
```

For the current .env file:
```bash
./nginx/generate-binhex.sh "dev-secret-key-for-local-testing-only"
```

This will output:
```
Binhex Key: 6465762d7365637265742d6b65792d666f722d6c6f63616c2d74657374696e672d6f6e6c79
```

### 2. Update jwt.conf

Update the `auth_jwt_key` in `jwt.conf` with your binhex key:

```nginx
auth_jwt_key "6465762d7365637265742d6b65792d666f722d6c6f63616c2d74657374696e672d6f6e6c79";
```

Also update the `auth_jwt_loginurl` to match your auth service URL:

```nginx
# For local testing
auth_jwt_loginurl "http://localhost:3000/?returnUrl=$scheme://$http_host$request_uri";

# For production
auth_jwt_loginurl "https://auth.w453y.xyz/?returnUrl=$scheme://$http_host$request_uri";
```

### 3. Include jwt.conf in Your Domain Configs

#### Option A: Include in each server block

```nginx
server {
    listen 80;
    server_name dashboard.w453y.xyz;
    
    # Include JWT configuration
    include /path/to/nginx/jwt.conf;
    
    location / {
        # Your config here
    }
}
```

#### Option B: Use complete-example.conf as a template

Copy `complete-example.conf` to your NGINX sites-enabled directory and modify as needed.

## Role-Based Access Control

### Admin-Only Access (Global Scope)

For domains that should only be accessible to admin users:

```nginx
location / {
    # Check if user has admin role
    if ($jwt_claim_role != "admin") {
        return 403 '{"error": "Admin access required"}';
    }
    
    # Proxy to backend with user info
    proxy_set_header X-User-Email $jwt_claim_email;
    proxy_set_header X-User-Role $jwt_claim_role;
    proxy_set_header X-User-Scope $jwt_claim_scope;
    proxy_pass http://backend;
}
```

### Admin + User Access (PVE Scope)

For domains accessible to both roles:

```nginx
location / {
    set $authorized 0;
    
    # Allow admin role
    if ($jwt_claim_role = "admin") {
        set $authorized 1;
    }
    
    # Allow user role
    if ($jwt_claim_role = "user") {
        set $authorized 1;
    }
    
    # Deny if not authorized
    if ($authorized = 0) {
        return 403 '{"error": "Access denied"}';
    }
    
    proxy_pass http://backend;
}
```

### Mixed Access (Different Sections)

```nginx
# Public or authenticated area
location / {
    # Both roles allowed
    set $authorized 0;
    if ($jwt_claim_role = "admin") {
        set $authorized 1;
    }
    if ($jwt_claim_role = "user") {
        set $authorized 1;
    }
    if ($authorized = 0) {
        return 403;
    }
    
    proxy_pass http://backend;
}

# Admin-only section
location /admin/ {
    if ($jwt_claim_role != "admin") {
        return 403;
    }
    proxy_pass http://backend;
}
```

## Available JWT Claims as NGINX Variables

The following JWT claims are extracted and available as NGINX variables:

- `$jwt_claim_email` - User's email address
- `$jwt_claim_role` - User's role ("admin" or "user")
- `$jwt_claim_scope` - User's scope (["global"] or ["pve"])
- `$jwt_claim_iss` - JWT issuer
- `$jwt_claim_exp` - JWT expiry timestamp

## JWT Directives Reference

| Directive | Value | Description |
|-----------|-------|-------------|
| `auth_jwt_enabled` | `on` | Enable JWT authentication |
| `auth_jwt_algorithm` | `HS256` | JWT signing algorithm (HS256, HS384, HS512, RS256, etc.) |
| `auth_jwt_location` | `COOKIE=jwt_token` | Where to find JWT (cookie name) |
| `auth_jwt_key` | `<binhex>` | JWT secret key in binhex format |
| `auth_jwt_redirect` | `on` | Redirect to login URL if auth fails |
| `auth_jwt_loginurl` | `<url>` | URL to redirect for authentication |
| `auth_jwt_extract_var_claims` | `email role scope` | Claims to extract as NGINX variables |
| `auth_jwt_extract_request_claims` | `email role scope` | Claims to forward as request headers |

## Testing

### 1. Start the auth service

```bash
npm start
```

### 2. Start NGINX with your config

```bash
sudo nginx -c /path/to/complete-example.conf -t  # Test config
sudo nginx -c /path/to/complete-example.conf      # Start
```

### 3. Test authentication flow

1. Visit protected domain: `http://dashboard.w453y.xyz/`
2. Should redirect to: `http://localhost:3000/?returnUrl=http://dashboard.w453y.xyz/`
3. Login with Google OAuth
4. Should redirect back to `http://dashboard.w453y.xyz/` with JWT cookie

### 4. Verify JWT claims

Check NGINX access logs to see the JWT claims being passed:

```bash
tail -f /var/log/nginx/access.log
```

Or add debug logging in your backend to see the headers:
- `X-User-Email`
- `X-User-Role`
- `X-User-Scope`

## Production Deployment

### 1. Use HTTPS

Update all URLs to use HTTPS:

```nginx
auth_jwt_loginurl "https://auth.w453y.xyz/?returnUrl=$scheme://$http_host$request_uri";
```

### 2. Update JWT Secret

Generate a strong JWT secret for production:

```bash
openssl rand -base64 32
```

Update `.env`:
```bash
JWT_SECRET=<your-strong-secret>
```

Regenerate binhex:
```bash
./nginx/generate-binhex.sh "<your-strong-secret>"
```

Update `jwt.conf` with the new binhex key.

### 3. Set secure cookie domain

Update `.env`:
```bash
COOKIE_DOMAIN=.w453y.xyz
NODE_ENV=production
```

### 4. Configure SSL/TLS

Add SSL configuration to your server blocks:

```nginx
server {
    listen 443 ssl http2;
    ssl_certificate /path/to/cert.pem;
    ssl_certificate_key /path/to/key.pem;
    
    # Include jwt.conf
    # ... rest of config
}
```

## Troubleshooting

### JWT not being recognized

1. Check cookie name matches: `COOKIE=jwt_token`
2. Verify binhex key is correct
3. Check JWT expiry (4 hours)
4. Ensure `COOKIE_DOMAIN` matches your domain structure

### 403 Forbidden errors

1. Check user role in JWT: `$jwt_claim_role`
2. Verify email is in `ADMIN_EMAILS` or `USER_EMAILS`
3. Check NGINX error logs: `tail -f /var/log/nginx/error.log`

### Redirect loop

1. Ensure auth service (`localhost:3000`) is excluded from JWT checks
2. Verify `auth_jwt_loginurl` is correct
3. Check that cookies are being set properly

## Security Notes

1. **Always use HTTPS in production** - JWT in cookies over HTTP is insecure
2. **Keep JWT_SECRET secure** - Never commit to git, use environment variables
3. **Short token expiry** - Current: 4 hours, adjust as needed
4. **HttpOnly cookies** - Prevents XSS attacks (already configured in auth service)
5. **SameSite cookies** - Prevents CSRF (already configured in auth service)
6. **Rate limiting** - Consider adding rate limits to auth endpoints

## Advanced Configuration

### Custom scope checking

To check if specific scope is in the scope array:

```nginx
# This requires additional Lua or custom module
# For now, use role-based checks as shown above
```

### Multiple auth services

```nginx
upstream auth_service {
    server auth1.example.com;
    server auth2.example.com backup;
}
```

### Health checks

```nginx
location /health {
    auth_jwt_enabled off;  # Disable JWT for health check
    return 200 "OK\n";
}
```
