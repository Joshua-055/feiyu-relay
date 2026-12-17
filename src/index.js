// 飞羽对决的联机中转。每个房号是一个 Room，只在两位玩家之间转发消息，不保存任何内容。
import { DurableObject } from 'cloudflare:workers';

const ORIGINS = ['https://joshua-055.github.io'];
const MAX = 6, SIZE = 8192;

export class Room extends DurableObject {
  async fetch(req) {
    const who = new URL(req.url).searchParams.get('i');
    const [client, server] = Object.values(new WebSocketPair());
    const all = this.ctx.getWebSockets();
    if (who === 'h') for (const w of this.ctx.getWebSockets('h')) w.close(4009, 'replaced');
    else if (all.length >= MAX) { server.accept(); server.close(4001, 'full'); return new Response(null, { status: 101, webSocket: client }); }
    this.ctx.acceptWebSocket(server, [who]);
    return new Response(null, { status: 101, webSocket: client });
  }
  // 加入的一方：整条转给开房的人。开房的一方：「对方编号|内容」，只转给那个人
  webSocketMessage(ws, m) {
    if (typeof m !== 'string' || m.length > SIZE) return;
    const me = this.ctx.getTags(ws)[0];
    let to = 'h';
    if (me === 'h') { const k = m.indexOf('|'); if (k < 1 || k > 20) return; to = m.slice(0, k); if (to === 'h') return; m = m.slice(k + 1); }
    for (const w of this.ctx.getWebSockets(to)) try { w.send(m); } catch {}
  }
  webSocketClose(ws, code) { try { ws.close(code >= 1000 && code !== 1005 && code !== 1006 ? code : 1000); } catch {} }
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url), ok = [...ORIGINS, ...(env.DEV_ORIGIN ? [env.DEV_ORIGIN] : [])];
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('飞羽对决联机中转：运作正常', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    if (!ok.includes(req.headers.get('Origin') || '')) return new Response('origin', { status: 403 });
    const r = u.searchParams.get('r') || '', i = u.searchParams.get('i') || '';
    if (!/^\d{6}$/.test(r) || !/^[a-z0-9]{1,20}$/.test(i)) return new Response('bad', { status: 400 });
    return env.ROOM.get(env.ROOM.idFromName(r)).fetch(req);
  },
};
