const DB={open:()=>new Promise((ok,ko)=>{const r=indexedDB.open('mysky',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)}),
 async get(k){const d=await this.open();return new Promise(ok=>{const r=d.transaction('kv').objectStore('kv').get(k);r.onsuccess=()=>ok(r.result)})},
 async set(k,v){const d=await this.open();d.transaction('kv','readwrite').objectStore('kv').put(v,k)}};
function parseM3U(t){const out=[];let c;for(let l of t.split(/\r?\n/)){l=l.trim();
 if(l.startsWith('#EXTINF')){const a=k=>(l.match(new RegExp(k+'="([^"]*)"'))||[])[1]||'';
  c={id:a('tvg-id'),tvg:a('tvg-name'),logo:a('tvg-logo'),group:a('group-title')||'Altri canali',name:l.replace(/^(?:[^",]|"[^"]*")*,/,'').trim()}}
 else if(l&&l[0]!='#'&&c){c.url=l;c.type=/\/series\/|serie|S\d\dE\d\d/i.test(l+c.group+c.name)?'serie':/\/movie\/|film|cinema.*vod|\.(mp4|mkv)$/i.test(l+c.group)?'film':'tv';out.push(c);c=0}}
 if(!out.length)throw Error('Nessun canale trovato nella playlist');return out}
function parseXMLTV(t){const x=new DOMParser().parseFromString(t,'text/xml');if(x.querySelector('parsererror'))throw Error('XMLTV non valido');
 const time=s=>{const m=s.match(/(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?\s*([+-]\d{4})?/),z=m[7]||'+0000';return Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]||'00'}${z.slice(0,3)}:${z.slice(3)}`)};
 const p={},names={};x.querySelectorAll('channel').forEach(c=>c.querySelectorAll('display-name').forEach(n=>names[n.textContent.toLowerCase()]=c.getAttribute('id')));
 x.querySelectorAll('programme').forEach(e=>{const q=s=>e.querySelector(s)?.textContent||'';(p[e.getAttribute('channel')]??=[]).push({s:time(e.getAttribute('start')),e:time(e.getAttribute('stop')||e.getAttribute('start')),t:q('title'),d:q('desc'),c:q('category')})});
 Object.values(p).forEach(a=>a.sort((a,b)=>a.s-b.s));return{p,names}}
