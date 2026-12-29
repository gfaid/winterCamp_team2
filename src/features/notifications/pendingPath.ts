/** 누른 알림의 경로를 이동할 수 있을 때까지 하나만 기억한다. 같은 알림은 한 번만 처리한다. */
export function createPendingPath() {
  const handled = new Set<string>();
  let path: string | null = null;
  let go: ((path: string) => void) | null = null;

  const flush = () => {
    if (!go || path === null) return;
    const target = path;
    path = null;
    go(target);
  };

  return {
    add(id: string, next: string | null) {
      if (next === null || handled.has(id)) return;
      handled.add(id);
      path = next;
    },
    flush,
    /** 이동할 준비가 되면 연결한다. 돌려준 함수로 끊는다. */
    connect(handler: (path: string) => void) {
      go = handler;
      flush();
      return () => {
        go = null;
      };
    },
  };
}
