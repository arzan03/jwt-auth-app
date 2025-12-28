# JWT Structure Documentation

## JWT Payload

The JWT tokens issued by this service contain the following claims:

```json
{
  "email": "user@example.com",
  "role": "admin",
  "scope": ["global"],
  "iss": "jwt-auth-app",
  "name": "User Name",
  "id": "google-user-id",
  "returnUrl": "/protected/page",
  "iat": 1735430400,
  "exp": 1735444800
}
```

## Claims Description

| Claim | Type | Description |
|-------|------|-------------|
| `email` | string | User's email address |
| `role` | string | Either "admin" or "user" |
| `scope` | array | ["global"] for admin, ["pve"] for user role |
| `iss` | string | Issuer identifier (default: "jwt-auth-app") |
| `name` | string | User's display name from Google |
| `id` | string | Google user ID |
| `returnUrl` | string | Optional - URL to redirect after auth |
| `iat` | number | Issued at timestamp |
| `exp` | number | Expiry timestamp (4 hours from issuance) |

## Role Assignment Logic

Users are assigned roles based on email allow-lists in environment variables:

### Admin Users
- **Environment Variable**: `ADMIN_EMAILS=admin1@gmail.com,admin2@nitk.edu.in`
- **Role**: `"admin"`
- **Scope**: `["global"]`
- **Intended Access**: All subdomains `*.w453y.xyz`

### Regular Users
- **Environment Variable**: `USER_EMAILS=user1@gmail.com,user2@gmail.com`
- **Role**: `"user"`
- **Scope**: `["pve"]`
- **Intended Access**: Only `pve.w453y.xyz`

### Unauthorized Users
- Users not in either list are **denied access** during OAuth callback
- No JWT token is issued

## Token Lifetime

- **Duration**: 4 hours
- **Cookie maxAge**: 4 hours (matches JWT expiry)
- **Refresh**: Users must re-authenticate after expiry

## NGINX Integration

The `/verify-jwt` endpoint returns:

```json
{
  "valid": true,
  "user": {
    "email": "user@example.com",
    "role": "admin",
    "scope": ["global"],
    "iss": "jwt-auth-app",
    "name": "User Name",
    "id": "google-user-id"
  }
}
```

NGINX can use this endpoint with `auth_request` directive to verify JWT and make authorization decisions based on:
- `role` field for role-based access
- `scope` array for granular permissions
- `email` for user-specific rules

## Example NGINX Configuration

```nginx
location /verify-jwt {
  internal;
  proxy_pass http://auth-service:3000/verify-jwt;
  proxy_pass_request_body off;
  proxy_set_header Content-Length "";
  proxy_set_header Cookie $http_cookie;
}

# Protected resource - admin only
location /admin/ {
  auth_request /verify-jwt;
  auth_request_set $user_role $upstream_http_x_user_role;
  
  if ($user_role != "admin") {
    return 403;
  }
  
  # ... proxy to backend
}

# Protected resource - restricted access
location /pve/ {
  auth_request /verify-jwt;
  auth_request_set $user_scope $upstream_http_x_user_scope;
  
  # Allow if scope contains "pve" or "global"
  # ... implement scope check logic
}
```

## Security Notes

1. **No hardcoded emails**: All email allow-lists are read from environment variables
2. **HTTP-only cookies**: JWT stored in HTTP-only cookie to prevent XSS
3. **Short-lived tokens**: 4-hour expiry reduces risk of token theft
4. **Secure cookies**: In production, cookies are secure (HTTPS-only)
5. **Domain-scoped**: Cookies can be scoped to specific domains
