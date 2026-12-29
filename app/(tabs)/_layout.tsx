import { Tabs } from 'expo-router';
import { Text } from 'react-native';

import { colors, fontSize } from '@/ui';

const TABS = [
  { name: 'index', title: '홈', icon: '⌂' },
  { name: 'my-records', title: '기록', icon: '☰' },
  { name: 'my-questions', title: '질문', icon: '?' },
  { name: 'my-family', title: '가족', icon: '♡' },
  { name: 'my-settings', title: '설정', icon: '⚙' },
];

/** 탭 파일 이름에 my-를 붙인 이유: /records, /questions 등 계약의 경로와 겹치지 않게 하기 위해서다. */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerTitleStyle: { fontSize: fontSize.bodyLarge, fontWeight: '700' },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 14, fontWeight: '600' },
        tabBarStyle: { minHeight: 72 },
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color }) => (
              <Text style={{ color, fontSize: 22 }} accessible={false}>
                {tab.icon}
              </Text>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
