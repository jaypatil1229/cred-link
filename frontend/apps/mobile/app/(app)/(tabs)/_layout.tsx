import { BadgeCheck, House, Inbox, ScanLine, UserRound } from 'lucide-react-native';
import { Tabs } from 'expo-router';
import React from 'react';
import { useAuth } from '../../../src/auth/AuthContext';
import { isStaff } from '../../../src/format';
import { colors, fonts } from '../../../src/theme';
import { usePendingCount } from '../../../src/usePendingCount';

export default function TabsLayout() {
  const { user } = useAuth();
  const staff = isStaff(user);
  const pending = usePendingCount();

  const icon = (Icon: typeof House) => ({ color, focused }: { color: string | unknown; focused: boolean }) => (
    <Icon size={22} color={String(color)} strokeWidth={focused ? 2 : 1.7} />
  );

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.forest800,
        tabBarInactiveTintColor: colors.ink500,
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 },
        tabBarStyle: { backgroundColor: colors.paper0, borderTopColor: colors.line200, borderTopWidth: 1 },
        tabBarBadgeStyle: { backgroundColor: colors.warning700, color: colors.white, fontFamily: fonts.semibold, fontSize: 11 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Overview', tabBarIcon: icon(House) }} />
      <Tabs.Screen
        name="requests"
        options={{ title: 'Requests', href: staff ? null : undefined, tabBarBadge: pending > 0 ? pending : undefined, tabBarIcon: icon(Inbox) }}
      />
      <Tabs.Screen name="credentials" options={{ title: 'Credentials', href: staff ? null : undefined, tabBarIcon: icon(BadgeCheck) }} />
      <Tabs.Screen name="scan" options={{ title: 'Scan request', href: staff ? null : undefined, tabBarIcon: icon(ScanLine) }} />
      <Tabs.Screen name="settings" options={{ title: 'Account', tabBarIcon: icon(UserRound) }} />
    </Tabs>
  );
}
