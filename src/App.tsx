import { useState } from 'react'
import { Camera, Crown, Gamepad2, ImagePlus, LockKeyhole, Plus, Users } from 'lucide-react'

type Screen = 'home' | 'create' | 'join'

function App() {
  const [screen, setScreen] = useState<Screen>('home')
  const [name, setName] = useState('')
  const [roomCode, setRoomCode] = useState('')
  const [notice, setNotice] = useState('')

  function createRoom() {
    if (!name.trim()) { setNotice('Primero escribí tu nombre.'); return }
    setNotice('La interfaz está lista. Para crear salas online reales, falta conectar Supabase.')
  }
  function joinRoom() {
    if (!name.trim() || roomCode.trim().length < 4) { setNotice('Completá tu nombre y un código válido.'); return }
    setNotice('La interfaz está lista. Para entrar a salas online reales, falta conectar Supabase.')
  }

  return <main className="page">
    <header className="topbar"><div className="mini-logo">PP</div><span>PICHO PARTY</span><span className="top-tag">BETA DE DESARROLLO</span></header>
    <section className="hero">
      <div className="spark s1">✦</div><div className="spark s2">✳</div>
      <div className="eyebrow"><Gamepad2 size={15}/> EL JUEGO DE MEMES CON AMIGOS</div>
      <div className="brand-mark"><span>P</span><span>P</span></div>
      <h1>Que gane el<br/><em>mejor meme.</em></h1>
      <p className="intro">Subí fotos, inventá memes y descubrí quién tiene el humor más absurdo.</p>
      <div className="panel">
        <label className="field-label" htmlFor="player">TU NOMBRE</label>
        <input id="player" value={name} onChange={e=>setName(e.target.value)} placeholder="¿Cómo te llamás?" maxLength={18}/>
        {screen === 'home' ? <div className="actions">
          <button className="primary" onClick={()=>{setScreen('create');setNotice('')}}><Plus size={19}/> Crear una sala</button>
          <button className="secondary" onClick={()=>{setScreen('join');setNotice('')}}><Users size={19}/> Unirme a una sala</button>
        </div> : <>
          {screen === 'join' && <><label className="field-label code-label" htmlFor="code">CÓDIGO DE SALA</label><input id="code" value={roomCode} onChange={e=>setRoomCode(e.target.value.toUpperCase())} placeholder="Ej. PICH42" maxLength={8}/></>}
          <button className="primary full" onClick={screen==='create'?createRoom:joinRoom}>{screen==='create'?<><Plus size={18}/> Crear sala</>:<><Users size={18}/> Entrar a la sala</>}</button>
          <button className="back" onClick={()=>{setScreen('home');setNotice('')}}>← Volver</button>
        </>}
        {notice && <div className="notice">{notice}</div>}
      </div>
      <div className="features"><div><Camera/><b>Subí tus fotos</b><small>Una por ronda</small></div><div><ImagePlus/><b>Creá memes</b><small>Tu creatividad manda</small></div><div><Crown/><b>Votá y ganá</b><small>Que empiece el caos</small></div></div>
    </section>
    <footer><span><LockKeyhole size={13}/> Salas privadas por código</span><span>Hecho para jugar entre amigos</span></footer>
  </main>
}
export default App
