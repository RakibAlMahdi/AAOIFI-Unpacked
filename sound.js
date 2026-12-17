let context,muted=false
try{muted=localStorage.aaoifiMute==='1'}catch{}
const cues={
 start:['Welcome & lecture title','Windows Logon Sound','Windows Startup'],
 tap:['Navigation','Windows Navigation Start','Windows Menu Command'],
 open:['Play button','Media Center Startup'],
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
  const data=new Uint8Array(await (await fetch('audio.bin?v=9')).arrayBuffer())
  const pack=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},key,data.slice(12))
  const view=new DataView(pack)
  let offset=0
  await Promise.all(['start','tap','open','close','save','done','shutdown'].map(async id=>{
   const size=view.getUint32(offset,true)
   offset+=4
   const bytes=pack.slice(offset,offset+size)
   offset+=size
   if(id==='start'){
    startup.src=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}))
    startWelcome()
   }
   defaults[id]=await audio().decodeAudioData(bytes)
  }))
 }catch{ /* Navigation still works with built-in cues when audio is unavailable. */ }
}
function primeAudio(){
 if(!muted)try{audio().resume().catch(()=>{})}catch{}
}
// Use the media player's play promise to detect iOS autoplay restrictions.
const startup=new Audio()
const playWelcome=document.querySelector('#playWelcome')
let welcomeTimeout, opening=false, attempt=0, backgrounded=false
function stopWelcome(){
 clearTimeout(welcomeTimeout)
 attempt++
 opening=false
 playWelcome.hidden=true
 startup.pause()
}
function tryWelcome(){
 if(!opening||muted||document.hidden||!startup.src)return
 const id=++attempt
 const showButton=()=>{
  if(id!==attempt||!opening||!playWelcome.hidden)return
  playWelcome.hidden=false
  welcomeTimeout=setTimeout(stopWelcome,10000)
 }
 // Some WebKit versions leave play() pending until a user gesture.
 const timer=setTimeout(showButton,1200)
 startup.play().then(()=>{
  if(id!==attempt)return
  clearTimeout(welcomeTimeout)
  opening=false
  playWelcome.hidden=true
 }).catch(showButton).finally(()=>clearTimeout(timer))
}
function startWelcome(){
 if(muted||!startup.src||document.querySelector('dialog iframe'))return
 stopWelcome()
 opening=true
 startup.currentTime=0
 tryWelcome()
}
function background(){
 if(document.querySelector('#desktop').hidden)return
 backgrounded=true
 fadeOut()
 stopWelcome()
}
function foreground(){
 if(document.hidden||!backgrounded)return
 backgrounded=false
 startWelcome()
}
function installed(){
 return navigator.standalone||matchMedia('(display-mode: standalone)').matches
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  if(installed())background()
 }else if(backgrounded)foreground()
 else if(opening)tryWelcome()
})
window.addEventListener('pagehide',background)
window.addEventListener('pageshow',foreground)
for(const event of ['click','keydown']){
 document.addEventListener(event,e=>{
  if(!opening||e.target.closest?.('#speaker,[data-open],[data-cue]'))return
  tryWelcome()
 },true)
}
// Only one lecture cue may be active, even when the encrypted pack loads late.
let playing,sequence=0
function fadeOut(){
 sequence++
 if(!playing)return
 const {source,gain}=playing
 playing=null
 const now=source.context.currentTime
 gain.cancelScheduledValues(now)
 gain.setTargetAtTime(0,now,.005)
 source.stop(now+.03)
}
function lectureCue(name){
 stopWelcome()
 fadeOut()
 if(muted)return
 primeAudio()
 const ticket=sequence
 function play(){
  if(ticket!==sequence||muted||document.hidden||!defaults[name])return
  playBuffer(defaults[name],name==='open'?.48:.82)
 }
 if(defaults[name])play()
 else themeReady.then(play)
}
function playBuffer(clip,level){
 const ac=audio(),source=ac.createBufferSource(),vol=ac.createGain()
 const now=ac.currentTime,end=now+clip.duration
 source.buffer=clip
 const gain=vol.gain
 gain.setValueAtTime(0,now)
 gain.linearRampToValueAtTime(level,now+Math.min(.006,clip.duration/4))
 gain.setValueAtTime(level,end-Math.min(.025,clip.duration/3))
 gain.linearRampToValueAtTime(0,end)
 source.connect(vol).connect(ac.destination)
 source.onended=()=>{if(playing?.source===source)playing=null}
 playing={source,gain}
 source.start()
}
function sound(name){
 if(muted)return
 try{
 const ac=audio()
 ac.resume()
 if(name==='shutdown'||name==='start'||name==='open')stopWelcome()
 fadeOut()
 const clip=clips[selected(name)]||defaults[name]
 if(clip){
  playBuffer(clip,name==='tap'?.38:name==='open'?.48:.72)
  return
 }
 if(name==='open'||name==='shutdown')return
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
  panel.querySelector('.previews').innerHTML=Object.entries(cues).map(([id,[title,primary]])=>`<button class="pill" data-cue="${id}">${title}<span class="meta">${selected(id)||(defaults[id]?(id==='start'?'startup.mp3':id==='open'?'media-center-startup.mp3':primary+'.wav'):'Built-in')}</span></button>`).join('')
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
speaker.onclick=()=>{muted=!muted;try{localStorage.aaoifiMute=muted?'1':'0'}catch{}volume();if(muted){stopWelcome();fadeOut()}else startWelcome()}

document.addEventListener('click',e=>{
 const b=e.target.closest('button,a')
 if(!b||b.hasAttribute('data-close')||b===speaker||b===playWelcome||b.closest('#sounds'))return
 if(b.closest('#gate'))return
 const d=b.dataset
 if('open'in d){
  lectureCue(b.matches('.play,.cta')?'open':'start')
  return
 }
 sound('done'in d?'done':'save'in d?'save':'tap')
})
