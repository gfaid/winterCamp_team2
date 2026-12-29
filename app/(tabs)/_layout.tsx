import { Tabs } from 'expo-router';

import { colors, fonts, headerOptions, Icon, type IconName } from '@/ui';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: '홈', icon: 'home' },
  { name: 'my-records', title: '진료기록', icon: 'records' },
  { name: 'my-hospitals', title: '병원', icon: 'pin' },
  { name: 'my-family', title: '가족', icon: 'family' },
];

/** 탭 파일 이름에 my-를 붙인 이유: /records, /family 등 계약의 경로와 겹치지 않게 하기 위해서다. */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        ...headerOptions,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.icon,
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 14, fontWeight: 'normal' },
        tabBarStyle: {
          minHeight: 72,
          backgroundColor: colors.surface,
          borderTopColor: colors.divider,
        },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            headerShown: tab.name !== 'index',
            tabBarIcon: ({ color, focused }) => (
              <Icon
                name={tab.icon}
                size={26}
                color={String(color)}
                strokeWidth={focused ? 2.4 : 1.7}
              />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
