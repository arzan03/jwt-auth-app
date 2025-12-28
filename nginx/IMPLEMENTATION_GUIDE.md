# NGINX JWT Configuration - Implementation Guide

## Architecture Overview

```
┌─────────────────┐         ┌──────────────────┐         ┌─────────────────┐
│   User Browser  │────────▶│  NGINX (Gateway) │────────▶│  Auth Service   │
│                 │         │  - JWT Check     │         │  (Node.js:3000) │
│                 │◀────────│  - Role Check    │◀────────│  - Google OAuth │
└─────────────────┘         └──────────────────┘         └─────────────────┘
        │                            │
        │                            │ JWT Valid + Authorized
        │                            ▼
        │                    ┌──────────────────┐
        └───────────────────▶│ Backend Services │
                             │ (Proxmox, Apps)  │
                             └──────────────────┘
```

## Flow Diagram

### First Visit (No JWT)
```
1. User → http://dashboard.w453y.xyz/
2. NGINX → No JWT found
3. NGINX → Redirect to auth.w453y.xyz/?returnUrl=http://dashboard.w453y.xyz/
4. Auth → Show Google login
5. User → Click "Login with Google"
6. Google → OAuth flow
7. Auth → Verify email against ADMIN_EMAILS/USER_EMAILS
8. Auth → Generate JWT with role & scope
9. Auth → Set JWT cookie
10. Auth → Redirect to http://dashboard.w453y.xyz/
11. NGINX → JWT found, role="admin" ✓
12. NGINX → Forward to backend with X-User-* headers
13. User → See dashboard
```

### Subsequent Visits (Has JWT)
```
1. User → http://dashboard.w453y.xyz/
2. NGINX → JWT found in cookie
3. NGINX → Verify JWT signature ✓
4. NGINX → Check role="admin" ✓
5. NGINX → Forward to backend
6. User → See dashboard
```

### Unauthorized Access Attempt
```
1. User (role="user") → http://dashboard.w453y.xyz/
2. NGINX → JWT found in cookie
3. NGINX → Verify JWT signature ✓
4. NGINX → Check role="admin" ✗ (user has role="user")
5. NGINX → Return 403 Forbidden
```

## Step-by-Step Implementation

### Step 1: Install NGINX with JWT Module

```bash
# Option A: Use pre-built NGINX with JWT module
# Option B: Compile NGINX with ngx-http-auth-jwt-module
# See: https://github.com/TeslaGov/ngx-http-auth-jwt-module
```

### Step 2: Generate JWT Binhex Key

```bash
cd /Users/arzan03/jwt-auth-app
./nginx/generate-binhex.sh "dev-secret-key-for-local-testing-only"
```

**Output:**
```
Binhex Key: 6465762d7365637265742d6b65792d666f722d6c6f63616c2d74657374696e672d6f6e6c79
```

### Step 3: Configure jwt.conf

Edit `nginx/jwt.conf`:

```nginx
auth_jwt_key "6465762d7365637265742d6b65792d666f722d6c6f63616c2d74657374696e672d6f6e6c79";
auth_jwt_loginurl "http://localhost:3000/?returnUrl=$scheme://$http_host$request_uri";
```

### Step 4: Create Domain Configurations

#### For admin.w453y.xyz (Admin only):

```nginx
server {
    listen 80;
    server_name admin.w453y.xyz;
    
    include /path/to/jwt.conf;
    
    location / {
        if ($jwt_claim_role != "admin") {
            return 403 '{"error": "Admin access required"}';
        }
        
        proxy_set_header X-User-Email $jwt_claim_email;
        proxy_set_header X-User-Role $jwt_claim_role;
        proxy_pass http://admin-backend:8080;
    }
}
```

#### For pve.w453y.xyz (Admin + User):

```nginx
server {
    listen 80;
    server_name pve.w453y.xyz;
    
    include /path/to/jwt.conf;
    
    location / {
        set $authorized 0;
        if ($jwt_claim_role = "admin") { set $authorized 1; }
        if ($jwt_claim_role = "user") { set $authorized 1; }
        if ($authorized = 0) { return 403; }
        
        proxy_set_header X-User-Email $jwt_claim_email;
        proxy_set_header X-User-Role $jwt_claim_role;
        proxy_pass http://proxmox:8006;
    }
}
```

#### For auth service (No JWT required):

```nginx
server {
    listen 80;
    server_name auth.w453y.xyz localhost;
    
    # NO JWT CONFIG - This is the auth service itself
    
    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header Cookie $http_cookie;
    }
}
```

### Step 5: Configure Email Allow-Lists

Edit `.env`:

```bash
# Admin users - full access to *.w453y.xyz
ADMIN_EMAILS=admin@example.com,boss@company.com

# Regular users - access only to pve.w453y.xyz
USER_EMAILS=user1@example.com,user2@example.com
```

