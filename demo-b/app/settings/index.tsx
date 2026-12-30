import { SettingsScreen } from '@/features/account/SettingsScreen';
import { useVisiting } from '@b/profile/profile';
import { WardSettings } from '@b/profile/WardSettings';

export default function SettingsRoute() {
  return useVisiting() ? <WardSettings /> : <SettingsScreen />;
}
