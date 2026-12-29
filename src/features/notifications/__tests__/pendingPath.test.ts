import { createPendingPath } from '../pendingPath';

test('로그인 전에 누른 알림은 기억했다가 로그인하면 한 번만 이동한다', () => {
  const pending = createPendingPath();
  const go = jest.fn();
  pending.add('n1', '/records/1');
  pending.flush();
  expect(go).not.toHaveBeenCalled();

  const disconnect = pending.connect(go);
  expect(go).toHaveBeenCalledWith('/records/1');
  // 같은 알림이 다시 전달되어도 또 이동하지 않는다
  pending.add('n1', '/records/1');
  pending.flush();
  expect(go).toHaveBeenCalledTimes(1);

  pending.add('n2', '/family/link/2');
  pending.flush();
  expect(go).toHaveBeenLastCalledWith('/family/link/2');

  // 로그아웃한 동안 누른 알림은 다시 로그인할 때까지 기다린다
  disconnect();
  pending.add('n3', '/records/3');
  pending.flush();
  expect(go).toHaveBeenCalledTimes(2);
  pending.connect(go);
  expect(go).toHaveBeenLastCalledWith('/records/3');
});
