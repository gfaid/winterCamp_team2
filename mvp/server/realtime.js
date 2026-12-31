// 바뀐 것을 화면에 바로 알린다. Supabase Realtime과 같은 형식으로 주고받는다.
import { WebSocketServer } from 'ws';

import { allowed, readToken } from './auth';
import { onChange } from './db';
import { visibleRow } from './rest';

const TABLES = new Set(['visits', 'questions', 'notifications', 'family_links']);
const PATH = '/realtime/v1/websocket';
const PING_MS = 30_000;

const userOf = (token) => {
  const claims = readToken(token);
  return claims?.sub ? claims : null;
};

function connect(socket) {
  const channels = new Map();
  const send = (message) => socket.readyState === 1 && socket.send(JSON.stringify(message));

  function receive(raw) {
    const [joinRef, ref, topic, event, payload] = JSON.parse(raw);
    const reply = (status, response = {}) =>
      send([joinRef, ref, topic, 'phx_reply', { status, response }]);
    if (event === 'phx_join') {
      const claims = userOf(payload.access_token);
      if (!claims) return reply('error', { reason: 'not allowed' });
      const wanted = (payload.config?.postgres_changes ?? []).map((change, i) => ({
        ...change,
        id: i + 1,
      }));
      channels.set(topic, { joinRef, wanted, claims });
      reply('ok', { postgres_changes: wanted });
      const ready = {
        status: 'ok',
        extension: 'postgres_changes',
        channel: topic,
        message: 'Subscribed',
      };
      if (wanted.length > 0) send([joinRef, null, topic, 'system', ready]);
      return;
    }
    const channel = channels.get(topic);
    if (event === 'access_token') {
      if (channel) channel.claims = userOf(payload.access_token);
      return;
    }
    if (event === 'phx_leave') channels.delete(topic);
    reply('ok');
  }

  /** 볼 수 있는 사람에게만 보낸다. 지운 것은 번호만 알린다. */
  function publish({ table, type, id }) {
    for (const [topic, { joinRef, wanted, claims }] of channels) {
      const listening = wanted.filter(
        (change) => change.table === table && (change.event === '*' || change.event === type),
      );
      if (listening.length === 0 || !claims || claims.exp * 1000 < Date.now()) continue;
      if (!allowed(claims)) continue;
      const row = type === 'DELETE' ? null : visibleRow(claims, table, id);
      if (type !== 'DELETE' && !row) continue;
      const ids = listening
        .filter((change) => {
          const [, column, value] = /^(\w+)=eq\.(.+)$/.exec(change.filter ?? '') ?? [];
          return !column || !row || String(row[column]) === value;
        })
        .map((change) => change.id);
      if (ids.length === 0) continue;
      const data = {
        schema: 'public',
        table,
        type,
        commit_timestamp: new Date().toISOString(),
        columns: [],
        record: row ?? {},
        old_record: { id },
        errors: null,
      };
      send([joinRef, null, topic, 'postgres_changes', { ids, data }]);
    }
  }

  const stop = onChange((changes) => {
    for (const change of changes) if (TABLES.has(change.table)) publish(change);
  });
  socket.on('message', (raw) => {
    try {
      receive(raw.toString());
    } catch {
      socket.close(1003);
    }
  });
  socket.on('error', () => socket.terminate());
  socket.on('close', stop);
}

export function startRealtime(server) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  sockets.on('connection', (socket) => {
    socket.alive = true;
    socket.on('pong', () => (socket.alive = true));
    connect(socket);
  });
  server.on('upgrade', (request, stream, head) => {
    if (new URL(request.url, 'http://localhost').pathname !== PATH) return stream.destroy();
    sockets.handleUpgrade(request, stream, head, (socket) => sockets.emit('connection', socket));
  });
  // 끊긴 휴대폰을 정리한다.
  setInterval(() => {
    for (const socket of sockets.clients) {
      if (!socket.alive) socket.terminate();
      else {
        socket.alive = false;
        socket.ping();
      }
    }
  }, PING_MS).unref();
}
