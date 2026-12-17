const gate=document.querySelector('#gate'), phrase=document.querySelector('#phrase')
let lessons,docs,folder
async function unlock(value){
 try {
 const raw=value.trim().split('#').pop()
 if(!/^[\w-]{43}$/.test(raw)) throw Error()
 const key=await crypto.subtle.importKey('raw',Uint8Array.from(atob(raw.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0)),'AES-GCM',false,['decrypt'])
 const data=new Uint8Array(await (await fetch('library.bin',{cache:'no-store'})).arrayBuffer())
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},key,data.slice(12))
 ;({lessons,docs,folder}=JSON.parse(new TextDecoder().decode(plain)))
 gate.remove();document.querySelector('#desktop').hidden=false
 phrase.value=''
 history.replaceState(null,'',location.pathname+'#'+raw)
 render()
 } catch {document.querySelector('#message').textContent='Could not open the library. Check your connection and paste the full private link.'}
}
gate.onsubmit=e=>{e.preventDefault();sound('start');unlock(phrase.value)}
if(location.hash)unlock(location.hash.slice(1))
