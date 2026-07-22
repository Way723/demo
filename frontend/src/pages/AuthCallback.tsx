import { useEffect } from 'react';
import { client } from '@/lib/client';

export default function AuthCallback() {
  useEffect(() => {
    const handleCallback = async () => {
      try {
        // client.auth.login() processes the OAuth callback and stores the token internally.
        // It may or may not return a token value — the SDK handles storage regardless.
        await client.auth.login();

        // Verify that authentication actually succeeded by checking user status
        try {
          const meResponse = await client.auth.me();
          const userData = meResponse?.data ?? meResponse;
          if (userData && typeof userData === 'object' && 'id' in userData) {
            // Auth succeeded — redirect to home
            window.location.href = '/';
            return;
          }
        } catch {
          // me() failed — but token might still be valid on next page load
          // (some SDK versions need a page reload for interceptors to pick up the new token)
        }

        // Even if me() didn't confirm, the login() call likely succeeded.
        // Redirect to home and let AuthContext re-check on mount.
        window.location.href = '/';
      } catch (error) {
        console.error('Auth callback error:', error);
        // Only redirect to error page on actual exceptions during login()
        window.location.href = '/auth/error';
      }
    };
    handleCallback();
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500 mx-auto mb-4" />
        <p className="text-slate-400">Processing authentication...</p>
      </div>
    </div>
  );
}