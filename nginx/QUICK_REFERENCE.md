# JWT NGINX Quick Reference

## Generate Binhex Key
```bash
./nginx/generate-binhex.sh "your-jwt-secret"
```

## Basic JWT Config
```nginx
auth_jwt_enabled on;
auth_jwt_algorithm HS256;
auth_jwt_location COOKIE=jwt_token;
auth_jwt_key "YOUR_BINHEX_KEY_HERE";
auth_jwt_redirect on;
auth_jwt_loginurl "http://localhost:3000/?returnUrl=$scheme://$http_host$request_uri";
auth_jwt_extract_var_claims email role scope iss exp;
```

## Role Checks

### Admin Only
```nginx
if ($jwt_claim_role != "admin") {
    return 403;
}
```

### Admin OR User
```nginx
set $authorized 0;
if ($jwt_claim_role = "admin") { set $authorized 1; }
if ($jwt_claim_role = "user") { set $authorized 1; }
if ($authorized = 0) { return 403; }
```

## Forward JWT Claims
```nginx
proxy_set_header X-User-Email $jwt_claim_email;
proxy_set_header X-User-Role $jwt_claim_role;
proxy_set_header X-User-Scope $jwt_claim_scope;
```

## Domain Examples

### Admin-only (*.w453y.xyz except pve)
```nginx
server {
    server_name dashboard.w453y.xyz admin.w453y.xyz;
    include /path/to/jwt.conf;
    
    location / {
        if ($jwt_claim_role != "admin") { return 403; }
        proxy_pass http://backend;
    }
}
```

### PVE (both roles)
```nginx
server {
    server_name pve.w453y.xyz;
    include /path/to/jwt.conf;
    
    location / {
        set $authorized 0;
        if ($jwt_claim_role = "admin") { set $authorized 1; }
        if ($jwt_claim_role = "user") { set $authorized 1; }
        if ($authorized = 0) { return 403; }
        proxy_pass http://proxmox;
    }
}
```

## Available Variables
- `$jwt_claim_email`
- `$jwt_claim_role`
- `$jwt_claim_scope`
- `$jwt_claim_iss`
- `$jwt_claim_exp`
