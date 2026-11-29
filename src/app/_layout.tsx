// ============================================================================
// ATELIER 3D — ROOT APPLICATION LAYOUT & NAVIGATION HEADER
// File: src/app/_layout.tsx
// Includes: TanStack QueryClientProvider, Supabase Realtime Order Listener,
//           Live Dispatch Notification Banner, and Luxury Editorial Top Bar.
// ============================================================================

import React, { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, usePathname, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useAtelierStore } from '@/store/useAtelierStore';
import { useOrderRealtime } from '@/hooks/useOrderRealtime';
import { UserGuideModal } from '@/components/UserGuideModal';

SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      retry: 1,
    },
  },
});

function AtelierGlobalShell({ children }: { children: React.ReactNode }) {
  useOrderRealtime();

  const router = useRouter();
  const pathname = usePathname();
  const currentUser = useAtelierStore((s) => s.currentUser);
  const orders = useAtelierStore((s) => s.orders);
  const latestDispatchBanner = useAtelierStore((s) => s.latestDispatchBanner);
  const dismissDispatchBanner = useAtelierStore((s) => s.dismissDispatchBanner);
  const setActiveStage = useAtelierStore((s) => s.setActiveStage);
  const [isGuideVisible, setIsGuideVisible] = useState(false);

  const pendingAllocationCount = orders.filter(
    (o) => o.status === 'pending_allocation'
  ).length;

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  const navItems = [
    {
      label: 'WELCOME',
      route: '/' as const,
      match: 'index',
    },
    {
      label: '3D STUDIO',
      route: '/(client)/studio' as const,
      match: '/studio',
    },
    {
      label: `ORDERS (${orders.length})`,
      route: '/(client)/orders' as const,
      match: '/orders',
    },
    {
      label:
        pendingAllocationCount > 0
          ? `WORKSHOP (${pendingAllocationCount})`
          : 'WORKSHOP',
      route: '/(admin)/workshop' as const,
      match: '/workshop',
    },
    {
      label: 'ACCOUNT',
      route: '/(auth)/login' as const,
      match: '/login',
    },
  ];

  return (
    <SafeAreaView style={styles.safeRoot} edges={['top', 'left', 'right']}>
      <StatusBar style="light" />

      {/* Top Editorial Brand Header */}
      <View style={styles.brandBar}>
        <View>
          <Text style={styles.brandLogo}>ATELIER 3D</Text>
          <Text style={styles.brandSubtitle}>
            SAVILE ROW • BESPOKE VIRTUAL FITTING STUDIO
          </Text>
        </View>

        <View style={styles.headerRightGroup}>
          <Pressable
            onPress={() => setIsGuideVisible(true)}
            style={styles.guideBtn}
          >
            <Text style={styles.guideBtnText}>? USER GUIDE</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/(auth)/login')}
            style={styles.roleBadge}
          >
            <View style={styles.roleDot} />
            <Text style={styles.roleBadgeText}>
              {currentUser.role.toUpperCase()} •{' '}
              {currentUser.full_name.split(' ')[0]}
            </Text>
          </Pressable>
        </View>
      </View>

      <UserGuideModal
        visible={isGuideVisible}
        onClose={() => setIsGuideVisible(false)}
        onJumpToStage={(stage) => {
          setActiveStage(stage);
          router.push('/(client)/studio');
        }}
      />

      {/* Persistent Cross-Stage Navigation Bar */}
      <View style={styles.navTabsRow}>
        {navItems.map((item) => {
          const isActive =
            item.route === '/'
              ? pathname === '/' || pathname === '/index'
              : pathname.includes(item.match);
          return (
            <Pressable
              key={item.match}
              onPress={() => router.push(item.route)}
              style={[styles.navTab, isActive && styles.navTabActive]}
            >
              <Text
                style={[styles.navTabText, isActive && styles.navTabTextActive]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Instant Realtime Push Notification Banner (Stage 7 Live Dispatch Alert) */}
      {latestDispatchBanner && (
        <View style={styles.realtimeBanner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.realtimeOverline}>
              ⚡ REALTIME WORKSHOP DISPATCH • {latestDispatchBanner.orderCode}
            </Text>
            <Text style={styles.realtimeBody}>
              Assigned to{' '}
              <Text style={styles.goldHighlight}>
                {latestDispatchBanner.tailorName}
              </Text>{' '}
              ({latestDispatchBanner.workshopStation}) • Est. Delivery:{' '}
              {latestDispatchBanner.expectedDeliveryDate}
            </Text>
          </View>
          <View style={styles.bannerActions}>
            <Pressable
              onPress={() => {
                dismissDispatchBanner();
                router.push('/(client)/orders');
              }}
              style={styles.bannerTrackBtn}
            >
              <Text style={styles.bannerTrackBtnText}>TRACK</Text>
            </Pressable>
            <Pressable
              onPress={dismissDispatchBanner}
              style={styles.bannerCloseBtn}
            >
              <Text style={styles.bannerCloseText}>✕</Text>
            </Pressable>
          </View>
        </View>
      )}

      <View style={styles.contentArea}>{children}</View>
    </SafeAreaView>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AtelierGlobalShell>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: '#121212' },
              animation: 'fade',
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)/login" />
            <Stack.Screen name="(client)/studio" />
            <Stack.Screen name="(client)/orders" />
            <Stack.Screen name="(admin)/workshop" />
          </Stack>
        </AtelierGlobalShell>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    backgroundColor: '#121212',
  },
  brandBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#121212',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(197, 160, 89, 0.22)',
  },
  brandLogo: {
    color: '#FAF9F6',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: 2.8,
  },
  brandSubtitle: {
    color: '#C5A059',
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 1.4,
    marginTop: 1,
  },
  headerRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  guideBtn: {
    backgroundColor: 'rgba(197, 160, 89, 0.18)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#C5A059',
  },
  guideBtnText: {
    color: '#E5C98B',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1C1C20',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(197, 160, 89, 0.45)',
  },
  roleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#C5A059',
  },
  roleBadgeText: {
    color: '#E5C98B',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  navTabsRow: {
    flexDirection: 'row',
    backgroundColor: '#161619',
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#25252B',
  },
  navTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E1E23',
    borderWidth: 1,
    borderColor: '#2A2A32',
  },
  navTabActive: {
    backgroundColor: '#C5A059',
    borderColor: '#E5C98B',
  },
  navTabText: {
    color: '#A09C94',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  navTabTextActive: {
    color: '#121212',
    fontWeight: '800',
  },
  realtimeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1E1A12',
    borderBottomWidth: 1,
    borderBottomColor: '#C5A059',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  realtimeOverline: {
    color: '#E5C98B',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 1.0,
  },
  realtimeBody: {
    color: '#FAF9F6',
    fontSize: 11,
    marginTop: 2,
  },
  goldHighlight: {
    color: '#E5C98B',
    fontWeight: '700',
  },
  bannerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bannerTrackBtn: {
    backgroundColor: '#C5A059',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  bannerTrackBtnText: {
    color: '#121212',
    fontSize: 10,
    fontWeight: '800',
  },
  bannerCloseBtn: {
    padding: 6,
  },
  bannerCloseText: {
    color: '#A09C94',
    fontSize: 13,
  },
  contentArea: {
    flex: 1,
  },
});
