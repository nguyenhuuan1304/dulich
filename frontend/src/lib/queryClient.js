import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export const queryKeys = {
  me: ['auth', 'me'],
  executiveDashboard: ['dashboard', 'executive'],
  usersRoot: ['users'],
  users: (filters) => ['users', filters],
  sales: ['users', 'sales'],
  approvalsRoot: ['approvals'],
  approvals: (status = 'ALL') => ['approvals', status],
  leads: ['leads'],
  tours: ['tours'],
  bookings: ['bookings'],
  transactions: ['finance', 'transactions'],
  auditLogs: ['audit-logs'],
};
