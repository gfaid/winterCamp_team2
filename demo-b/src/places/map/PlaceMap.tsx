import { useKakao } from '../kakao';
import { DrawnMap } from './DrawnMap';
import { KakaoMap } from './KakaoMap';
import type { MapProps } from './types';

/** 카카오맵을 쓸 수 있으면 카카오맵, 아니면 그린 지도 */
export function PlaceMap(props: MapProps) {
  return useKakao() === 'ready' ? <KakaoMap {...props} /> : <DrawnMap {...props} />;
}
