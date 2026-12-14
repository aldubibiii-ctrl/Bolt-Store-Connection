import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

export type MerchantStatus = 'none' | 'pending' | 'approved' | 'suspended' | 'rejected' | 'admin';

interface AuthCtx {
  session: Session | null;
  user: User | null;
  loading: boolean;
  merchantStatus: MerchantStatus;
  isAdmin: boolean;
  refreshMerchantStatus: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthCtx>({
  session: null,
  user: null,
  loading: true,
  merchantStatus: 'none',
  isAdmin: false,
  refreshMerchantStatus: async () => {},
  signIn: async () => ({ error: null }),
  signUp: async () => ({ error: null }),
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [merchantStatus, setMerchantStatus] = useState<MerchantStatus>('none');

  const refreshMerchantStatus = async () => {
    const { data, error } = await supabase.rpc('get_merchant_status');
    if (!error && typeof data === 'string') setMerchantStatus(data as MerchantStatus);
    else setMerchantStatus('none');
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
      if (data.session) refreshMerchantStatus();
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      if (newSession) {
        (async () => {
          await refreshMerchantStatus();
        })();
      } else {
        setMerchantStatus('none');
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? error.message : null };
  };

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({ email, password });
    return { error: error ? error.message : null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setMerchantStatus('none');
  };

  const isAdmin = merchantStatus === 'admin';

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        loading,
        merchantStatus,
        isAdmin,
        refreshMerchantStatus,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
