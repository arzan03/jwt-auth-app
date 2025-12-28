// Auth App Client-side JavaScript
class AuthApp {
  constructor() {
    this.init();
  }

  init() {
    this.preserveReturnUrl();
    this.setupEventListeners();
    this.addAnimations();
  }

  // Preserve return_url across page refreshes using sessionStorage
  preserveReturnUrl() {
    const urlParams = new URLSearchParams(window.location.search);
    const returnUrl = urlParams.get('returnUrl') || urlParams.get('return_url');
    
    // Store in sessionStorage if present
    if (returnUrl) {
      sessionStorage.setItem('auth_return_url', returnUrl);
    }
    
    // If not in URL but exists in storage, add it to login links
    const storedReturnUrl = sessionStorage.getItem('auth_return_url');
    if (storedReturnUrl && !returnUrl) {
      const loginBtns = document.querySelectorAll('.google-btn[href*="/auth/google"]');
      loginBtns.forEach(btn => {
        const href = btn.getAttribute('href');
        if (!href.includes('returnUrl') && !href.includes('return_url')) {
          const separator = href.includes('?') ? '&' : '?';
          btn.setAttribute('href', `${href}${separator}returnUrl=${encodeURIComponent(storedReturnUrl)}`);
        }
      });
    }
  }

  setupEventListeners() {
    // Add loading state to login button
    const loginBtns = document.querySelectorAll('.google-btn[href*="/auth/google"]');
    loginBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.showLoading(btn);
      });
    });

    // Add smooth transitions
    const cards = document.querySelectorAll('.auth-card');
    cards.forEach(card => {
      card.classList.add('fade-in');
    });
  }

  showLoading(button) {
    const originalText = button.innerHTML;
    button.innerHTML = '<span class="loading"></span>Please wait...';
    button.style.pointerEvents = 'none';
    button.style.opacity = '0.7';
    
    // Restore button after timeout (in case of redirect failure)
    setTimeout(() => {
      button.innerHTML = originalText;
      button.style.pointerEvents = 'auto';
      button.style.opacity = '1';
    }, 12000);
  }

  showError(message) {
    const errorHtml = `
      <div class="error-message fade-in">
        <strong>Authentication failed:</strong> ${message}
      </div>
    `;
    
    const container = document.querySelector('.auth-card');
    const existingError = container.querySelector('.error-message');
    
    if (existingError) {
      existingError.remove();
    }
    
    container.insertAdjacentHTML('afterbegin', errorHtml);
    
    // Auto-remove error after 6 seconds
    setTimeout(() => {
      const errorEl = container.querySelector('.error-message');
      if (errorEl) {
        errorEl.style.opacity = '0';
        setTimeout(() => errorEl.remove(), 300);
      }
    }, 6000);
  }

  addAnimations() {
    // Add hover effects to cards
    const cards = document.querySelectorAll('.auth-card');
    cards.forEach(card => {
      card.addEventListener('mouseenter', () => {
        card.style.transform = 'translateY(-2px)';
      });
      
      card.addEventListener('mouseleave', () => {
        card.style.transform = 'translateY(0)';
      });
    });
  }

  // Utility method to check authentication status
  async checkAuthStatus() {
    try {
      const response = await fetch('/verify-jwt', {
        method: 'GET',
        credentials: 'include'
      });
      
      if (response.ok) {
        return { authenticated: true, user: await response.json() };
      } else {
        return { authenticated: false };
      }
    } catch (error) {
      return { authenticated: false, error: 'Failed to check auth status' };
    }
  }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  window.authApp = new AuthApp();
});
