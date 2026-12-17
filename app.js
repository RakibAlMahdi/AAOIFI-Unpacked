const $=s=>document.querySelector(s), modal=$('dialog'), input=$('input[type=search]')
const icons={play:'M6 4L20 12 6 20Z',book:'M6 3H18V21L12 17 6 21Z',pdf:'M5 2H14L19 7V22H5ZM14 2V8H19M9 12H15M9 16H15',list:'M3 4V20M8 4V20M13 4L20 20',search:'M18 10A8 8 0 1 1 2 10A8 8 0 1 1 18 10M16 16L22 22',info:'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 11V17M12 7V7.5',close:'M6 6L18 18M18 6L6 18',check:'M4 12L10 18L20 6'}
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]}"/></svg>`
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;')
let state={saved:[],done:[]},tab=0,filter=0
try{Object.assign(state,JSON.parse(localStorage.aaoifiStudy||'{}'))}catch{}
function persist(){try{localStorage.aaoifiStudy=JSON.stringify(state)}catch{$('.progress').textContent='Progress available this session only'}}
const tabs=['Lectures','PDFs','Saved'], filters=['All','Unfinished','Completed']
const standard=l=>l.ss?'Standard'+(l.ss.includes(' ')?'s ':' ')+l.ss.split(' ').join(', '):' '
const drive=id=>'https://drive.google.com/file/d/'+id
const related=[96,127,128,130,131,110,106,104,102,87,69,70,71,72,59,60,47,36,39,37,40,42,31,141]
const notes={7:'The employment slides say Lesson 6. The lecture on Standard 34 starts here.',8:'The employment slides are shared with Lesson 7.',15:'The Tawarruq slides say Lesson 14. The video covers Standard 30 in Lesson 15.',16:'The slides say Lesson 15 and Standard 8. The topic and study plan place Hawalah under Standard 7.',19:'The slides say Lesson 17, but their heading confirms Standard 11, Istisna.',32:'No dedicated screening PDF was found. These are suggested readings.',34:'The Agency file says Standard 24. Its title page confirms Standard 23.'}
function matching(k){return lessons.filter(l=>l.ids.includes(+k))}
function doc(k,l){
 const [name,id]=docs[k], links=matching(k)
 const label=l?(l.num===32||related.includes(+k)?'Related reading':'Lecture material'):links.length?'Lesson '+links.map(x=>x.num===31?'31 · both parts':x.num).filter((x,i,a)=>a.indexOf(x)===i).join(', '):'Course resource'
 return `<div class="doc"><a class="open" target="_blank" rel="noopener" href="${drive(id)}/view?hl=en"><span class="tile">${icon('pdf')}</span><span dir="auto">${esc(name.replaceAll('_',' '))}<span class="meta">${label}</span></span></a></div>`
}
function render(){
 $('nav').innerHTML=tabs.map((t,i)=>`<button data-tab="${i}" class="${i===tab?'on':''}">${icon(['list','pdf','book'][i])}${t}</button>`).join('')
 const i=state.last??0,l=lessons[i],n=state.done.length
 $('.hero').innerHTML=`<div class="eyebrow">${state.last==null?'START HERE':'LAST OPENED'} &nbsp; / &nbsp; LESSON ${l.num}</div><h1>${l.title}</h1><div class="line"><button class="cta" data-open="${i}">${icon('play')}${state.last==null?'Start lecture':'Open lecture'}</button><div class="row progress"><div class="track"><div style="width:${n/60*100}%"></div></div>${n} of 60 complete</div></div>`
 $('#filters').innerHTML=tab===0?filters.map((f,i)=>`<button class="pill ${filter===i?'active':''}" data-filter="${i}">${f}</button>`).join(''):''
 input.placeholder=tab===1?'Search PDFs or lessons':'Search lessons or standards'
 list()
}
function list(){
 let q=input.value.trim().toLowerCase(), rows=[]
 const test=l=>('lesson '+l.num+' '+l.title+' '+standard(l)+' '+l.ss.split(' ').map(x=>'standard '+x+' ss'+x).join(' ')).toLowerCase().includes(q)
 if(tab===1){
 for(const k of Object.keys(docs).reverse())if(docs[k][0].replaceAll('_',' ').toLowerCase().includes(q)||matching(k).some(test))rows.push(doc(k))
 }else lessons.forEach((l,i)=>{
 const saved=state.saved.includes(i), done=state.done.includes(i)
 if(!test(l)||(tab===2&&!saved)||(tab===0&&filter&&done!==(filter===2)))return
 rows.push(`<div class="row item"><button class="open" data-open="${i}"><span class="tile">${done?icon('check'):String(l.num).padStart(2,'0')}</span><span><strong>${l.title}</strong><span class="meta">${done?'Completed · ':''}${l.ss?standard(l)+' · ':''}${l.ids.length} PDF${l.ids.length===1?'':'s'}</span></span></button><button class="book ${saved?'saved':''}" aria-label="Save ${l.title}" aria-pressed="${saved}" data-save="${i}">${icon('book')}</button><button class="play" aria-label="Watch ${l.title}" data-open="${i}">${icon('play')}</button></div>`)
 })
 $('main h2').innerHTML=tabs[tab]+' <span class="count">'+rows.length+'</span>'
 $('.list').innerHTML=rows.join('')||'<p class="empty">'+(tab===2&&!q?'Tap a bookmark beside a lecture to save it here.':'No matches. Try another search or filter.')+'</p>'
}
const close='<button aria-label="Close" data-close>'+icon('close')+'</button>'
function openLesson(i){
 const l=lessons[i]
 state.last=i;render();persist()
 modal.innerHTML=`<div class="line"><strong>Lesson ${l.num} ${l.ss?' · '+standard(l):''}</strong>${close}</div><h2>${l.title}</h2><div class="player"><div class="videoFrame"><iframe title="Drive video" src="${drive(l.id)}/preview?hl=en" allow="fullscreen; autoplay; picture-in-picture" allowfullscreen webkitallowfullscreen></iframe></div><div class="playerTools"><button class="pill active" id="expand" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15"/></svg><span>Full screen</span></button><a href="${drive(l.id)}/preview?hl=en" target="_blank" rel="noopener" class="standalone">Standalone player</a></div><div class="videoBar"><span>Pause first to change quality or speed.</span><button class="pill" id="windowMode" aria-label="Return to window"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3V9H3M21 9H15V3M15 21V15H21M3 15H9V21"/></svg>Window</button></div></div><p class="qualityHelp">Pause the video first to keep the controls open. Choose Settings → Quality or Playback speed, then resume.</p><div class="line"><a href="${drive(l.id)}/view?hl=en" target="_blank" rel="noopener">Open in Drive</a><button class="pill" data-done="${i}"></button></div><h3>Lecture PDFs</h3>${notes[l.num]?'<p>'+notes[l.num]+'</p>':''}${l.ids.map(k=>doc(k,l)).join('')}${i<59?'<button class="pill active" data-open="'+(i+1)+'">Next lecture · '+lessons[i+1].title+'</button>':''}`
 setupPlayer()
 updateDone(i);modal.showModal();modal.scrollTop=0
}
// Keep the same Drive iframe mounted so resizing never restarts playback.
const fullscreenElement=()=>document.fullscreenElement||document.webkitFullscreenElement
function setExpanded(on){
 modal.classList.toggle('expanded',on)
 const button=modal.querySelector('#expand')
 if(!button)return
 button.setAttribute('aria-pressed',String(on))
 button.querySelector('span').textContent=on?'Exit full screen':'Full screen'
 if(on)modal.scrollTop=0
 else if(modal.open)button.focus({preventScroll:true})
}
async function exitPlayer(){
 if(fullscreenElement()===modal.querySelector('.player')){
  const exit=document.exitFullscreen||document.webkitExitFullscreen
  if(exit){
   try{await exit.call(document)}catch{ /* Restore the inline layout below. */ }
  }
 }
 setExpanded(false)
}
// Give Drive the same control space as a landscape tablet. Only the
// outer frame scales. Scrolling and showing PDFs must not resize Drive.
let frameObserver
function setupPlayer(){
 frameObserver?.disconnect()
 const player=modal.querySelector('.player')
 const frame=player.querySelector('.videoFrame')
 const video=frame.querySelector('iframe')
 let lastWidth=0
 function fit(){
  const width=frame.clientWidth
  if(!width||modal.classList.contains('expanded'))return
  if(width===lastWidth)return
  lastWidth=width
  if(width<600){
   frame.style.removeProperty('height')
   video.removeAttribute('style')
   return
  }
  const longSide=Math.max(innerWidth,innerHeight)
  const shortSide=Math.min(innerWidth,innerHeight)
  const baseWidth=Math.max(width,Math.min(Math.max(1024,longSide),Math.floor(width*1.5)))
  const h=Math.max(720,Math.min(shortSide,Math.round(baseWidth*.75)))
  // Leave room for the lecture heading and buttons in landscape.
  const w=Math.max(baseWidth,Math.ceil(width*h/Math.max(480,innerHeight*.68)))
  const scale=width/w
  frame.style.height=Math.round(h*scale)+'px'
  video.style.width=w+'px'
  video.style.height=h+'px'
  video.style.transform='scale('+scale+')'
 }
 frameObserver=new ResizeObserver(fit)
 frameObserver.observe(frame)
 player.querySelector('#windowMode').onclick=exitPlayer
 player.querySelector('#expand').onclick=async()=>{
  if(modal.classList.contains('expanded'))return exitPlayer()
  setExpanded(true)
  const request=player.requestFullscreen||player.webkitRequestFullscreen
  // In iPad Home Screen mode the viewport layout also works without the API.
  if(request && !navigator.standalone){
   try{await request.call(player)}catch{ /* Keep the viewport layout. */ }
  }
 }
}
function syncPlayer(){
 if(!fullscreenElement()&&modal.classList.contains('expanded'))setExpanded(false)
}
document.addEventListener('fullscreenchange',syncPlayer)
document.addEventListener('webkitfullscreenchange',syncPlayer)
modal.addEventListener('cancel',event=>{
 if(modal.classList.contains('expanded')){
  event.preventDefault()
  exitPlayer()
 }
})
function updateDone(i){
 const b=$('[data-done]'),done=state.done.includes(i)
 b.innerHTML=done?icon('check')+'Completed':'Mark complete';b.classList.toggle('active',done);b.setAttribute('aria-pressed',done)
}
$('#glass').innerHTML=icon('search');$('#info').innerHTML='<img src="icon.svg" alt="">'
$('#info').onclick=()=>{
 modal.innerHTML=`<div class="line"><strong>Start · Course guide</strong>${close}</div><h2>AAOIFI Unpacked</h2><p>59 lessons, 60 recordings. Lesson 31 has two parts. Materials are matched by topic and standard, with shared PDFs for multipart lectures. Related readings are suggested references.</p><h3>Course resources</h3>${doc(156)}${doc(155)}<a class="pill" href="https://drive.google.com/drive/folders/${folder}?hl=en" target="_blank" rel="noopener">Browse original Drive folder</a><h3>Windows 7 sounds</h3><div id="sounds"></div><h3>Device access</h3><p>Only remember a private device. Locking removes saved access in this browser and keeps your progress.</p><div class="row" style="gap:8px;flex-wrap:wrap"><button class="pill" data-remember>Remember this device</button><button class="pill" id="lock">Lock library</button></div><h3>Watching on iPhone</h3><p>Save your private link first. In Safari, tap Share, then Add to Home Screen. If prompted, paste the private link to unlock. If the player asks for access, use Open in Drive and sign in with the Google account that has access.</p><p>Bookmarks and completion stay on this device. Tap Completed to undo. Videos and PDFs require internet access.</p>`
 soundPanel();modal.showModal();modal.scrollTop=0
}
modal.onclose=()=>{
 frameObserver?.disconnect()
 modal.classList.remove("expanded")
 const lecture=modal.querySelector('iframe')
 modal.replaceChildren()
 sound(lecture?'shutdown':'close')
}
input.oninput=list
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 const d=b.dataset
 if(b.id==='lock'){lockLibrary(b);return}
 if('remember'in d){rememberDevice(b);return}
 if('close'in d)modal.close()
 if('open'in d)openLesson(+d.open)
 if('tab'in d){tab=+d.tab;filter=0;input.value='';render();scrollTo(0,0)}
 if('filter'in d){filter=+d.filter;render()}
 if('save'in d||'done'in d){
 const key='save'in d?'saved':'done',i=+(d.save??d.done),a=state[key]
 if(a.includes(i))a.splice(a.indexOf(i),1);else a.push(i)
 if(key==='done')updateDone(i)
 render();persist()
 }
})
function clock(){$('time').textContent=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}
clock();setInterval(clock,10000)
