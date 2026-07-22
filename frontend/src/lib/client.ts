import { createClient } from '@metagptx/web-sdk';

// Create client safely - may be null if SDK init fails
let _client: ReturnType<typeof createClient> | null = null;
try {
  _client = createClient();
} catch (e) {
  console.error('[client] createClient() failed:', e);
}

// Safe client proxy: if _client is null, all calls return rejected promises
// instead of throwing "cannot read property of null"
function createSafeClient() {
  if (_client) return _client;

  console.warn('[client] Using safe proxy — SDK client not initialized');

  // Return a proxy that logs and rejects for any method call
  return new Proxy({} as ReturnType<typeof createClient>, {
    get(_target, prop) {
      if (prop === 'auth') {
        return {
          me: () => Promise.reject(new Error('Auth client not initialized')),
          toLogin: () => {
            console.error('[client] Cannot redirect to login - client not initialized');
          },
          logout: () => Promise.reject(new Error('Auth client not initialized')),
        };
      }
      if (prop === 'entities') {
        return new Proxy(
          {},
          {
            get(_t, entityName) {
              return new Proxy(
                {},
                {
                  get(_t2, method) {
                    return () =>
                      Promise.reject(
                        new Error(`Entities client not initialized (${String(entityName)}.${String(method)})`)
                      );
                  },
                }
              );
            },
          }
        );
      }
      if (prop === 'ai') {
        return {
          gentxt: () => Promise.reject(new Error('AI client not initialized')),
          genimg: () => Promise.reject(new Error('AI client not initialized')),
          genvideo: () => Promise.reject(new Error('AI client not initialized')),
          genaudio: () => Promise.reject(new Error('AI client not initialized')),
          transcribe: () => Promise.reject(new Error('AI client not initialized')),
        };
      }
      if (prop === 'apiCall') {
        return {
          invoke: () => Promise.reject(new Error('API client not initialized')),
        };
      }
      if (prop === 'storage') {
        return {
          createBucket: () => Promise.reject(new Error('Storage client not initialized')),
          listBuckets: () => Promise.reject(new Error('Storage client not initialized')),
          listObjects: () => Promise.reject(new Error('Storage client not initialized')),
          upload: () => Promise.reject(new Error('Storage client not initialized')),
          download: () => Promise.reject(new Error('Storage client not initialized')),
        };
      }
      if (prop === 'integrations') {
        return new Proxy(
          {},
          {
            get() {
              return new Proxy(
                {},
                {
                  get() {
                    return () => Promise.reject(new Error('Integrations client not initialized'));
                  },
                }
              );
            },
          }
        );
      }
      return undefined;
    },
  });
}

export const client = createSafeClient();

// Entity types matching Atoms Cloud database schema
export type Project = {
  id: number;
  name: string;
  description: string;
  created_at: string;
  updated_at: string;
};

export type Conversation = {
  id: number;
  project_id: number;
  created_at: string;
};

export type Message = {
  id: number;
  conversation_id: number;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
};

export type Version = {
  id: number;
  project_id: number;
  code_content: string;
  version_number: number;
  message: string;
  created_at: string;
};