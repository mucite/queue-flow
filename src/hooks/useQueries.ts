import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../api/axios';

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
