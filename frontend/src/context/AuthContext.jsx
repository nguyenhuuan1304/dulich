import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState } from 'react';
import {
  apiRequest,
  clearStoredSession,
  getStoredToken,
  getStoredUser,
  setStoredSession,
} from '@/lib/api';
import { queryKeys } from '@/lib/queryClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const qc = useQueryClient();
  const [hasToken, setHasToken] = useState(() => Boolean(getStoredToken()));
  const [cachedUser, setCachedUser] = useState(() => getStoredUser());

  const meQuery = useQuery({
    queryKey: queryKeys.me,
    queryFn: async () => {
      const me = await apiRequest('/auth/me');
      const token = getStoredToken();
      if (token) {
        const remember = Boolean(localStorage.getItem('mqn_erp_token'));
        setStoredSession(token, me, remember);
      }
      setCachedUser(me);
      return me;
    },
    enabled: hasToken,
    retry: false,
    initialData: () => (hasToken ? getStoredUser() ?? undefined : undefined),
  });

  useEffect(() => {
    if (meQuery.isError) {
      clearStoredSession();
      setHasToken(false);
      setCachedUser(null);
      qc.removeQueries({ queryKey: queryKeys.me });
    }
  }, [meQuery.isError, qc]);

  const loginMutation = useMutation({
    mutationFn: ({ username, password }) =>
      apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      }),
    onSuccess: (res, variables) => {
      qc.clear();
      setStoredSession(res.accessToken, res.user, variables.remember ?? true);
      setCachedUser(res.user);
      setHasToken(true);
      qc.setQueryData(queryKeys.me, res.user);
    },
  });

  const firstChangeMutation = useMutation({
    mutationFn: ({ newPassword, confirmPassword }) =>
      apiRequest('/auth/first-change-password', {
        method: 'POST',
        body: JSON.stringify({ newPassword, confirmPassword }),
      }),
    onSuccess: (res) => {
      const remember = Boolean(localStorage.getItem('mqn_erp_token'));
      setStoredSession(res.accessToken, res.user, remember);
      setCachedUser(res.user);
      qc.setQueryData(queryKeys.me, res.user);
    },
  });

  const login = async (username, password, remember = true) => {
    const res = await loginMutation.mutateAsync({ username, password, remember });
    return res.user;
  };

  const completeFirstPasswordChange = async (newPassword, confirmPassword) => {
    const res = await firstChangeMutation.mutateAsync({
      newPassword,
      confirmPassword,
    });
    return res.user;
  };

  const refreshMe = async () => {
    const res = await meQuery.refetch();
    return res.data;
  };

  const logout = () => {
    clearStoredSession();
    setHasToken(false);
    setCachedUser(null);
    qc.clear();
  };

  const user = hasToken ? (meQuery.data ?? cachedUser) : null;
  const loading = hasToken && meQuery.isPending && !user;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        refreshMe,
        completeFirstPasswordChange,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
