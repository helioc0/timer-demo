const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const Timer = require('./state.js');
const rooms = new Map();
const files = {'/':'index.html','/index.html':'index.html','/style.css':'style.css','/script.js':'script.js','/state.js':'state.js'};
function packet(room) { return JSON.stringify({state:room.state, revision:room.revision, now:Date.now()}); }
function broadcast(room) { const data = `data: ${packet(room)}\n\n`; for (const client of room.clients) client.write(data); }
function json(res, status, value) { res.writeHead(status, {'Content-Type':'application/json', 'Cache-Control':'no-store'}); res.end(JSON.stringify(value)); }
const server = http.createServer(async (req,res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/health' && req.method === 'GET') return json(res,200,{status:'ok'});
    if (url.pathname === '/api/rooms' && req.method === 'POST') {
        if (rooms.size >= 500) return json(res,503,{error:'Servidor cheio. Tente mais tarde.'});
        const id = crypto.randomBytes(18).toString('hex');
        rooms.set(id, {state:Timer.initial(), revision:0, clients:new Set(), touched:Date.now()});
        return json(res,201,{id});
    }
    const match = url.pathname.match(/^\/api\/rooms\/([a-f0-9]{36})(\/events)?$/);
    if (match) {
        const room = rooms.get(match[1]);
        if (!room) return json(res,404,{error:'Sessão não encontrada. Crie uma nova sessão.'});
        room.touched = Date.now();
        if (req.method === 'GET' && match[2]) {
            res.writeHead(200, {'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});
            res.write(`data: ${packet(room)}\n\n`); room.clients.add(res);
            req.on('close', () => room.clients.delete(res)); return;
        }
        if (req.method === 'POST' && !match[2]) {
            try {
                let body = '';
                for await (const chunk of req) { body += chunk; if (Buffer.byteLength(body) > 65536) { json(res,413,{error:'Pedido demasiado grande.'}); return; } }
                const action = JSON.parse(body);
                room.state = Timer.apply(room.state,action); room.revision++; broadcast(room);
                return json(res,200,JSON.parse(packet(room)));
            } catch (err) { return json(res,400,{error:err.message}); }
        }
        return json(res,405,{error:'Método não permitido.'});
    }
    if (req.method !== 'GET' || !files[url.pathname]) { res.writeHead(404); return res.end('Não encontrado'); }
    const file = files[url.pathname];
    res.writeHead(200, {'Content-Type':file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8','Cache-Control':'no-cache'});
    fs.createReadStream(path.join(__dirname,file)).pipe(res);
});
const heartbeat = setInterval(() => {
    for (const [id,room] of rooms) {
        if (!room.clients.size && Date.now() - room.touched > 86400000) { rooms.delete(id); continue; }
        for (const client of room.clients) client.write(': heartbeat\n\n');
    }
},15000);
server.on('close', () => clearInterval(heartbeat));
if (require.main === module) {
    const port = Number(process.env.PORT || 3000);
    server.listen(port,'0.0.0.0', () => {
        console.log(`Computador: http://localhost:${port}`);
        for (const entries of Object.values(os.networkInterfaces())) for (const item of entries || []) if (item.family === 'IPv4' && !item.internal) console.log(`Telefone (mesmo Wi-Fi): http://${item.address}:${port}`);
    });
}
module.exports = server;
