import { useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from '../api/axios';
import { useNetworkAwareInterval } from './useNetworkAwareInterval';

// ============================================================================
// SERVICES
// ============================================================================

export function useServices(showAll = false) {
  return useQuery({
    queryKey: ['services', showAll],
    queryFn: async () => {
      const res = await axiosInstance.get('/services', {
        params: showAll ? { showAll: true } : undefined
      });
      return Array.isArray(res.data) ? res.data : res.data?.items || [];
    },
    staleTime: 30000, // 30s - Services are relatively static
  });
}

// ============================================================================
// APPOINTMENTS
// ============================================================================

interface AppointmentFilters {
  activeOnly?: boolean;
  status?: string;
  page?: number;
  limit?: number;
  startDate?: string;
  endDate?: string;
}

export function useAppointments(filters: AppointmentFilters = {}) {
  // Network-aware polling: 5s on fast connections, 15s on slow/LAN
  const refetchInterval = useNetworkAwareInterval(5000, 15000);

  return useQuery({
    queryKey: ['appointments', filters],
    queryFn: async () => {
      const res = await axiosInstance.get('/appointments', {
        params: {
          activeOnly: filters.activeOnly ? '1' : undefined,
          status: filters.status,
          page: filters.page,
          limit: filters.limit,
          startDate: filters.startDate,
          endDate: filters.endDate
        }
      });
      return res.data;
    },
    staleTime: 5000, // 5s - Queue positions change frequently, keep fresh
    refetchInterval, // Adapts to network conditions: faster on good connections, slower on poor
  });
}

// ============================================================================
// WALLET
// ============================================================================

export function useWalletDebt(page = 1, limit = 5) {
  return useQuery({
    queryKey: ['wallet', 'debt', page, limit],
    queryFn: async () => {
      const res = await axiosInstance.get('/wallet/debt', {
        params: { page, limit }
      });
      return res.data;
    },
    staleTime: 10000, // 10s - Financial data should be fresh + SSE invalidates on changes
  });
}

export function useWalletTransactions(page = 1, limit = 5) {
  return useQuery({
    queryKey: ['wallet', 'transactions', page, limit],
    queryFn: async () => {
      const res = await axiosInstance.get('/wallet/transactions', {
        params: { page, limit }
      });
      return res.data;
    },
    staleTime: 10000, // 10s - Financial data should be fresh + SSE invalidates on changes
  });
}

// ============================================================================
// DISPUTES
// ============================================================================

export function useDisputes() {
  return useQuery({
    queryKey: ['disputes', 'me'],
    queryFn: async () => {
      const res = await axiosInstance.get('/disputes/me');
      return res.data;
    },
    staleTime: 15000, // 15s - Users want to see dispute status updates quickly
  });
}

export function useAdminDisputes(statusFilter?: string, page = 1) {
  return useQuery({
    queryKey: ['admin', 'disputes', statusFilter, page],
    queryFn: async () => {
      const res = await axiosInstance.get('/disputes', {
        params: {
          status: statusFilter || undefined,
          page,
          limit: 10
        }
      });
      return res.data;
    },
    staleTime: 10000, // 10s - Admins need to see new disputes quickly
  });
}

// ============================================================================
// PROVIDER DATA
// ============================================================================

export function useProviderServices() {
  return useQuery({
    queryKey: ['provider', 'services'],
    queryFn: async () => {
      const res = await axiosInstance.get('/providers/me/services');
      return res.data;
    },
    staleTime: 30000, // 30s - Balance between freshness and performance
  });
}

export function useProviderStaff() {
  return useQuery({
    queryKey: ['provider', 'staff'],
    queryFn: async () => {
      const res = await axiosInstance.get('/providers/me/staff');
      return res.data;
    },
    staleTime: 30000, // 30s - Staff changes need to be visible reasonably quickly
  });
}

export function useProviderProfile() {
  return useQuery({
    queryKey: ['provider', 'profile'],
    queryFn: async () => {
      const res = await axiosInstance.get('/providers/me/profile');
      return res.data;
    },
    staleTime: 60000, // 60s - Profile changes rarely but reduced from 2min for better UX
  });
}

// ============================================================================
// PREFETCH UTILITIES
// ============================================================================

export function usePrefetchServices() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.prefetchQuery({
      queryKey: ['services', false],
      queryFn: async () => {
        const res = await axiosInstance.get('/services');
        return Array.isArray(res.data) ? res.data : res.data?.items || [];
      },
    });
  };
}
