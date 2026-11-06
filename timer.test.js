const {test, after} = require('node:test');
const assert = require('node:assert/strict');
const Timer = require('./state');
const server = require('./server');
after(() => { server.closeAllConnections(); server.close(); });
test('mudar de fase preserva execução e usa todo o tempo das perguntas', () => {
 let s = Timer.apply(Timer.initial(),{type:'start'},1000);
 s = Timer.apply(s,{type:'nextPhase'},11000);
 assert.equal(s.running,true); assert.equal(s.phase,'questions'); assert.equal(Timer.remaining(s,11000),300);
 assert.equal(Timer.remaining(s,14000),297);
 s = Timer.apply(s,{type:'pause'},14000);
 assert.equal(Timer.remaining(s,999999),297);
});
test('contagem recupera após segundo plano e nunca fica negativa', () => {
 const s = Timer.apply(Timer.initial(),{type:'start'},1000);
 assert.equal(Timer.remaining(s,121000),480); assert.equal(Timer.remaining(s,9999999),0);
});
test('ordenação preserva apresentador atual e configuração rejeita valores inválidos', () => {
 let s = Timer.apply(Timer.initial(),{type:'add',names:'Ana\nBeto\nCarla'});
 s = Timer.apply(s,{type:'reorder',from:0,to:2});
 assert.equal(s.presenters[s.current],'Ana');
 assert.throws(() => Timer.apply(s,{type:'configure',presentation:0,questions:5}));
});
test('dois dispositivos recebem comandos da mesma sessão, isolada das outras', async () => {
 await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
 const base = `http://127.0.0.1:${server.address().port}`;
 const create = async () => (await (await fetch(`${base}/api/rooms`,{method:'POST'})).json()).id;
 const html = await (await fetch(base)).text();
 assert.match(html, /id="timer"/);
 assert.match(html, /id="create-session"/);
 assert.match(html, /id="toggle-view"/);
 assert.match(html, /id="fullscreen-btn"/);
 assert.match(html, /id="copy-display"/);
 assert.match(html, /src="state.js"/);
 const css = await (await fetch(`${base}/style.css`)).text();
 assert.match(css, /\.timer-display/);
 assert.match(css, /\.sync-panel/);
 assert.match(css, /body\.presentation-view/);
 const health = await fetch(`${base}/health`); assert.equal(health.status,200);
 const id = await create(), other = await create();
 async function subscriber(room) {
  const controller = new AbortController();
  const response = await fetch(`${base}/api/rooms/${room}/events`,{signal:controller.signal});
  const reader = response.body.getReader(), decoder = new TextDecoder(); let buffer = '';
  return {controller, async next() { while (!buffer.includes('\n\n')) { const {value} = await reader.read(); buffer += decoder.decode(value,{stream:true}); } const end=buffer.indexOf('\n\n'); const event=buffer.slice(0,end); buffer=buffer.slice(end+2); return JSON.parse(event.slice(6)); }};
 }
 const a = await subscriber(id), b = await subscriber(id), c = await subscriber(other);
 try {
  await a.next(); await b.next(); const untouched = await c.next(); assert.equal(untouched.revision,0);
  async function command(action) {
   const response = await fetch(`${base}/api/rooms/${id}`,{method:'POST',body:JSON.stringify(action)});
   assert.equal(response.status,200); return response.json();
  }
  await command({type:'start'});
  assert.equal((await a.next()).state.running,true); assert.equal((await b.next()).state.running,true);
  await command({type:'nextPhase'});
  const pa = await a.next(), pb = await b.next();
  assert.deepEqual(pa.state,pb.state); assert.equal(pb.state.phase,'questions'); assert.equal(pb.state.running,true);
  const reconnect = await subscriber(id);
  try { assert.deepEqual((await reconnect.next()).state,pb.state); } finally { reconnect.controller.abort(); }
  const invalid = await fetch(`${base}/api/rooms/${id}`,{method:'POST',body:JSON.stringify({type:'remove',index:99})}); assert.equal(invalid.status,400);
  const missing = await fetch(`${base}/api/rooms/${'a'.repeat(36)}/events`); assert.equal(missing.status,404);
  const forbidden = await fetch(`${base}/server.js`); assert.equal(forbidden.status,404);
 } finally { a.controller.abort(); b.controller.abort(); c.controller.abort(); }
});
