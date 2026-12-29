// 데모B는 웹에서만 돌아간다. 쓰는 함수 하나만 적어 @types/react-dom을 더하지 않는다.
declare module 'react-dom' {
  import type { ReactNode } from 'react';
  export function createPortal(children: ReactNode, container: Element): ReactNode;
}
