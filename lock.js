const gate=document.querySelector('#gate'), phrase=document.querySelector('#phrase')
const promptBar=document.querySelector('#remember'), message=document.querySelector('#message')
let lessons,docs,folder,activeKey

// Persist only a non-exportable decryption key, never the private URL.
function deviceStore(action,id,value){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('AAOIFI-Unpacked',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('access')
  request.onerror=()=>reject(request.error)
  request.onsuccess=()=>{
   const db=request.result
   const tx=db.transaction('access',action==='read'?'readonly':'readwrite')
   const store=tx.objectStore('access')
   const op=action==='read'?store.get(id):action==='save'?store.put(value,id):store.delete(id)
   tx.oncomplete=()=>resolve(op.result)
   tx.onabort=()=>reject(tx.error)
   db.close()
  }
 })
}

async function unlock(value,manual=false){
 const button=gate.querySelector('button')
 button.disabled=true
 try {
  let key
  if(value){
   const raw=value.trim().split('#').pop()
   if(!/^[\w-]{43}$/.test(raw)) throw Error()
   key=await crypto.subtle.importKey('raw',Uint8Array.from(atob(raw.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0)),'AES-GCM',false,['decrypt'])
  }else{
   key=await deviceStore('read','course').catch(()=>null)
   if(!key)return
  }
  message.textContent='Opening your library…'
  const data=new Uint8Array(await (await fetch('library.bin',{cache:'no-store'})).arrayBuffer())
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},key,data.slice(12))
  ;({lessons,docs,folder}=JSON.parse(new TextDecoder().decode(plain)))
  activeKey=key
  themeReady=loadTheme(key)
  if(manual)welcome()
  phrase.value=''
  history.replaceState(null,'',location.pathname)
  gate.remove()
  document.querySelector('#desktop').hidden=false
  promptBar.hidden=!value
  render()
 } catch {
  message.textContent='Could not open the library. Check your connection and try your private link again.'
 } finally {button.disabled=false}
}

async function rememberDevice(button){
 button.disabled=true
 try{
  await deviceStore('save','course',activeKey)
  promptBar.textContent='Saved. This browser will open your library automatically.'
  promptBar.hidden=false
  setTimeout(()=>promptBar.hidden=true,3500)
  if(modal.open)modal.close()
 }catch{
  button.disabled=false
  alert('This browser could not save access. Try a regular browsing window with site storage enabled.')
 }
}
async function lockLibrary(button){
 button.disabled=true
 try{
  await deviceStore('clear','course')
 }catch{
  alert('Could not verify that saved access was removed. Clear site data for this site to forget this device.')
 }
 history.replaceState(null,'',location.pathname)
 location.reload()
}
document.querySelector('#later').onclick=()=>promptBar.hidden=true
gate.onsubmit=e=>{e.preventDefault();primeAudio();unlock(phrase.value,true)}
unlock(location.hash.slice(1))
