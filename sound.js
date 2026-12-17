let context,muted=false
try{muted=localStorage.aaoifiMute==='1'}catch{}
const cues={
 start:['Welcome','Windows Logon Sound','Windows Startup'],
 tap:['Navigation','Windows Navigation Start','Windows Menu Command'],
 open:['Open lecture','Windows Restore','Windows Navigation Start'],
 close:['Close menu','Windows Minimize'],
 shutdown:['Close lecture','Windows Shutdown'],
 save:['Bookmark','Windows Ding','ding'],
 done:['Complete','Windows Notify','Windows Balloon','notify']
}
const wanted=new Set(Object.values(cues).flatMap(([, ...names])=>names.map(n=>n.toLowerCase()+'.wav')))
const audio=()=>context??=new (window.AudioContext||window.webkitAudioContext)()
let clips={},files={}
const selected=name=>cues[name].slice(1).map(n=>n.toLowerCase()+'.wav').find(n=>clips[n])
const defaults={}
let themeReady=Promise.resolve()
async function loadTheme(key){
 try{
  const data=new Uint8Array(await (await fetch('audio.bin?v=6')).arrayBuffer())
  const pack=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},key,data.slice(12))
  const view=new DataView(pack)
  let offset=0
  await Promise.all(['start','tap','open','close','save','done','shutdown'].map(async id=>{
   const size=view.getUint32(offset,true)
   offset+=4
   const bytes=pack.slice(offset,offset+size)
   offset+=size
   defaults[id]=await audio().decodeAudioData(bytes)
  }))
 }catch{ /* Navigation still works with built-in cues when audio is unavailable. */ }
}
function primeAudio(){
 if(!muted)try{audio().resume().catch(()=>{})}catch{}
}
let welcomeSource,opening=true
function welcome(){
 if(!opening||muted||!defaults.start||document.hidden)return
 const ac=audio()
 if(ac.state!=='running'){
  primeAudio()
  return
 }
 opening=false
 welcomeSource=ac.createBufferSource()
 welcomeSource.buffer=defaults.start
 const gain=ac.createGain()
 gain.gain.value=.72
 welcomeSource.connect(gain).connect(ac.destination)
 welcomeSource.start()
}
function startWelcome(){
 if(muted){opening=false;return}
 const ac=audio()
 ac.addEventListener('statechange',()=>{if(ac.state==='running')welcome()})
 document.addEventListener('visibilitychange',welcome)
 welcome()
}
// Resume synchronously during an iOS gesture, even if the audio is still loading.
for(const event of ['click','touchend','keydown']){
 document.addEventListener(event,e=>{
  if(!opening||e.target.closest?.('#speaker'))return
  primeAudio()
  welcome()
 },true)
}
function sound(name){
 if(muted)return
 try{
 const ac=audio()
 ac.resume()
 if(name==='shutdown')welcomeSource?.stop()
 const clip=clips[selected(name)]||defaults[name]
 if(clip){
  const source=ac.createBufferSource(),vol=ac.createGain()
  source.buffer=clip;vol.gain.value=name==='tap'?.38:.72
  source.connect(vol).connect(ac.destination);source.start()
  return
 }
 // Short mechanical clicks for navigation, with a soft resonant tail.
 if(name==='tap'||name==='open'||name==='close'){
  const length=name==='tap'?.028:.075
  const buf=ac.createBuffer(1,Math.floor(ac.sampleRate*length),ac.sampleRate)
  const data=buf.getChannelData(0)
  for(let i=0;i<data.length;i++){
   const t=i/ac.sampleRate, f=name==='close'?760:1230
   data[i]=(.08*Math.sin(6.283*f*t)+.05*Math.sin(6.283*f*1.54*t)+.09*(Math.random()-.5))*Math.exp(-7*t/length)
  }
  const src=ac.createBufferSource();src.buffer=buf;src.connect(ac.destination);src.start()
  return
 }
 const melody={start:[392,587.33,739.99,880],save:[1046.5],done:[659.25,987.77]}[name]
 melody.forEach((hz,i)=>{
 const at=ac.currentTime+[0,.17,.24,.48][i], length=name==='start'?2.1:name==='save'?.36:1
 for(const [partial,level] of [[1,.057],[1.003,.021],[2.002,.012],[3.01,.004]]){
 const o=ac.createOscillator(),g=ac.createGain()
 o.frequency.value=hz*partial
 g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(level,at+(name==='start'?.065:.008));g.gain.exponentialRampToValueAtTime(.00001,at+length)
 o.connect(g).connect(ac.destination);o.start(at);o.stop(at+length+.01)
 }
 })
 }catch{}
}
async function loadClips(){
 const stored=await deviceStore('read','sounds').catch(()=>null)
 if(!stored)return
 for(const [name,bytes] of Object.entries(stored)){
  try{
   if(!wanted.has(name))continue
   clips[name]=await audio().decodeAudioData(bytes.slice(0))
   files[name]=bytes
  }catch{}
 }
}
function soundPanel(){
 const panel=document.querySelector('#sounds')
 panel.innerHTML=`<p>Tap a sound to preview it. You can override the Windows 7 sounds with matching WAV files on this device.</p>
 <input type="file" multiple accept=".wav,audio/wav" aria-label="Import Windows 7 WAV files">
 <div role="status"></div><div class="previews"></div>
 <button class="pill" id="resetSounds">Remove imported sounds</button>`
 const status=panel.querySelector('[role=status]')
 function update(){
  panel.querySelector('.previews').innerHTML=Object.entries(cues).map(([id,[title,primary]])=>`<button class="pill" data-cue="${id}">${title}<span class="meta">${selected(id)||(defaults[id]?(id==='start'?'startup.mp3':primary+'.wav'):'Built-in')}</span></button>`).join('')
  panel.querySelector('#resetSounds').hidden=!Object.keys(files).length
 }
 update()
 Promise.all([themeReady,soundsReady]).then(update)
 panel.onclick=e=>{
  const b=e.target.closest('[data-cue]')
  if(!b)return
  status.textContent=muted?'Turn on sounds with the speaker button to preview.':''
  sound(b.dataset.cue)
 }
 panel.querySelector('input').onchange=async e=>{
  const input=e.target
  input.disabled=true
  try{
   await soundsReady
   let count=0
   const next={...files},decoded={...clips}
   for(const file of input.files){
    const name=file.name.toLowerCase()
    if(!wanted.has(name)||file.size>4000000)continue
    try{
     const bytes=await file.arrayBuffer()
     const buffer=await audio().decodeAudioData(bytes.slice(0))
     if(buffer.duration>15)continue
     decoded[name]=buffer;next[name]=bytes;count++
    }catch{}
   }
   if(!count){status.textContent='No matching WAV files found. Check the names below.';return}
   await deviceStore('save','sounds',next)
   files=next;clips=decoded;update()
   status.textContent='Saved '+count+' sound'+(count===1?'':'s')+' on this device.'
  }catch{status.textContent='Could not save the files. Check browser storage.'}
  finally{input.disabled=false;input.value=''}
 }
 panel.querySelector('#resetSounds').onclick=async()=>{
  try{await deviceStore('clear','sounds');files={};clips={};update();status.textContent='Default sounds restored.'}
  catch{status.textContent='Could not remove saved sounds.'}
 }
}
const soundsReady=new Promise(resolve=>window.addEventListener('DOMContentLoaded',()=>resolve(loadClips())))
const speaker=document.querySelector('#speaker')
function volume(){speaker.title=muted?'Enable sounds':'Mute sounds';speaker.setAttribute('aria-label',speaker.title);speaker.innerHTML='<svg viewBox="0 0 24 24"><path d="M3 9H7L12 5V19L7 15H3Z '+(muted?'M16 9L22 15M22 9L16 15':'M16 8Q20 12 16 16M19 5Q26 12 19 19')+'"/></svg>'}
volume()
speaker.onclick=()=>{muted=!muted;try{localStorage.aaoifiMute=muted?'1':'0'}catch{}volume();if(muted){opening=false;welcomeSource?.stop()}else sound('tap')}

document.addEventListener('click',e=>{
 const b=e.target.closest('button,a')
 if(!b||b.hasAttribute('data-close')||b===speaker||b.closest('#sounds'))return
 if(b.closest('#gate'))return
 const d=b.dataset
 sound('done'in d?'done':'save'in d?'save':'open'in d?'open':'tap')
})
