// src/contracts 대신 쓴다. 로그인이 없고, 이 휴대폰을 쓰는 사람 한 명만 있다.
import type { Session } from '@/contracts/types';

const ME: Session = { userId: 'me', displayName: '', loading: false };
export const useSession = (): Session => ME;
