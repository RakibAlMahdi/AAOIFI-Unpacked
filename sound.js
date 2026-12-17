let context,muted=false
try{muted=localStorage.aaoifiMute==='1'}catch{}
function sound(name){
 if(muted)return
 try{
 const ac=context??=new (window.AudioContext||window.webkitAudioContext)()
 ac.resume()
 const melody={start:[523,784,988,1175],open:[659,988],close:[784,523],save:[880,1319],done:[523,659,784,1047],tap:[740]}[name]
 melody.forEach((hz,i)=>{
 const at=ac.currentTime+.095*i, length=melody.length>2?1.1:name==='tap'?.14:.5
 for(const [partial,level] of [[1,.075],[2.002,.012],[3.01,.004]]){
 const o=ac.createOscillator(),g=ac.createGain()
 o.frequency.value=hz*partial
 g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(level,at+.012);g.gain.exponentialRampToValueAtTime(.00001,at+length)
 o.connect(g).connect(ac.destination);o.start(at);o.stop(at+length+.01)
 }
 })
 }catch{}
}
const speaker=document.querySelector('#speaker')
function volume(){speaker.title=muted?'Enable sounds':'Mute sounds';speaker.setAttribute('aria-label',speaker.title);speaker.innerHTML='<svg viewBox="0 0 24 24"><path d="M3 9H7L12 5V19L7 15H3Z '+(muted?'M16 9L22 15M22 9L16 15':'M16 8Q20 12 16 16M19 5Q26 12 19 19')+'"/></svg>'}
volume()
speaker.onclick=()=>{muted=!muted;try{localStorage.aaoifiMute=muted?'1':'0'}catch{}volume();sound('start')}
let first=true
document.addEventListener('click',e=>{
 const b=e.target.closest('button,a')
 if(!b||b===speaker||b.closest('#gate'))return
 const d=b.dataset
 sound('done'in d?'done':'save'in d?'save':'close'in d?'close':first?'start':'open'in d?'open':'tap')
 first=false
})
