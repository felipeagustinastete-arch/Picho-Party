const express = require('express');
const http = require('http');
const path = require('path');
const crypto = require('crypto');
const app = express();
const server = http.createServer(app);
const { Server } = require('socket.io');
const io = new Server(server, { maxHttpBufferSize: 15e6 });
app.use(express.static(path.join(__dirname, 'public')));
const rooms = new Map();
const makeCode = () => Math.random().toString(36).slice(2, 8).toUpperCase();
const cleanName = s => String(s || 'Jugador').trim().slice(0, 20) || 'Jugador';
const VALUES = [-300, -200, -100, 0, 100, 200, 300];
function roomFor(socket) { for (const r of rooms.values()) if (r.players.has(socket.id)) return r; return null; }
function snapshot(r) { return { code:r.code, hostId:r.hostId, phase:r.phase, round:r.round, rounds:r.rounds, players:[...r.players.values()].map(p=>({id:p.id,name:p.name,score:p.score,photoCount:p.photos.length})), photoCount:[...r.players.values()].reduce((n,p)=>n+p.photos.length,0), photoLimit:r.players.size*r.rounds }; }
function update(r) { io.to(r.code).emit('roomUpdate', snapshot(r)); }
function shuffle(a) { const b=[...a]; for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]];} return b; }
function startRound(r) {
  r.phase='creating'; r.submissions=new Map(); r.currentVotes=new Map(); r.roundMemes=[]; r.memePoints=new Map();
  const images=shuffle([...r.players.values()].map(p=>p.photos[r.round-1]));
  const players=shuffle([...r.players.values()]);
  // Assign the shuffled pool one image per player.
  players.forEach((p,i)=>io.to(p.id).emit('roundStarted',{round:r.round,total:r.rounds,image:images[i]}));
  update(r);
}
function startVoting(r) {
  r.phase='voting'; r.roundMemes=shuffle([...r.submissions.values()]); r.voteIndex=0; showCurrentMeme(r);
}
function showCurrentMeme(r) {
  if(r.voteIndex>=r.roundMemes.length) return finishRound(r);
  const meme=r.roundMemes[r.voteIndex]; r.currentVotes=new Map();
  for(const p of r.players.values()) {
    io.to(p.id).emit('voteMeme',{index:r.voteIndex+1,total:r.roundMemes.length,meme:{id:meme.id,playerId:meme.playerId,playerName:meme.playerName,image:meme.image,texts:meme.texts},isAuthor:p.id===meme.playerId});
  }
  update(r);
}
function finishRound(r) {
  r.phase='results';
  const roundPoints=new Map([...r.players.keys()].map(id=>[id,0]));
  for(const [memeId,points] of r.memePoints) { const meme=r.submissions.get(memeId); if(meme) roundPoints.set(meme.playerId,(roundPoints.get(meme.playerId)||0)+points); }
  for(const [id,pts] of roundPoints) { const p=r.players.get(id); if(p) p.score+=pts; }
  const memes=[...r.submissions.values()].map(m=>({...m,roundPoints:roundPoints.get(m.playerId)||0}));
  const players=[...r.players.values()].map(p=>({id:p.id,name:p.name,score:p.score,roundPoints:roundPoints.get(p.id)||0})).sort((a,b)=>b.score-a.score);
  io.to(r.code).emit('roundResults',{round:r.round,memes,players}); update(r);
}
io.on('connection', socket => {
  socket.on('createRoom',(data,cb)=>{
    let c=makeCode(); while(rooms.has(c)) c=makeCode();
    const rounds=Math.max(1,Math.min(10,Number(data.rounds)||3));
    const r={code:c,hostId:socket.id,phase:'lobby',round:1,rounds,players:new Map(),submissions:new Map(),memePoints:new Map()};
    r.players.set(socket.id,{id:socket.id,name:cleanName(data.name),score:0,photos:[]}); rooms.set(c,r); socket.join(c); cb?.({ok:true,room:snapshot(r)}); update(r);
  });
  socket.on('joinRoom',(data,cb)=>{
    const r=rooms.get(String(data.code||'').toUpperCase());
    if(!r || r.phase!=='lobby') return cb?.({ok:false,error:'No se encontró una sala disponible.'});
    if(r.players.size>=12) return cb?.({ok:false,error:'La sala está llena (máximo 12 jugadores).'});
    r.players.set(socket.id,{id:socket.id,name:cleanName(data.name),score:0,photos:[]}); socket.join(r.code); cb?.({ok:true,room:snapshot(r)}); update(r);
  });
  socket.on('setRounds',(value,cb)=>{
    const r=roomFor(socket); if(!r || r.hostId!==socket.id || r.phase!=='lobby') return cb?.({ok:false,error:'Solo el anfitrión puede cambiar las rondas.'});
    if([...r.players.values()].some(p=>p.photos.length)) return cb?.({ok:false,error:'No se puede cambiar la cantidad de rondas después de cargar fotografías.'});
    r.rounds=Math.max(1,Math.min(10,Number(value)||3)); cb?.({ok:true}); update(r);
  });
  socket.on('uploadPhoto',(item,cb)=>{
    const r=roomFor(socket); if(!r || r.phase!=='lobby') return cb?.({ok:false,error:'La sala ya comenzó.'});
    const p=r.players.get(socket.id);
    if(p.photos.length>=r.rounds) return cb?.({ok:false,error:`Ya cargaste el máximo de ${r.rounds} fotos.`});
    if(!item || typeof item.data!=='string' || !item.data.startsWith('data:image/') || item.data.length>3_000_000) return cb?.({ok:false,error:'Imagen no válida o demasiado pesada (máximo aproximado 2 MB).'});
    p.photos.push({id:crypto.randomUUID(),data:item.data,owner:socket.id}); cb?.({ok:true,count:p.photos.length,limit:r.rounds}); update(r);
  });
  socket.on('startGame',cb=>{
    const r=roomFor(socket); if(!r || r.hostId!==socket.id) return cb?.({ok:false,error:'Solo el anfitrión puede iniciar.'});
    const missing=[...r.players.values()].filter(p=>p.photos.length!==r.rounds);
    if(missing.length) return cb?.({ok:false,error:`Cada jugador debe cargar exactamente ${r.rounds} fotos. Todavía faltan fotos.`});
    r.round=1; r.players.forEach(p=>p.score=0); cb?.({ok:true}); startRound(r);
  });
  socket.on('submitMeme',(data,cb)=>{
    const r=roomFor(socket); if(!r || r.phase!=='creating') return cb?.({ok:false,error:'No estás en creación.'});
    if(r.submissions.has(socket.id)) return cb?.({ok:false,error:'Ya enviaste tu meme.'});
    if(!data || !Array.isArray(data.texts) || !data.texts.length) return cb?.({ok:false,error:'Agregá al menos un texto.'});
    const p=r.players.get(socket.id); r.submissions.set(socket.id,{id:crypto.randomUUID(),playerId:socket.id,playerName:p.name,image:data.image,texts:data.texts.slice(0,20)});
    cb?.({ok:true}); if(r.submissions.size===r.players.size) startVoting(r); else update(r);
  });
  socket.on('voteCurrentMeme',(value,cb)=>{
    const r=roomFor(socket); if(!r || r.phase!=='voting') return cb?.({ok:false,error:'No hay una votación activa.'});
    const meme=r.roundMemes[r.voteIndex]; if(!meme || meme.playerId===socket.id) return cb?.({ok:false,error:'No podés votar tu propio meme.'});
    if(!VALUES.includes(Number(value))) return cb?.({ok:false,error:'Voto inválido.'});
    if(r.currentVotes.has(socket.id)) return cb?.({ok:false,error:'Ya votaste este meme.'});
    r.currentVotes.set(socket.id,Number(value)); cb?.({ok:true});
    const voters=[...r.players.keys()].filter(id=>id!==meme.playerId);
    if(voters.every(id=>r.currentVotes.has(id))) {
      const total=[...r.currentVotes.values()].reduce((a,b)=>a+b,0); r.memePoints.set(meme.id,total); r.voteIndex++; showCurrentMeme(r);
    }
  });
  socket.on('nextRound',cb=>{
    const r=roomFor(socket); if(!r || r.hostId!==socket.id || r.phase!=='results') return cb?.({ok:false,error:'No se puede avanzar ahora.'});
    if(r.round>=r.rounds) { r.phase='finished'; const players=[...r.players.values()].sort((a,b)=>b.score-a.score); io.to(r.code).emit('gameFinished',{players:players.map(p=>({name:p.name,score:p.score}))}); update(r); return cb?.({ok:true,finished:true}); }
    r.round++; startRound(r); cb?.({ok:true});
  });
  socket.on('disconnect',()=>{
    const r=roomFor(socket); if(!r) return; r.players.delete(socket.id);
    if(!r.players.size) rooms.delete(r.code); else { if(r.hostId===socket.id) r.hostId=r.players.keys().next().value; update(r); }
  });
});
const PORT=process.env.PORT||3000; server.listen(PORT,()=>console.log(`Picho Party listo en puerto ${PORT}`));
