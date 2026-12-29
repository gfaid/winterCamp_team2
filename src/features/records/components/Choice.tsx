// 거르기 버튼. 색이 아닌 ✓ 표시와 읽어 주는 말로 선택을 알린다.
import { Button } from '@/ui';

export function Choice({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Button
      variant="secondary"
      label={selected ? `✓ ${label}` : label}
      accessibilityLabel={selected ? `${label}, 선택됨` : label}
      onPress={onPress}
    />
  );
}
