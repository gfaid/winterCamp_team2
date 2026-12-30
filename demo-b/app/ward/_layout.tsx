import { Redirect } from 'expo-router';
import { useLayoutEffect } from 'react';

import { AppTabs } from '@b/profile/AppTabs';
import { closeProfile, useProfile } from '@b/profile/profile';

/** 이 화면이 쌓여 있는 동안만 피보호자 프로필이다. 뒤로 가서 모두 닫히면 내 프로필로 돌아온다. */
let open = 0;

export default function WardLayout() {
  const { visiting, switching } = useProfile();
  useLayoutEffect(() => {
    open += 1;
    return () => {
      open -= 1;
      if (open === 0) void closeProfile();
    };
  }, []);
  // 돌아온 뒤 브라우저의 앞으로 가기를 누른 경우
  if (!visiting && !switching) return <Redirect href="/my-family" />;
  return <AppTabs />;
}
