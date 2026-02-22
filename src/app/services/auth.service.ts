import { Injectable } from '@angular/core';
import { Router } from '@angular/router';

export interface OAuthResult {
  provider: string;
  token?: string;
  user?: any;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  // Base backend auth URL - adjust if your API runs elsewhere
  // Use the common Spring Security OAuth2 client initiation path by default.
  private backendBase = 'http://localhost:8083';

  constructor(private router: Router) {}

  /**
   * Open a popup to start OAuth flow for a provider and resolve when result appears in localStorage.
   * NOTE: This relies on the backend redirect page writing JSON to localStorage key `oauth_user`.
   */
  signInWithProvider(provider: 'google' | 'github', popupWidth = 600, popupHeight = 700): Promise<OAuthResult> {
    return new Promise((resolve, reject) => {
      const left = window.screenX + (window.outerWidth - popupWidth) / 2;
      const top = window.screenY + (window.outerHeight - popupHeight) / 2;
      // Common Spring Boot/Spring Security initiation endpoint is `/oauth2/authorization/{provider}`.
      // If your backend exposes a different path (for example under `/api/auth/...`), update `backendBase`.
      const url = `${this.backendBase}/oauth2/authorization/${provider}`;

      const popup = window.open(url, `${provider}-auth`, `width=${popupWidth},height=${popupHeight},left=${left},top=${top}`);
      if (!popup) {
        reject(new Error('Popup blocked'));
        return;
      }

      const storageKey = 'oauth_user';
      const pollInterval = 500;
      let checks = 0;
      const maxChecks = (2 * 60 * 1000) / pollInterval; // 2 minutes

      const timer = setInterval(() => {
        checks += 1;
        try {
          const raw = localStorage.getItem(storageKey);
          if (raw) {
            const parsed = JSON.parse(raw) as OAuthResult;
            if (parsed && parsed.provider === provider) {
              localStorage.removeItem(storageKey);
              clearInterval(timer);
              try { popup.close(); } catch (e) {}
              // persist user minimally
              if (parsed.user) {
                try { localStorage.setItem('user', JSON.stringify(parsed.user)); } catch(e){}
              }
              resolve(parsed);
            }
          }
        } catch (e) {
          // ignore JSON errors
        }

        if (popup.closed) {
          clearInterval(timer);
          reject(new Error('Popup closed by user'));
        }

        if (checks > maxChecks) {
          clearInterval(timer);
          try { popup.close(); } catch (e) {}
          reject(new Error('Timeout waiting for OAuth'));
        }
      }, pollInterval);
    });
  }
}
