import { Tabs } from 'expo-router';
import { type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, colors, Icon, type IconName, PageHeader, shadow } from '@/ui';

const TABS: { name: string; title: string; label?: string; icon: IconName }[] = [
  { name: 'index', title: '홈', icon: 'home' },
  { name: 'my-records', title: '진료 기록', label: '기록', icon: 'records' },
  { name: 'my-hospitals', title: '병원', icon: 'pin' },
  { name: 'my-calendar', title: '일정', icon: 'calendar' },
  { name: 'my-medicines', title: '복약', icon: 'pill' },
  { name: 'my-family', title: '가족', icon: 'family' },
];

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

function TabBar({ state, emitter, navigateToTab }: TabBarProps) {
  return (
    <View accessibilityRole="tablist" accessibilityLabel="주 메뉴" style={styles.bar}>
      {state.routes.map((route, index) => {
        const tab = TABS.find((item) => item.name === route.name);
        if (!tab) return null;
        const on = state.index === index;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.label ?? tab.title}
            aria-selected={on}
            onPress={() => {
              const event = emitter.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!on && !event.defaultPrevented) navigateToTab(route.key);
            }}
            style={styles.tab}
          >
            <View style={[styles.icon, on && styles.iconOn]}>
              <Icon name={tab.icon} color={on ? colors.onPrimary : colors.icon} strokeWidth={1.9} />
            </View>
            <AppText bold tone={on ? 'primary' : 'muted'} style={styles.label}>
              {tab.label ?? tab.title}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 탭 파일 이름에 my-를 붙인 이유: /records, /family 등 계약의 경로와 겹치지 않게 하기 위해서다. */
export function AppTabs() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        sceneStyle: { backgroundColor: colors.background },
        header: ({ options }) => <PageHeader title={options.title ?? ''} />,
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{ title: tab.title, headerShown: tab.name !== 'index' }}
        />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.surface,
    ...shadow.bar,
  },
  tab: { flex: 1, minHeight: 68, alignItems: 'center', justifyContent: 'center', gap: 3 },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconOn: { backgroundColor: colors.primary },
  label: { fontSize: 14, lineHeight: 18 },
});
