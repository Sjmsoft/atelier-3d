// ============================================================================
// ATELIER 3D — SUPABASE REALTIME & EXPO NOTIFICATION ENGINE (EXPO GO SAFE)
// File: src/hooks/useOrderRealtime.ts
// Purpose:  Subscribes to `public.orders` changes via Supabase Realtime,
//           synchronizes state with Zustand (`useAtelierStore`), and triggers
//           in-app dispatch banners + notifications without triggering the
//           SDK 53+ Expo Go Android remote-push console.error crash.
// ============================================================================

import { useEffect, useCallback } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { isSupabaseConfigured, OrderRow, OrderStatus, supabase } from '@/lib/supabase';
import { MASTER_TAILORS_ROSTER, useAtelierStore } from '@/store/useAtelierStore';

const isExpoGoOnAndroid =
  Platform.OS === 'android' && Constants.appOwnership === 'expo';

const STATUS_DISPLAY_LABELS: Record<OrderStatus, string> = {
  pending_allocation: 'Awaiting Master Tailor Allocation',
  in_production: 'Allocated & On the Cutting Table',
  quality_check: 'Savile Row 24-Point Quality Inspection',
  dispatched: 'Dispatched in Garment Carrier',
  delivered: 'Delivered & Signed Off',
};

export async function triggerAtelierPushNotification(params: {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        new Notification(params.title, { body: params.body });
      }
    }
    return;
  }

  // Avoid importing expo-notifications inside Expo Go on Android (removed in SDK 53+)
  // The app's top Realtime Dispatch Banner handles instant visual notifications in Expo Go.
  if (isExpoGoOnAndroid) {
    return;
  }

  try {
    const Notifications = await import('expo-notifications');
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus === 'granted') {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: params.title,
          body: params.body,
          data: params.data ?? {},
          sound: true,
        },
        trigger: null,
      });
    }
  } catch (_err) {
    // Graceful fallback in Expo Go or restricted environments
  }
}

export function useOrderRealtime() {
  const currentUser = useAtelierStore((s) => s.currentUser);
  const upsertOrderFromRealtime = useAtelierStore((s) => s.upsertOrderFromRealtime);
  const setOrders = useAtelierStore((s) => s.setOrders);

  const fetchOrdersFromSupabase = useCallback(async () => {
    if (!isSupabaseConfigured) return;

    try {
      let query = supabase
        .from('orders')
        .select(
          '*, assigned_tailor:profiles!assigned_tailor_id(*), client:profiles!client_id(*)'
        )
        .order('created_at', { ascending: false });

      if (currentUser.role === 'client') {
        query = query.eq('client_id', currentUser.id);
      } else if (currentUser.role === 'tailor') {
        query = query.eq('assigned_tailor_id', currentUser.id);
      }

      const { data, error } = await query;
      if (!error && data && data.length > 0) {
        setOrders(data as unknown as OrderRow[]);
      }
    } catch (_err) {
      // Keep local Zustand orders when offline
    }
  }, [currentUser.id, currentUser.role, setOrders]);

  useEffect(() => {
    fetchOrdersFromSupabase();

    if (!isSupabaseConfigured) return;

    const channel = supabase
      .channel(`atelier-orders-${currentUser.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
        },
        async (payload) => {
          const updated = payload.new as OrderRow | undefined;
          if (!updated || !updated.id) return;

          if (
            currentUser.role === 'client' &&
            updated.client_id &&
            updated.client_id !== currentUser.id
          ) {
            return;
          }

          let assignedTailor = MASTER_TAILORS_ROSTER.find(
            (t) => t.id === updated.assigned_tailor_id
          );

          if (updated.assigned_tailor_id && !assignedTailor) {
            const { data: tailorProfile } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', updated.assigned_tailor_id)
              .single();
            if (tailorProfile) {
              assignedTailor = tailorProfile;
            }
          }

          const hydratedOrder: OrderRow = {
            ...updated,
            assigned_tailor: assignedTailor ?? null,
          };

          upsertOrderFromRealtime(hydratedOrder);

          const tailorName = assignedTailor?.full_name ?? 'Master Savile Row Cutter';
          const station =
            assignedTailor?.workshop_station ?? 'Station I • Main Cutting Room';
          const deliveryStr = updated.expected_delivery_date ?? 'Scheduled';

          await triggerAtelierPushNotification({
            title: `Atelier 3D • Order ${updated.order_code}`,
            body: `${STATUS_DISPLAY_LABELS[updated.status]} — Assigned to ${tailorName} (${station}). Est. Delivery: ${deliveryStr}.`,
            data: {
              orderId: updated.id,
              orderCode: updated.order_code,
              status: updated.status,
            },
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUser.id, currentUser.role, fetchOrdersFromSupabase, upsertOrderFromRealtime]);

  return {
    refreshOrders: fetchOrdersFromSupabase,
  };
}
