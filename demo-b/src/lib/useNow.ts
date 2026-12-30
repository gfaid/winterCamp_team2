import { useEffect, useState } from 'react';

const MINUTE = 60_000;

/** 분이 바뀔 때마다 바뀌는 지금 시각. 약 시간이 되면 바로 알릴 수 있다. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      timer = setTimeout(
        () => {
          setNow(new Date());
          wait();
        },
        MINUTE - (Date.now() % MINUTE) + 50,
      );
    };
    wait();
    return () => clearTimeout(timer);
  }, []);
  return now;
}
