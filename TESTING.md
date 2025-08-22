# Testing Guide - Authentication Service

## 🚀 Quick Start

### 1. Configure Google OAuth (Required)

**Step 1**: Go to [Google Cloud Console](https://console.cloud.google.com/)

**Step 2**: Create or select a project

**Step 3**: Enable APIs
- Go to "APIs & Services" > "Library"
- Enable "Google People API"

**Step 4**: Create OAuth 2.0 Credentials
- Go to "APIs & Services" > "Credentials" 
- Click "Create Credentials" > "OAuth 2.0 Client IDs"
- Application type: "Web application"
- Name: "Auth Service"
- Authorized JavaScript origins: `https://yourdomain.com`
- Authorized redirect URIs: `https://yourdomain.com/auth/google/callback`

### 2. Environment Setup

Copy your Google OAuth credentials to `.env`:

```bash
# Copy from Google Cloud Console
GOOGLE_CLIENT_ID=your-google-client-id-here
GOOGLE_CLIENT_SECRET=your-google-client-secret-here
GOOGLE_CALLBACK_URL=https://yourdomain.com/auth/google/callback

# Update these with secure values
JWT_SECRET=your-super-secret-jwt-key-change-me-in-production
SESSION_SECRET=your-super-secret-session-key-change-me-in-production
```

### 3. Install & Run

```bash
npm install
npm start
```

## 🧪 Testing Authentication Flow

### Local Testing
1. Start the service: `npm start`
2. Visit: `http://localhost:3000`
3. Click "Login with Google"
4. Complete Google OAuth
5. Verify JWT token is set in cookies

### Return URL Testing
Test redirection functionality:
```bash
# Test with return URL
curl "http://localhost:3000/?returnUrl=https://example.com/dashboard"

# Should redirect back to example.com/dashboard after auth
```

### JWT Verification Testing
Test the nginx integration endpoint:
```bash
# Should return 401 without valid cookie
curl -X GET http://localhost:3000/verify-jwt

# Should return 200 with valid JWT cookie
curl -X GET http://localhost:3000/verify-jwt --cookie "jwt_token=your_jwt_here"
```

## 🔧 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Authentication portal |
| `/auth/google` | GET | Start OAuth flow |
| `/auth/google/callback` | GET | OAuth callback |
| `/verify-jwt` | GET | JWT verification (for nginx) |
| `/logout` | GET | Sign out |

## 🛠️ Troubleshooting

### Common Issues

**"Authentication failed"**
- Check Google OAuth credentials in `.env`
- Verify callback URL matches Google Console
- Ensure HTTPS in production

**"Invalid token"**
- Check JWT_SECRET consistency
- Verify cookie domain settings
- Check token expiration

**Redirects not working**
- Verify returnUrl parameter encoding
- Check session configuration
- Monitor browser network requests

### Debug Mode
Run in development for detailed logs:
```bash
NODE_ENV=development npm start
```

**Step 5**: Update `.env` file with your credentials:
```bash
GOOGLE_CLIENT_ID=your_actual_client_id_here
GOOGLE_CLIENT_SECRET=your_actual_client_secret_here
```

### 2. Start the Application

```bash
# Install dependencies (if not done already)
npm install

# Run the test setup script
./test-setup.sh

# Or start directly
npm start
```

### 3. Test the Flow

1. **Visit the app**: http://localhost:3000
2. **Login**: Click "Login with Google"
3. **Authorize**: Allow the app to access your Google account
4. **Success**: You should be redirected back with a JWT cookie set

## 🧪 Testing Endpoints

### Basic Flow Test
```bash
# 1. Check home page (should show login button)
curl http://localhost:3000/

# 2. Check auth status (should return 401)
curl http://localhost:3000/auth/check

# 3. After login via browser, test protected route
curl -b cookies.txt http://localhost:3000/protected

# 4. Test JWT verification endpoint
curl -b cookies.txt http://localhost:3000/verify-jwt
```

### Save cookies for testing:
```bash
# Login via browser, then extract cookies
curl -c cookies.txt -b cookies.txt http://localhost:3000/auth/check
```

## 🔧 Troubleshooting

### Common Issues:

**"Error: Google OAuth not configured"**
- Update `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env`

**"redirect_uri_mismatch"**
- Check your Google OAuth callback URL matches exactly: `http://localhost:3000/auth/google/callback`

**"Invalid JWT token"**
- Clear browser cookies and login again
- Check that `JWT_SECRET=eeee` matches your nginx configuration

**Port already in use**
- Change `PORT=3000` in `.env` to another port (e.g., `PORT=3001`)
- Update Google OAuth redirect URI accordingly

### Debug Mode:
```bash
# Run with detailed logging
NODE_ENV=development npm start
```

## 📋 Test Checklist

- [ ] App starts without errors on http://localhost:3000
- [ ] Home page loads and shows login button
- [ ] Google OAuth flow completes successfully  
- [ ] JWT cookie is set after login
- [ ] Protected routes work with valid JWT
- [ ] Logout clears the JWT cookie
- [ ] `/verify-jwt` endpoint returns user info

## 🔗 Next Steps

Once local testing works:

1. **Production Setup**: Update domains and SSL certificates
2. **Nginx Integration**: Use the nginx configs to proxy requests
3. **Security**: Change JWT secret and session secret for production
4. **Database**: Add user storage (currently in-memory)

## 📝 Current Configuration

- **Auth App**: http://localhost:3000
- **JWT Cookie**: `jwt_token`
- **JWT Secret**: `eeee` (matches nginx config)
- **Session**: In-memory (not persistent)
- **Cookie Domain**: `localhost`

Perfect for local development and testing!
