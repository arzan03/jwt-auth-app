const express = require('express');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const cors = require('cors');
const path = require('path');
const helmet = require('helmet');
const compression = require('compression');
require('dotenv').config();

const app = express();

// Trust proxy settings (required when behind nginx/reverse proxy)
const trustProxy = process.env.TRUST_PROXY || 'false';
if (trustProxy === 'true' || process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1); // Trust first proxy (nginx)
  console.log('🔧 Proxy trust enabled - nginx will handle rate limiting');
} else {
  console.log('🔧 Proxy trust disabled - running without reverse proxy');
}

// Security middleware
if (process.env.NODE_ENV === 'production') {
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'"],
        frameSrc: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false
  }));
}

// Compression middleware
app.use(compression());

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// Middleware
app.use(cors({
  origin: process.env.NODE_ENV === 'production' ? process.env.APP_BASE_URL : true,
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    httpOnly: true,
    sameSite: 'lax'
  }
}));

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

// Passport Google OAuth Strategy
passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: process.env.GOOGLE_CALLBACK_URL
}, async (accessToken, refreshToken, profile, done) => {
  try {
    const email = profile.emails[0].value;
    
    // Check if user is in admin or restricted email lists
    const roleAndScope = getUserRoleAndScope(email);
    
    if (!roleAndScope) {
      // User not in any allow-list
      if (process.env.NODE_ENV === 'development') {
        console.warn(`🚫 Unauthorized access attempt: ${email} - not in ADMIN_EMAILS or USER_EMAILS`);
      }
      return done(new Error(`Access denied: User ${email} is not authorized to access this application`), null);
    }
    
    // User is authorized
    const user = {
      id: profile.id,
      name: profile.displayName,
      email: email,
      photo: profile.photos[0].value,
      role: roleAndScope.role,
      scope: roleAndScope.scope
    };
    
    if (process.env.NODE_ENV === 'development') {
      console.log(`✅ Authorized login: ${email} - role: ${user.role}, scope: ${user.scope.join(', ')}`);
    }
    
    return done(null, user);
    
  } catch (error) {
    return done(error, null);
  }
}));

// Serialize/Deserialize user for session
passport.serializeUser((user, done) => {
  done(null, user);
});

passport.deserializeUser((user, done) => {
  done(null, user);
});

// Utility function to determine user role and scope based on email
const getUserRoleAndScope = (email) => {
  const adminEmails = process.env.ADMIN_EMAILS?.split(',').map(e => e.trim()) || [];
  const userEmails = process.env.USER_EMAILS?.split(',').map(e => e.trim()) || [];
  
  if (adminEmails.includes(email)) {
    return { role: 'admin', scope: ['global'] };
  }
  
  if (userEmails.includes(email)) {
    return { role: 'user', scope: ['pve'] };
  }
  
  return null; // User not authorized
};

// Utility function to generate JWT
const generateJWT = (user, returnUrl = null) => {
  const { role, scope } = getUserRoleAndScope(user.email);
  
  const payload = {
    email: user.email,
    role: role,
    scope: scope,
    iss: process.env.JWT_ISSUER || 'jwt-auth-app',
    name: user.name,
    id: user.id
  };
  
  // Include returnUrl in JWT if provided
  if (returnUrl) {
    payload.returnUrl = returnUrl;
  }
  
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: '4h' // 4 hours as specified
  });
};

