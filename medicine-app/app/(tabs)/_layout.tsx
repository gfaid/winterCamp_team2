import { Tabs } from 'expo-router';

import { colors, fonts, Icon, type IconName, PageHeader, shadow } from '@/ui';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: '약 일정', icon: 'records' },
  { name: 'now', title: '먹는 약', icon: 'pill' },
  { name: 'times', title: '약 시간', icon: 'clock' },
  { name: 'calendar', title: '달력', icon: 'calendar' },
];

export default function TabsLayout() {
  return (
    <Tabs
      // 아래쪽 여백은 app/_layout.tsx에서 한 번만 준다.
      safeAreaInsets={{ bottom: 0 }}
      screenOptions={{
        sceneStyle: { backgroundColor: colors.background },
        header: ({ options }) => <PageHeader title={options.title ?? ''} />,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          height: 76,
          paddingTop: 8,
          borderTopWidth: 0,
          backgroundColor: colors.surface,
          ...shadow.bar,
        },
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 20 },
      }}
    >
      {TABS.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color }) => <Icon name={icon} color={color as string} />,
          }}
        />
      ))}
    </Tabs>
  );
}
