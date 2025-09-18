import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export const useRealtime = (table: string, filter?: any) => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let subscription: any;

    const setupRealtimeSubscription = async () => {
      try {
        // Initial data fetch
        let query = supabase.from(table).select('*');
        
        if (filter) {
          Object.entries(filter).forEach(([key, value]) => {
            query = query.eq(key, value);
          });
        }

        const { data: initialData, error: initialError } = await query;
        
        if (initialError) throw initialError;
        
        setData(initialData || []);
        setLoading(false);

        // Set up real-time subscription
        subscription = supabase
          .channel(`realtime-${table}`)
          .on('postgres_changes', 
            { 
              event: '*', 
              schema: 'public', 
              table: table,
              filter: filter ? Object.entries(filter).map(([key, value]) => `${key}=eq.${value}`).join(',') : undefined
            }, 
            (payload) => {
              console.log('Realtime update:', payload);
              
              switch (payload.eventType) {
                case 'INSERT':
                  setData(prev => [payload.new, ...prev]);
                  break;
                case 'UPDATE':
                  setData(prev => prev.map(item => 
                    item.id === payload.new.id ? payload.new : item
                  ));
                  break;
                case 'DELETE':
                  setData(prev => prev.filter(item => item.id !== payload.old.id));
                  break;
              }
            }
          )
          .subscribe();

      } catch (err) {
        setError(err instanceof Error ? err.message : 'Realtime setup failed');
        setLoading(false);
      }
    };

    setupRealtimeSubscription();

    return () => {
      if (subscription) {
        subscription.unsubscribe();
      }
    };
  }, [table, JSON.stringify(filter)]);

  return { data, loading, error };
};

export const useRealtimeDisasters = () => {
  return useRealtime('disasters', { status: 'Active' });
};

export const useRealtimeDonations = (disasterId?: string) => {
  return useRealtime('donations', disasterId ? { disaster_id: disasterId } : undefined);
};

export const useRealtimeTransactions = () => {
  return useRealtime('transactions', { status: 'confirmed' });
};