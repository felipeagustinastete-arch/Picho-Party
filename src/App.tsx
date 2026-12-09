import { useEffect, useMemo, useState } from 'react';
import { supabase, configured, ensureSession, errorText, labels, points, type Player } from './lib';
import { Crown, Plus, DoorOpen, Copy, Users, ImagePlus, Send, Download, LogOut, Trophy, MessageCircle, RefreshCw, Settings, PartyPopper } from 'lucide-react';

type Room = {id:string; code:string; host_id:string; status:string; settings:any; round_no:number; vote_index:number};
type Meme = {id:string; player_id:string; image_url:string; storage_path:string; caption:string; skip?:boolean; waiting?:boolean; photo_owner_name?:string; creator_name?:string};
type ChatMsg = {id:string; player_id:string; player_name:string; body:string; created_at:string};
const stages:Record<string,string>={lobby:'Sala de espera',upload:'Carga de fotos',editing:'Edición de memes',voting:'Votación',results:'Resultados',finished:'Partida terminada'};

export default function App(){
 const [name,setName]=useState(''); const [code,setCode]=useState(''); const [room,setRoom]=useState<Room|null>(null); const [player,setPlayer]=useState<Player|null>(null); const [players,setPlayers]=useState<Player[]>([]); const [screen,setScreen]=useState<'home'|'room'>('home'); const [busy,setBusy]=useState(false); const [notice,setNotice]=useState(''); const [photos,setPhotos]=useState<File[]>([]); const [myMeme,setMyMeme]=useState<Meme|null>(null); const [caption,setCaption]=useState(''); const [chat,setChat]=useState<ChatMsg[]>([]); const [chatText,setChatText]=useState(''); const [currentMeme,setCurrentMeme]=useState<Meme|null>(null); const [memes,setMemes]=useState<Meme[]>([]); const [vote,setVote]=useState<number|null>(null); const [textSize,setTextSize]=useState(1); const [textY,setTextY]=useState(82); const [textColor,setTextColor]=useState('#ffffff'); const [scores,setScores]=useState<any[]>([]); const [gallery,setGallery]=useState(false);
 const isHost=!!player?.is_host;
 const mySubmitted=!!myMeme;
 const [settings,setSettings]=useState({rounds:3,edit_seconds:180,vote_seconds:45,max_players:8});
 const flash=(s:string)=>{setNotice(s);window.setTimeout(()=>setNotice(''),4500)};
 useEffect(()=>{ ensureSession().catch(e=>flash(errorText(e))); },[]);
 const refresh=async()=>{if(!supabase||!room)return; const [{data:r},{data:p}]=await Promise.all([supabase.from('rooms').select('*').eq('id',room.id).single(),supabase.from('players').select('id,name,is_host,submitted_round').eq('room_id',room.id).eq('kicked',false).order('created_at')]); if(r)setRoom(r as Room);if(p){setPlayers((p as Player[]).map(x=>({...x,submitted:(x as any).submitted_round===(r?.round_no||room.round_no)})) as Player[]);}};
 useEffect(()=>{if(!room||!supabase)return; refresh(); const ch=supabase.channel('room-'+room.id).on('postgres_changes',{event:'*',schema:'public',table:'rooms',filter:`id=eq.${room.id}`},refresh).on('postgres_changes',{event:'*',schema:'public',table:'players',filter:`room_id=eq.${room.id}`},refresh).on('postgres_changes',{event:'*',schema:'public',table:'chat_messages',filter:`room_id=eq.${room.id}`},loadChat).subscribe(); return()=>{supabase?.removeChannel(ch)};},[room?.id,room?.round_no]);
 const loadChat=async()=>{if(!supabase||!room)return; const {data}=await supabase.from('chat_messages').select('id,player_id,player_name,body,created_at').eq('room_id',room.id).eq('round_no',room.round_no).order('created_at'); if(data)setChat(data as ChatMsg[]);};
 useEffect(()=>{if(room&&room.status==='editing'&&mySubmitted)loadChat();},[room?.round_no,room?.status,mySubmitted]);
 const createRoom=async()=>{setBusy(true);try{await ensureSession();const {data,error}=await supabase!.rpc('create_room',{p_name:name.trim(),p_settings:settings});if(error)throw error;await enterRoom(data.code);}catch(e){flash(errorText(e));}finally{setBusy(false)}};
 const enterRoom=async(c=code)=>{setBusy(true);try{await ensureSession();const {data,error}=await supabase!.rpc('join_room',{p_code:c.trim().toUpperCase(),p_name:name.trim()});if(error)throw error;setRoom(data.room as Room);setPlayer(data.player as Player);setScreen('room');setCode(data.room.code);}catch(e){flash(errorText(e));}finally{setBusy(false)}};
 const updateSettings=async()=>{if(!supabase||!room)return;const {error}=await supabase.rpc('update_room_settings',{p_room_id:room.id,p_settings:settings});if(error)flash(error.message);else flash('Configuración guardada.');};
 const start=async()=>{if(!room)return;const {error}=await supabase!.rpc('start_game',{p_room_id:room.id});if(error)flash(error.message);else refresh();};
 const uploadPhotos=async()=>{if(!supabase||!room||!player)return;if(photos.length!==room.settings.rounds){flash(`Tenés que cargar exactamente ${room.settings.rounds} fotos.`);return;}setBusy(true);try{for(let i=0;i<photos.length;i++){const f=photos[i];const path=`${room.id}/${crypto.randomUUID()}.${f.name.split('.').pop()||'jpg'}`;const up=await supabase.storage.from('party-photos').upload(path,f,{upsert:false});if(up.error)throw up.error;const {error}=await supabase.rpc('register_photo',{p_room_id:room.id,p_storage_path:path,p_round_slot:i});if(error)throw error;}flash('¡Fotos cargadas!');setPhotos([]);await refresh();}catch(e){flash(errorText(e));}finally{setBusy(false)}};
 const loadMyMeme=async()=>{if(!supabase||!room||!player)return;const {data}=await supabase.from('memes').select('*').eq('room_id',room.id).eq('round_no',room.round_no).eq('player_id',player.id).maybeSingle();if(data){setMyMeme(data as Meme);setCaption(data.caption||'');}};
 useEffect(()=>{if(room&&player){setMyMeme(null);setAssigned(null);loadMyMeme();loadChat();}},[room?.round_no,room?.status,player?.id]);
 const assignedPhoto=async()=>{if(!supabase||!room||!player)return null;const {data,error}=await supabase.rpc('get_assigned_photo',{p_room_id:room.id});if(error){flash(error.message);return null;}if(data?.storage_path){const signed=await supabase.storage.from('party-photos').createSignedUrl(data.storage_path,3600);if(signed.error)throw signed.error;return {...data,image_url:signed.data.signedUrl};}return data;};
 const [assigned,setAssigned]=useState<any>(null); useEffect(()=>{if(room?.status==='editing'&&player)assignedPhoto().then(setAssigned)},[room?.status,room?.round_no,player?.id]);
 const submitMeme=async()=>{if(!supabase||!room||!player||!assigned)return;setBusy(true);try{const img=new Image();img.crossOrigin='anonymous';img.src=assigned.image_url;await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject});const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;const ctx=canvas.getContext('2d')!;ctx.drawImage(img,0,0);if(caption.trim()){const lines=caption.trim().split('\n');const fontSize=Math.max(18,Math.round(canvas.width*.042*textSize));ctx.font=`900 ${fontSize}px Arial`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';const lineHeight=fontSize*1.15;const startY=canvas.height*(textY/100)-(lines.length-1)*lineHeight/2;lines.forEach((line,i)=>{const text=line.slice(0,70);ctx.strokeStyle='#000';ctx.lineWidth=Math.max(3,fontSize*.12);ctx.strokeText(text,canvas.width/2,startY+i*lineHeight,canvas.width*.9);ctx.fillStyle=textColor;ctx.fillText(text,canvas.width/2,startY+i*lineHeight,canvas.width*.9);});}const blob:Blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('No se pudo exportar el meme.')),'image/png'));const path=`${room.id}/${room.round_no}-${crypto.randomUUID()}.png`;const up=await supabase.storage.from('party-memes').upload(path,blob,{contentType:'image/png'});if(up.error)throw up.error;const {data,error}=await supabase.rpc('submit_meme',{p_room_id:room.id,p_caption:caption,p_photo_id:assigned.photo_id,p_storage_path:path});if(error)throw error;const signed=await supabase.storage.from('party-memes').createSignedUrl(path,3600);setMyMeme({...data,image_url:signed.data?.signedUrl||'',storage_path:path} as Meme);flash('Meme entregado. ¡Ya podés usar el chat!');}catch(e){flash(errorText(e));}finally{setBusy(false)}};
 const sendChat=async()=>{if(!supabase||!room||!chatText.trim())return;const {error}=await supabase.rpc('send_chat_message',{p_room_id:room.id,p_body:chatText.trim()});if(error)flash(error.message);else{setChatText('');loadChat();}};
 const loadVoteMeme=async()=>{if(!supabase||!room)return;const {data,error}=await supabase.rpc('get_current_vote_meme',{p_room_id:room.id});if(error)flash(error.message);else if(data?.skip||data?.waiting){setCurrentMeme(data as Meme);}else if(data?.storage_path){const signed=await supabase!.storage.from('party-memes').createSignedUrl(data.storage_path,3600);setCurrentMeme({...data,image_url:signed.data?.signedUrl||''} as Meme);}else setCurrentMeme(null);};
 useEffect(()=>{if(room?.status==='voting')loadVoteMeme();},[room?.status,room?.vote_index,room?.round_no]);
 const castVote=async()=>{if(!supabase||!room||vote===null)return;const {error}=await supabase.rpc('cast_vote',{p_room_id:room.id,p_score:vote});if(error)flash(error.message);else{setVote(null);flash('Voto registrado. Esperando al resto…');refresh();}};
 const downloadMeme=async(m:Meme)=>{try{let imageUrl=m.image_url;if(!imageUrl&&m.storage_path){const signed=await supabase!.storage.from('party-memes').createSignedUrl(m.storage_path,300);if(signed.error)throw signed.error;imageUrl=signed.data.signedUrl;}const r=await fetch(imageUrl);const b=await r.blob();const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=`picho-meme-${m.id}.png`;a.click();URL.revokeObjectURL(u);}catch{flash('No se pudo descargar la imagen.');}};
 const kick=async(id:string)=>{const {error}=await supabase!.rpc('kick_player',{p_room_id:room!.id,p_player_id:id});if(error)flash(error.message);};
 const closeRoom=async()=>{const {error}=await supabase!.rpc('close_room',{p_room_id:room!.id});if(error)flash(error.message);else leave();};
 const leave=()=>{setRoom(null);setPlayer(null);setPlayers([]);setScreen('home');setMyMeme(null);setAssigned(null);setChat([]);};
 const advance=async()=>{const {error}=await supabase!.rpc('advance_stage',{p_room_id:room!.id});if(error)flash(error.message);else refresh();};
 const loadScores=async()=>{if(!room)return;const {data,error}=await supabase!.rpc('get_round_results',{p_room_id:room.id});if(error)flash(error.message);else setScores(data||[]);};
 useEffect(()=>{if(room?.status==='results'||room?.status==='finished'){loadScores();loadGallery();}},[room?.status,room?.round_no]);
 const loadGallery=async()=>{if(!supabase||!room)return;const {data}=await supabase.from('memes').select('id,player_id,storage_path,caption').eq('room_id',room.id).eq('round_no',room.round_no);if(!data)return;const rows=await Promise.all(data.map(async m=>{const signed=await supabase!.storage.from('party-memes').createSignedUrl(m.storage_path,3600);const owner=players.find(p=>p.id===m.player_id);return {...m,image_url:signed.data?.signedUrl||'',creator_name:owner?.name||'Jugador'} as Meme;}));setMemes(rows);};
 const progress=useMemo(()=>players.filter(p=>(p as any).ready).length,[players]);

 return <div className="app-shell"><header className="topbar"><div className="brand"><div className="brand-mark">PP</div><span>PICHO <b>PARTY</b></span></div><div className="top-actions">{room&&<span className="room-code">SALA {room.code}</span>}<span className="live-dot">EN LÍNEA</span></div></header>
 {notice&&<div className="toast" role="status">{notice}</div>}
 {screen==='home'?<main className="home"><section className="hero"><div className="hero-copy"><span className="eyebrow">MEMES · AMIGOS · CAOS</span><h1>La foto es cualquiera.<br/><em>El meme, no.</em></h1><p>Creá memes con tus amigos, voten en vivo y que gane el más gracioso.</p><div className="hero-sticker">😂</div></div><div className="home-panel"><div className="panel-head"><div className="mini-logo">PP</div><div><h2>Entrá a jugar</h2><p>Primero, ¿cómo te llamás?</p></div></div><input value={name} onChange={e=>setName(e.target.value)} maxLength={18} placeholder="Tu nombre"/><button className="primary full" disabled={!name.trim()||busy||!configured} onClick={createRoom}><Plus size={18}/> Crear una sala</button><div className="or"><span/>o<span/></div><label className="field-label">Código de sala</label><div className="join-row"><input value={code} onChange={e=>setCode(e.target.value.toUpperCase())} maxLength={6} placeholder="ABC123"/><button className="secondary" disabled={!name.trim()||code.length<4||busy||!configured} onClick={()=>enterRoom()}><DoorOpen size={18}/> Unirme</button></div>{!configured&&<p className="setup-warning">Falta conectar Supabase. Seguí los pasos del README para habilitar las partidas online.</p>}</div></section><section className="how"><div><span>01</span><b>Subí tus fotos</b><small>Una por ronda, desde tu galería.</small></div><div><span>02</span><b>Creá el meme</b><small>Agregá texto y hacé tu magia.</small></div><div><span>03</span><b>Voten en vivo</b><small>Ríanse y definan al ganador.</small></div></section></main>:room&&player?<main className="game"><aside className="sidebar"><div className="room-card"><span className="eyebrow">CÓDIGO PARA INVITAR</span><div className="big-code">{room.code}<button title="Copiar código" onClick={()=>navigator.clipboard.writeText(room.code)}><Copy size={17}/></button></div><small>Compartilo con tus amigos</small></div><div className="players-card"><div className="section-title"><Users size={18}/> Jugadores <b>{players.length}/{room.settings.max_players}</b></div>{players.map(p=><div className="player-row" key={p.id}><div className="avatar">{p.name.slice(0,1).toUpperCase()}</div><span>{p.name}{p.id===player.id?' (vos)':''}</span>{p.is_host&&<Crown size={15} className="gold"/>}{isHost&&!p.is_host&&room.status==='lobby'&&<button className="icon-btn" onClick={()=>kick(p.id)} title="Expulsar"><LogOut size={14}/></button>}</div>)}</div><button className="ghost full" onClick={leave}><LogOut size={16}/> Salir de la sala</button></aside>
 <section className="stage"><div className="stage-heading"><div><span className="eyebrow">{room.status==='lobby'?'ANTES DE EMPEZAR':`RONDA ${room.round_no} DE ${room.settings.rounds}`}</span><h1>{stages[room.status]||'Picho Party'}</h1></div><span className="stage-pill">{room.status.toUpperCase()}</span></div>
 {room.status==='lobby'&&<div className="stage-content"><div className="welcome-box"><PartyPopper size={34}/><h2>La sala está lista.</h2><p>Esperen a que estén todos. El anfitrión puede ajustar las reglas e iniciar la partida.</p></div>{isHost&&<div className="settings-box"><h3><Settings size={18}/> Configuración</h3><div className="settings-grid"><label>Rondas<input type="number" min="1" max="10" value={settings.rounds} onChange={e=>setSettings({...settings,rounds:+e.target.value})}/></label><label>Tiempo para editar (seg.)<input type="number" min="30" max="900" value={settings.edit_seconds} onChange={e=>setSettings({...settings,edit_seconds:+e.target.value})}/></label><label>Tiempo para votar (seg.)<input type="number" min="15" max="180" value={settings.vote_seconds} onChange={e=>setSettings({...settings,vote_seconds:+e.target.value})}/></label><label>Máximo de jugadores<input type="number" min="2" max="16" value={settings.max_players} onChange={e=>setSettings({...settings,max_players:+e.target.value})}/></label></div><button className="secondary" onClick={updateSettings}>Guardar reglas</button><button className="primary" disabled={players.length<2||busy} onClick={start}>Iniciar partida <PartyPopper size={17}/></button></div>}</div>}
 {room.status==='upload'&&<div className="stage-content"><div className="welcome-box"><ImagePlus size={34}/><h2>Subí tus fotografías</h2><p>Elegí exactamente {room.settings.rounds} fotos. Se repartirán al azar y nadie recibirá una foto propia.</p></div><label className="upload-zone"><ImagePlus size={30}/><b>Elegir fotos de la galería</b><small>Seleccionadas: {photos.length}/{room.settings.rounds}</small><input type="file" accept="image/*" multiple onChange={e=>setPhotos(Array.from(e.target.files||[]).slice(0,room.settings.rounds))}/></label><div className="photo-previews">{photos.map((f,i)=><img key={i} src={URL.createObjectURL(f)} alt={`Foto ${i+1}`}/>)}</div><button className="primary" disabled={photos.length!==room.settings.rounds||busy} onClick={uploadPhotos}>Subir {photos.length} fotos <Send size={16}/></button><p className="muted">La partida empieza cuando todos hayan completado la carga.</p></div>}
 {room.status === 'editing' && (
    <div className="stage-content edit-layout">
      <div className="editor-card">
        <div className="editor-meta">
          {assigned?.photo_owner_name ? `Foto de: ${assigned.photo_owner_name}` : 'Tu fotografía asignada'}
        </div>
        <div className="editor-workspace">
          {assigned?.image_url ? (
            <div className="meme-canvas">
              <img src={assigned.image_url} alt="Foto asignada" />
              <textarea
                value={caption}
                onChange={e => setCaption(e.target.value)}
                placeholder="Escribí el texto de tu meme…"
                maxLength={220}
                style={{
                  top: `${textY}%`,
                  bottom: 'auto',
                  transform: 'translateY(-50%)',
                  height: `max(40px, ${Math.max(1, caption.split('\n').length) * 5 * textSize}cqw)`,
                  fontSize: `clamp(14px, ${4.2 * textSize}cqw, 72px)`,
                  lineHeight: 1.15,
                  resize: 'none',
                  background: 'transparent',
                  border: '1px dashed #ffffffaa',
                  color: textColor,
                  WebkitTextStroke: '1px #000',
                  textShadow: '1px 2px 2px #000'
                }}
              />
            </div>
          ) : (
            <div className="waiting">Esperando la foto asignada…</div>
          )}
          <div className="editor-controls">
            <label>
              Tamaño del texto
              <input type="range" min="0.6" max="1.8" step="0.1" value={textSize} onChange={e => setTextSize(+e.target.value)} />
            </label>
            <label>
              Posición vertical
              <input type="range" min="15" max="90" value={textY} onChange={e => setTextY(+e.target.value)} />
            </label>
            <div className="color-picker">
              <span>Color del texto</span>
              <div className="color-options">
                {[
                  {value:'#ffffff',name:'Blanco'},
                  {value:'#ffd84d',name:'Amarillo'},
                  {value:'#ff5b65',name:'Rojo'},
                  {value:'#55d6ff',name:'Celeste'},
                  {value:'#62df91',name:'Verde'},
                  {value:'#222222',name:'Negro'}
                ].map(c => (
                  <button
                    type="button"
                    key={c.value}
                    title={c.name}
                    aria-label={c.name}
                    className={textColor === c.value ? 'active' : ''}
                    style={{background:c.value}}
                    onClick={() => setTextColor(c.value)}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
        <button className="primary full" disabled={!assigned || busy || mySubmitted} onClick={submitMeme}>
          {mySubmitted ? 'Meme entregado' : 'Entregar meme'} <Send size={16} />
        </button>
      </div>
      <div className="progress-card">
        <h3>Estado de la ronda</h3>
        <p>{players.filter(p => (p as any).submitted).length} de {players.length} memes entregados</p>
        {players.map(p => (
          <div className="progress-row" key={p.id}>
            <span>{p.name}</span>
            <b>{(p as any).submitted ? 'Listo' : 'Editando'}</b>
          </div>
        ))}
      </div>
      {mySubmitted && (
        <div className="chat-card">
          <h3><MessageCircle size={18} /> Chat de la ronda</h3>
          <div className="chat-list">
            {chat.map(m => <p key={m.id}><b>{m.player_name}:</b> {m.body}</p>)}
          </div>
          <div className="chat-send">
            <input value={chatText} onChange={e => setChatText(e.target.value)} placeholder="Escribí algo…" maxLength={500} />
            <button onClick={sendChat}><Send size={16} /></button>
          </div>
        </div>
      )}
    </div>
  )}{room.status==='voting'&&<div className="stage-content vote-layout">{currentMeme?.skip?<div className="welcome-box"><Trophy size={34}/><h2>Este meme es tuyo</h2><p>La votación es anónima. Esperá a que los demás lo califiquen para pasar al siguiente.</p></div>:currentMeme?.waiting?<div className="welcome-box"><Trophy size={34}/><h2>Voto registrado</h2><p>Esperando a que todos califiquen este meme. El siguiente aparecerá automáticamente.</p></div>:currentMeme?<><div className="vote-card"><div className="vote-anon">MEME ANÓNIMO · {room.vote_index+1}</div><div className="vote-image"><img src={currentMeme.image_url} alt="Meme para votar"/></div><button className="download" onClick={()=>downloadMeme(currentMeme)}><Download size={17}/> Descargar meme</button></div><div className="vote-options"><h3>¿Cuántos puntos merece?</h3><div className="score-grid">{points.map((p,i)=><button key={p} className={vote===p?'selected':''} onClick={()=>setVote(p)}><b>{p>0?`+${p}`:p}</b><small>{labels[i]}</small></button>)}</div><button className="primary full" disabled={vote===null} onClick={castVote}>Confirmar voto</button></div></>:<div className="welcome-box"><Trophy size={34}/><h2>¡Votación completada!</h2><p>Esperando a que el anfitrión avance.</p>{isHost&&<button className="primary" onClick={advance}>Ver resultados</button>}</div>}</div>}
 {(room.status==='results'||room.status==='finished')&&<div className="stage-content"><div className="welcome-box"><Trophy size={38}/><h2>{room.status==='finished'?'¡Partida terminada!':'Resultados de la ronda'}</h2><p>Así va la clasificación de Picho Party.</p></div><div className="scoreboard">{scores.map((s,i)=><div className="score-row" key={s.player_id}><span className="rank">{i+1}</span><b>{s.player_name}</b><strong>{s.total_points} pts</strong></div>)}</div><button className="secondary" onClick={()=>setGallery(!gallery)}> {gallery?'Ocultar galería':'Ver galería de memes'}</button>{gallery&&<div className="gallery">{memes.map(m=><div><img src={m.image_url}/><b>{m.creator_name}</b><button onClick={()=>downloadMeme(m)}><Download size={14}/> Descargar</button></div>)}</div>}{isHost&&room.status!=='finished'&&<button className="primary" onClick={advance}>Siguiente ronda <PartyPopper size={16}/></button>}</div>}
 </section></main>:null}
 <footer>© 2026 Picho Party · Hecho para compartir risas.</footer></div>
}