### Step 6: Start Services

```bash
# Terminal 1: Start auth service
cd /Users/arzan03/jwt-auth-app
npm start

# Terminal 2: Start NGINX
sudo nginx -c /path/to/your/nginx.conf
```

### Step 7: Test

```bash
# Test 1: Visit auth service directly
curl http://localhost:3000/

# Test 2: Try accessing protected domain (should redirect)
curl -v http://admin.w453y.xyz/

# Test 3: Login and check JWT
# 1. Open browser: http://admin.w453y.xyz/
# 2. Should redirect to auth service
# 3. Login with Google
# 4. Should redirect back with JWT cookie
```

## Role Assignment Matrix

| Email in ADMIN_EMAILS | Email in USER_EMAILS | Role | Scope | Access |
|---|---|---|---|---|
| ✓ | - | admin | ["global"] | *.w453y.xyz |
| - | ✓ | user | ["pve"] | pve.w453y.xyz only |
| - | - | DENIED | - | No access |

## Access Control Matrix

| Domain | Admin Role | User Role | Unauthenticated |
|---|---|---|---|
| auth.w453y.xyz | ✓ | ✓ | ✓ (public) |
| admin.w453y.xyz | ✓ | ✗ (403) | → redirect |
| dashboard.w453y.xyz | ✓ | ✗ (403) | → redirect |
| pve.w453y.xyz | ✓ | ✓ | → redirect |
| *.w453y.xyz | ✓ | ✗ (403) | → redirect |

## JWT Token Structure

```json
{
  "email": "user@example.com",
  "role": "admin",
  "scope": ["global"],
  "iss": "jwt-auth-app",
  "name": "User Name",
  "id": "google-user-id",
  "iat": 1735430400,
  "exp": 1735444800
}
```

## NGINX Variables Available

After JWT verification, these variables are available:

```nginx
$jwt_claim_email    → "user@example.com"
$jwt_claim_role     → "admin" or "user"
$jwt_claim_scope    → "global" or "pve" (as string)
$jwt_claim_iss      → "jwt-auth-app"
$jwt_claim_exp      → 1735444800
```

## Common Use Cases

### Use Case 1: Admin Dashboard
**Requirement:** Only admins can access  
**Domain:** dashboard.w453y.xyz  
**Config:** Check `$jwt_claim_role = "admin"`

### Use Case 2: Proxmox VE
**Requirement:** Both admins and users can access  
**Domain:** pve.w453y.xyz  
**Config:** Check `$jwt_claim_role = "admin" OR "user"`

### Use Case 3: API with Role-Based Endpoints
**Requirement:** Different endpoints for different roles  
**Domain:** api.w453y.xyz  
**Config:**
```nginx
location /api/admin/ {
    if ($jwt_claim_role != "admin") { return 403; }
    proxy_pass http://api;
}

location /api/user/ {
    # Both roles allowed
    set $authorized 0;
    if ($jwt_claim_role = "admin") { set $authorized 1; }
    if ($jwt_claim_role = "user") { set $authorized 1; }
    if ($authorized = 0) { return 403; }
    proxy_pass http://api;
}
```

## Troubleshooting

### Problem: Redirect loop
**Solution:** Ensure auth service (localhost:3000) doesn't have JWT checks

### Problem: 403 even after login
**Solution:** 
1. Check email is in ADMIN_EMAILS or USER_EMAILS
2. Verify JWT contains correct role
3. Check NGINX role validation logic

### Problem: JWT not recognized
**Solution:**
1. Verify binhex key matches JWT_SECRET
2. Check cookie name is "jwt_token"
3. Ensure COOKIE_DOMAIN is correct

### Problem: Can't access from subdomain
**Solution:** Set `COOKIE_DOMAIN=.w453y.xyz` (with leading dot)

## Security Checklist

- [ ] Use HTTPS in production
- [ ] Strong JWT_SECRET (32+ random chars)
- [ ] Binhex key matches JWT_SECRET
- [ ] Cookie domain configured correctly
- [ ] JWT expiry set appropriately (currently 4h)
- [ ] Email allow-lists in environment variables (not hardcoded)
- [ ] NGINX access logs protected
- [ ] Rate limiting on auth endpoints
- [ ] Regular security updates

## Production Considerations

1. **SSL/TLS**: All domains must use HTTPS
2. **Load Balancing**: Consider multiple auth service instances
3. **Session Management**: 4-hour JWT expiry, plan for refresh
4. **Monitoring**: Log auth failures, track JWT expiry
5. **Backup**: Backup .env file securely
6. **Key Rotation**: Plan for JWT_SECRET rotation strategy
