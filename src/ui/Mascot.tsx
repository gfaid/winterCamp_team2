import { Image } from 'react-native';

const POSES = {
  /** 인사 */
  wave: require('../../assets/mascot/wave.png'),
  /** 듣는 중 */
  listen: require('../../assets/mascot/listen.png'),
  /** 급히 가는 중 */
  hurry: require('../../assets/mascot/hurry.png'),
  /** 아픔, 문제가 생김 */
  bandage: require('../../assets/mascot/bandage.png'),
  /** 궁금함, 아직 없음 */
  question: require('../../assets/mascot/question.png'),
  /** 잘 마침 */
  thumbs: require('../../assets/mascot/thumbs.png'),
};

export type MascotPose = keyof typeof POSES;

/** 오리 의사. 꾸밈용이라 읽어 주지 않는다. 뜻은 옆의 글자가 알려 준다. */
export function Mascot({ pose, size = 120 }: { pose: MascotPose; size?: number }) {
  return (
    <Image
      source={POSES[pose]}
      style={{ width: size, height: size, alignSelf: 'center' }}
      resizeMode="contain"
      accessible={false}
      aria-hidden
    />
  );
}