// Utility function to render the main page
const renderMainPage = (user = null, returnUrl = null, error = null) => {
  const loginUrl = returnUrl ? `/auth/google?returnUrl=${encodeURIComponent(returnUrl)}` : '/auth/google';
  const returnUrlDisplay = returnUrl && returnUrl !== '/' ? returnUrl : null;
  
  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Authentication Portal</title>
      <link rel="stylesheet" href="/css/styles.css">
    </head>
    <body>
      <div class="container">
        <div class="auth-card">
          <div class="logo">🔐</div>
          
          ${error ? `<div class="error-message"><strong>Error:</strong> ${error}</div>` : ''}
          
          ${returnUrlDisplay ? `<div class="info-banner">After login, you'll be redirected to: <strong>${returnUrlDisplay}</strong></div>` : ''}
          
          ${user ? `
            <h1 class="auth-title">Authentication Successful</h1>
            <p class="auth-subtitle">Session established successfully</p>
            
            ${returnUrlDisplay ? `
              <div class="return-url-info">
                <p>You can now access:</p>
                <a href="${returnUrl}" class="return-url-link">${returnUrlDisplay}</a>
              </div>
            ` : ''}
            
            <img src="${user.photo || ''}" alt="User Avatar" class="user-avatar" onerror="this.style.display='none'" style="${user.photo ? '' : 'display:none'}">
            <div class="user-name">${user.name}</div>
            <div class="user-email">${user.email}</div>
            
            <div class="user-info">
              <div class="info-item">
                <span class="info-label">Role</span>
                <span class="status-badge ${user.role === 'admin' ? 'status-success' : 'status-warning'}">${user.role}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Scope</span>
                <span class="info-value">${user.scope ? user.scope.join(', ') : 'N/A'}</span>
              </div>
              <div class="info-item">
                <span class="info-label">Status</span>
                <span class="status-badge status-success">● Online</span>
              </div>
              <div class="info-item">
                <span class="info-label">Session</span>
                <span class="status-badge status-success">✓ Active</span>
              </div>
            </div>
            
            <div class="btn-group">
              <a href="/logout" class="google-btn btn-danger">
                Logout
              </a>
            </div>
          ` : `
            <h1 class="auth-title">Login</h1>
            <p class="auth-subtitle">Please enter your credentials</p>
            
            <a href="${loginUrl}" class="google-btn">
              <svg viewBox="0 0 24 24">
                <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              Login with Google
            </a>
          `}
        </div>
      </div>
      <script src="/js/app.js"></script>
    </body>
    </html>
  `;
};

// Routes

// Home route - shows login status
app.get('/', (req, res) => {
  const token = req.cookies[process.env.JWT_COOKIE_NAME];
  let returnUrl = req.query.returnUrl || req.query.return_url;
  const error = req.query.error;
  let user = null;
  
  if (token) {
    try {
      user = jwt.verify(token, process.env.JWT_SECRET);
      // Use returnUrl from JWT if not provided in query and user is authenticated
      if (!returnUrl && user && user.returnUrl) {
        returnUrl = user.returnUrl;
      }
    } catch (error) {
      // Clear invalid token
      res.clearCookie(process.env.JWT_COOKIE_NAME, {
        domain: process.env.COOKIE_DOMAIN
      });
    }
  }

  let errorMessage = null;
  if (error === 'auth_failed') {
    errorMessage = 'Authentication failed. Please try again.';
  } else if (error === 'access_denied') {
    errorMessage = 'Access denied. Your account is not authorized to access this application.';
  }

  res.send(renderMainPage(user, returnUrl, errorMessage));
});

// Start Google OAuth flow
app.get('/auth/google', (req, res, next) => {
  // Store return URL in session if provided
  const returnUrl = req.query.returnUrl || req.query.return_url;
  if (returnUrl) {
    req.session.returnUrl = returnUrl;
  }
  
  // Pass return URL as state parameter for backup
  const state = returnUrl ? Buffer.from(returnUrl).toString('base64') : '';
  
  passport.authenticate('google', {
    scope: ['profile', 'email'],
    state: state
  })(req, res, next);
});

// Google OAuth callback
app.get('/auth/google/callback', (req, res, next) => {
  passport.authenticate('google', (err, user, info) => {
    if (err) {
      // Check if it's an authorization error
      if (err.message && err.message.includes('Access denied')) {
        return res.redirect('/?error=access_denied');
      }
      return res.redirect('/?error=auth_failed');
    }
    
    if (!user) {
      return res.redirect('/?error=auth_failed');
    }
    
    // Log the user in
    req.logIn(user, (err) => {
      if (err) {
        return res.redirect('/?error=auth_failed');
      }
      
      try {
        // Get return URL from session or state parameter or default to home
        let returnUrl = req.session.returnUrl;
        
        // If session doesn't have it, try to decode from state parameter
        if (!returnUrl && req.query.state) {
          try {
            returnUrl = Buffer.from(req.query.state, 'base64').toString('utf8');
          } catch (e) {
            // Ignore decode errors
          }
        }
        
        // Generate JWT token with returnUrl embedded
        const token = generateJWT(user, returnUrl);
        
        // Set JWT in HTTP-only cookie
        res.cookie(process.env.JWT_COOKIE_NAME, token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          maxAge: 4 * 60 * 60 * 1000, // 4 hours to match JWT expiry
          domain: process.env.COOKIE_DOMAIN
        });
        
        // Final fallback
        returnUrl = returnUrl || '/';
        delete req.session.returnUrl;
        
        res.redirect(returnUrl);
        
      } catch (error) {
        if (process.env.NODE_ENV === 'development') {
          console.error('Error in OAuth callback:', error);
        }
        res.redirect('/?error=auth_failed');
      }
    });
  })(req, res, next);
});

// Middleware to verify JWT from cookie
const verifyJWT = (req, res, next) => {
  const token = req.cookies[process.env.JWT_COOKIE_NAME];
  
  if (!token) {
    return res.status(401).json({ 
      error: 'Authentication required',
      redirectUrl: `/auth/google?returnUrl=${encodeURIComponent(req.originalUrl)}`
    });
  }
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    // Clear invalid cookie
    res.clearCookie(process.env.JWT_COOKIE_NAME, {
      domain: process.env.COOKIE_DOMAIN
    });
    
    return res.status(401).json({ 
      error: 'Invalid or expired token',
      redirectUrl: `/auth/google?returnUrl=${encodeURIComponent(req.originalUrl)}`
    });
  }
};

// JWT verification endpoint (useful for nginx auth_request)
app.get('/verify-jwt', verifyJWT, (req, res) => {
  res.json({
    valid: true,
    user: req.user
  });
});

// Logout route
app.get('/logout', (req, res) => {
  // Clear JWT cookie
  res.clearCookie(process.env.JWT_COOKIE_NAME, {
    domain: process.env.COOKIE_DOMAIN
  });
  
  // Destroy session
  req.session.destroy((err) => {
    if (err) {
      console.error('Error destroying session:', err);
    }
    res.redirect('/');
  });
});

// Error handling middleware
app.use((error, req, res, next) => {
  if (process.env.NODE_ENV === 'development') {
    console.error('Error:', error);
  }
  
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Route not found',
    path: req.originalUrl
  });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`🚀 Auth server running on port ${PORT}`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV}`);
  console.log(`🔒 Security: ${process.env.NODE_ENV === 'production' ? 'Production' : 'Development'} mode`);
  
  if (process.env.NODE_ENV === 'development') {
    console.log('📝 Available routes:');
    console.log('   GET  / - Authentication portal');
    console.log('   GET  /auth/google - Start OAuth flow');
    console.log('   GET  /auth/google/callback - OAuth callback');
    console.log('   GET  /verify-jwt - JWT verification (for nginx)');
    console.log('   GET  /logout - Sign out');
  }
});
