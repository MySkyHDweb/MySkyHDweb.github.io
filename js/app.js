const $=s=>document.querySelector(s),tv=$('#tv'),ui=$('#ui'),v=$('#v'),mini=$('#mini');
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
const load=(k,d)=>{try{return JSON.parse(localStorage[k])??d}catch{return d}},save=(k,x)=>{try{localStorage[k]=JSON.stringify(x)}catch{}};
const DEMO=[{name:'Sky Test',group:'Sky',type:'tv',id:'skytest',url:''}];
let dash,chans=DEMO,demo=true,epg={p:{},names:{}},favs=load('favs',[]),places=load('places',[]),cur,hls,stack=[],S,items=[],keys={};

const noSignal=()=>mini.classList.contains('full')&&pop('Nessun segnale su questo canale. Prova a sintonizzare un altro canale.');
let rec=null,recs=[];
function record(){if(rec)return stopRec();if(!window.MediaRecorder||!(v.captureStream||v.mozCaptureStream))return pop('Registrazione non supportata da questo browser');
 if(!v.currentSrc||v.readyState<2)return pop('Nessun segnale da registrare');
 try{const type=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/webm;codecs=vp8,opus','video/mp4'].find(x=>MediaRecorder.isTypeSupported(x))||'',r=new MediaRecorder(v.captureStream?v.captureStream():v.mozCaptureStream(),{mimeType:type,videoBitsPerSecond:3e6}),parts=[],name=cur.name,date=new Date().toLocaleString('it-IT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
  r.ondataavailable=e=>e.data.size&&parts.push(e.data);r.onstop=async()=>{if(!parts.length)return pop('Registrazione vuota');recs.unshift({name,date,blob:new Blob(parts,{type:r.mimeType})});try{await DB.set('recs',recs);pop('Registrazione salvata in My TV')}catch{pop('Memoria del browser piena')}};
  r.start(1000);rec=r;$('#rec').hidden=false;pop('Registrazione avviata: '+name)}catch{pop('Questo canale non consente la registrazione')}}
function stopRec(){if(!rec)return;rec.state!='inactive'&&rec.stop();rec=null;$('#rec').hidden=true}
v.addEventListener('loadedmetadata',()=>{if(cur?.type=='rec'&&v.duration==Infinity){v.addEventListener('timeupdate',()=>{v.currentTime=0;v.play().catch(()=>{})},{once:true});v.currentTime=1e7}});
function saveRec(r){if(!r)return;const a=document.createElement('a');a.href=r.url??=URL.createObjectURL(r.blob);a.download=(r.name+' '+r.date).replace(/[^\w]+/g,'_')+(r.blob.type.includes('mp4')?'.mp4':'.webm');document.body.append(a);a.click();a.remove();pop('Salvataggio avviato')}
const recList={type:'list',title:'Registrazioni',rec:1,items:()=>recs.map(r=>item(r.name+' '+r.date,()=>{play({name:r.name,group:'Registrato il '+r.date,type:'rec',url:r.url??=URL.createObjectURL(r.blob)});setFull(true)},{r,c:{group:'Registrato il '+r.date+' · tasto giallo per cancellare'}}))};
function verr(){tv.classList.remove('live');$('#msg').textContent='Formato o canale non disponibile';noSignal()}
function play(c){if(rec&&c&&c.url!==cur?.url)stopRec();if(!c||cur?.url===c.url&&c.url){cur=c;return}cur=c;hls?.destroy();hls=null;dash?.reset();dash=null;v.loop=false;v.onerror=verr;v.removeAttribute('src');v.load();if(c.id=='skytest')v.poster='assets/test.png';else v.removeAttribute('poster');$('#msg').textContent='';
 if(!c.url){return}
 const url=c.url.split('|')[0].trim(),fail=m=>{$('#msg').textContent=m;tv.classList.remove('live');noSignal()},
  why=()=>location.protocol=='https:'&&url.startsWith('http:')?'Canale non disponibile: link HTTP bloccato su pagina HTTPS':'Canale non disponibile';
 const useHls=()=>{let n=0;hls=new Hls();hls.on(Hls.Events.ERROR,(e,d)=>{if(!d.fatal)return;if(n++<3&&d.type==Hls.ErrorTypes.MEDIA_ERROR)hls.recoverMediaError();else if(n<=3&&d.type==Hls.ErrorTypes.NETWORK_ERROR&&!/manifest/i.test(d.details))hls.startLoad();else fail(why())});hls.loadSource(url);hls.attachMedia(v)};
 if(/\.mpd($|\?)/i.test(url)){if(!window.dashjs)return $('#msg').textContent='Lettore MPD non caricato';dash=dashjs.MediaPlayer().create();dash.on('error',e=>{const code=e.error?.code;fail(code>=100&&code<=115?'Canale protetto da DRM: non riproducibile':why()+(code?' (errore '+code+')':''))});dash.initialize(v,url,true)}
 else if(/m3u8/i.test(url)&&window.Hls?.isSupported())useHls();
 else{v.onerror=()=>{v.onerror=verr;if(window.Hls?.isSupported()){v.removeAttribute('src');useHls()}else fail(why())};v.src=url}
 v.play().catch(()=>{})}

const progs=c=>{if(demo)return [];
 return epg.p[c.id]||epg.p[epg.names[(c.tvg||c.name).toLowerCase()]]||[]};
const hm=t=>new Date(t).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'});
const onNow=c=>progs(c).find(p=>p.s<=Date.now()&&p.e>Date.now());

const item=(label,go,extra={})=>({label,go,...extra});
function open(s){S.i=S.i||0;stack.push(S);S=s;draw();if(s.type=='prima')pop('Servizio non disponibile')}
function back(){if(mini.classList.contains('full'))return setFull(false);if(S.type=='meteo'){if(S.warn){S.warn=null;return draw()}if(S.path?.length){S.path.pop();S.i=S.hist?.pop()||0;return draw()}}S=stack.pop()||{type:'menu',tab:0,i:0};draw()}
const hints=a=>`<div class="a hints">${a.map(([c,t])=>`<span><i style="background:${c}"></i>${t}</span>`).join('')}</div><img class="a logo" src="assets/sky.svg">`;

const TABS=['Guida TV','My TV','On Demand','Ricerca','Parental','Interattivi','Configura'];
const uniq=a=>[...new Set(a.map(c=>c.group))];
const chList=(title,list)=>({type:'list',title,items:()=>list().map(c=>item(c.name,()=>{play(c);if(c.type!='tv')setFull(true)},{c}))});
const byType=t=>chList({tv:'Canali',film:'Film',serie:'Serie'}[t],()=>chans.filter(c=>c.type==t));
const sub=(label,s)=>item(label,()=>open(s));
const cfg=load('cfg',{fit:'contain',vol:100,mute:false,sub:-1});
const applyCfg=()=>{v.style.objectFit=cfg.fit;v.volume=cfg.vol/100;v.muted=cfg.mute;save('cfg',cfg)};
const cyc=(a,x,d)=>a[(a.indexOf(x)+d+a.length)%a.length];
const opt=(l,val,ch)=>({l,val,ch}),act_=(l,go)=>({l,val:()=>'OK',go});
function audio(d){const n=hls?.audioTracks.length||0;if(n)hls.audioTrack=(hls.audioTrack+d+n)%n}
const CONF={
 'Televisore':[opt('Formato video',()=>({contain:'Originale',cover:'Zoom',fill:'16:9'})[cfg.fit],d=>cfg.fit=cyc(['contain','cover','fill'],cfg.fit,d)),opt('Schermo intero browser',()=>document.fullscreenElement?'On':'Off',()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.())],
 'Audio':[opt('Audio',()=>cfg.mute?'Off':'On',()=>cfg.mute=!cfg.mute),opt('Volume',()=>cfg.vol+'%',d=>cfg.vol=Math.max(0,Math.min(100,cfg.vol+d*10)))],
 'Lingua e sottot.':[opt('Lingua audio preferita',()=>(hls?.audioTracks[hls.audioTrack]?.name||'Originale').toUpperCase(),audio),opt('Lingua sottotitoli preferita',()=>hls?.subtitleTracks[hls.subtitleTrack]?.name||'Off',d=>{const n=hls?.subtitleTracks.length||0;if(n)hls.subtitleTrack=(hls.subtitleTrack+1+d+n+1)%(n+1)-1})],
 'Smart Card Sky':[act_('Inserisci Smart Card (file M3U)',()=>pick(usePlaylist)),act_('Inserisci Smart Card (URL)',()=>fromUrl('URL della lista Smart Card',usePlaylist)),act_('Rimuovi Smart Card',()=>removeList('m3u'))],
 'Digitale terrestre':[act_('Sintonizza canali (file M3U)',()=>pick(useDtt)),act_('Sintonizza canali (URL)',()=>fromUrl('URL della lista DTT',useDtt)),act_('Rimuovi canali DTT',()=>removeList('dtt'))],
 'Linea dati':[act_('Guida XMLTV da file',()=>pick(useEpg)),act_('Guida XMLTV da URL',()=>fromUrl('URL della guida XMLTV',useEpg))],
 'Imposta My Sky':[act_('Aggiungi località meteo',addPlace),act_('Ripeti configurazione iniziale',()=>{stack=[];S={type:'setup',step:1};draw()}),act_('Informazioni',()=>pop('My Sky HD Web. Ricostruzione amatoriale non ufficiale, non affiliata a Sky. Meteo: Open-Meteo.com'))]};
const DESC=['Regola il formato video e la visualizzazione a schermo intero','Regola l\'audio e il volume del tuo decoder','Scegli la lingua audio e i sottotitoli preferiti','Inserisci la tua Smart Card Sky (lista IPTV Sky)','Sintonizza i canali del digitale terrestre (lista IPTV DTT)','Carica la guida TV','Personalizza il tuo My Sky'];
const confRows=(c,sel)=>`<div class="a rows">${Object.values(CONF)[c].map((r,k)=>`<div class="bar ${k==sel?'sel':''}" data-row="${k}"><span>${r.l}</span><span><b data-d="-1">◀</b><em>${esc(r.val())}</em><b data-d="1">▶</b></span></div>`).join('')}</div>`;
const confHints=()=>hints([['#c22','On Demand'],['#999','Diagnostica'],['#e8c030','Dati decoder'],['#27d','Novità Sky']]);
const MENU=[
 ()=>[sub('Tutti i canali',{type:'guide',g:null}),sub('Preferiti',{type:'guide',g:'fav'}),...uniq(chans.filter(c=>c.type=='tv')).map(g=>sub(g,{type:'guide',g}))],
 ()=>[sub('Registrazioni',recList),sub('Canali',byType('tv')),sub('Film',byType('film')),sub('Serie TV',byType('serie')),sub('Preferiti',chList('Preferiti',()=>chans.filter(c=>favs.includes(c.name))))],
 ()=>{const vod=chans.filter(c=>c.type!='tv');return [sub('Sky Primafila',{type:'prima'}),...uniq(vod).map(g=>sub(g,chList(g,()=>vod.filter(c=>c.group==g))))]},
 ()=>[item('Cerca canale',async()=>{const q=await ask_('Nome del canale');if(q)open(chList('Ricerca',()=>chans.filter(c=>c.name.toLowerCase().includes(q.toLowerCase()))))})],
 ()=>[item('Parental Control',()=>pop('Sezione non ancora ricostruita'))],
 ()=>[sub('Sky Meteo 24',{type:'meteo',day:0})],
 ()=>Object.keys(CONF).map((n,k)=>item(n,()=>open({type:'conf',c:k})))];

const ask_=async q=>ask(q);
function pop(t){$('#pop').innerHTML=t?`<header>AVVISO</header><p>${esc(t)}</p><footer><b>ESC</b>Chiudi</footer>`:''}
function pick(f){const i=$('#file');i.value='';i.onchange=async()=>{try{await f(await i.files[0].text())}catch(e){pop(e.message)}};i.click()}
async function fromUrl(q,f){const u=await ask(q);if(!u)return;pop('Caricamento…');try{const r=await fetch(u);if(!r.ok)throw Error('Errore HTTP '+r.status);await f(await r.text())}catch(e){pop('Impossibile caricare: '+e.message+'. Se il server blocca il browser (CORS), scarica il file e caricalo.')}}
let sky=[],dtt=[];
const rebuild=()=>{const a=[...sky,...dtt];demo=!a.length;chans=demo?DEMO:a};
const chNum=c=>c?.dtt?5001+dtt.indexOf(c):101+Math.max(0,(sky.length?sky:DEMO).indexOf(c));
const parseDtt=x=>parseM3U(x).map(c=>({...c,dtt:1}));
async function usePlaylist(x){sky=parseM3U(x);rebuild();await DB.set('m3u',x);play(sky[0]);if(S.type=='setup')return draw();setFull(false);pop('Smart Card inserita. Richiesta abilitazioni in corso... Attendere prego...');setTimeout(()=>{pop('');stack=[];S={type:'setup',step:8};draw()},2500)}
async function useDtt(x){dtt=parseDtt(x);rebuild();await DB.set('dtt',x);play(dtt[0]);if(S.type=='setup')return draw();pop('Ricerca completata: '+dtt.length+' canali del digitale terrestre')}
async function removeList(key){if(key=='dtt')dtt=[];else sky=[];await DB.set(key,'');rebuild();play(chans[0]);pop(key=='dtt'?'Canali del digitale terrestre rimossi':'Smart Card rimossa')}
async function useEpg(t){epg=parseXMLTV(t);await DB.set('xml',t);pop('Guida TV caricata')}
async function addPlace(){const q=await ask('Nome della località');if(!q)return;try{const d=await(await fetch('https://geocoding-api.open-meteo.com/v1/search?language=it&count=1&name='+encodeURIComponent(q))).json(),r=d.results?.[0];if(!r)return pop('Località non trovata');places=[CITY(r.name,r.latitude,r.longitude),...places].slice(0,3);save('places',places);pop(r.name+' salvata')}catch{pop('Ricerca non disponibile')}}
function toggleFav(c){if(!c)return;favs=favs.includes(c.name)?favs.filter(n=>n!=c.name):[...favs,c.name];save('favs',favs);pop((favs.includes(c.name)?'Aggiunto ai':'Rimosso dai')+' preferiti')}

const tabs=(a=S.tab||0)=>`<div class="a bar top on" data-tab="${a}">${TABS[a]}</div><div class="a bar top rest">${[1,2,3,4].map(i=>(a+i)%TABS.length).map(k=>`<span data-tab="${k}">${TABS[k]}</span>`).join('')}</div>`;
const head=(a,t)=>tabs(a)+`<div class="a bar top cat">${esc(t)}</div>`;
const rows=(it,i,n)=>{const f=Math.max(0,Math.min(i-n+2,it.length-n));return it.slice(f,f+n).map((x,k)=>[x,f+k])};

const PF=['Film','Calcio','Eventi','Hot Club'];
const pill=(k,i,l)=>`<span data-k="${k}"><b>${i}</b>${l}</span>`;
const endSetup=(tab,type)=>{save('setup',1);stack=[];S={type:'menu',tab,i:0};if(type){stack=[S];S={type,i:0}}draw()};
function setupKey(k){const n=S.step;
 if(n<3&&k=='ok')S.step++;
 else if(n==3){if(k=='left'||k=='right')S.no=!S.no;else if(k=='ok')S.step=4;else if(k=='info')return pop('Liste, preferiti e registrazioni restano in questo browser. Il meteo invia a Open-Meteo solo la località richiesta.')}
 else if(n==4){if(k=='ok')S.step=5;else if(k=='yellow')return pick(usePlaylist);else if(k=='green')return fromUrl('URL della lista Smart Card',usePlaylist)}
 else if(n==5){if(k=='ok'){S.step=6;setTimeout(()=>{if(S.step==6){S.step=7;draw();setTimeout(()=>{if(S.step==7){S.step=8;draw()}},1800)}},2600)}else if(k=='yellow')return pick(useDtt);else if(k=='green')return fromUrl('URL della lista DTT',useDtt)}
 else if(n==8){if(k=='green')return endSetup(0,'guide');if(k=='red')return endSetup(2);if(k=='back'||k=='ok')return endSetup(0)}
 if(k=='back'&&n>1&&n<7)S.step--;draw()}
const VIEW={
 setup(){const n=S.step,head=(a,b)=>`<h2>${a}</h2><h3>${b}</h3>`;items=[];let body='',foot=pill('ok','OK','Continua');
  const load=l=>pill('ok','OK','Continua')+pill('yellow','●',l+' (file)')+pill('green','●',l+' (URL)')+pill('back','ESC','Indietro');
  if(n==1)body=head('Step 1 di 5','CONNESSIONE A INTERNET')+`<p>${navigator.onLine?'Il tuo My Sky è connesso a internet.':'Nessuna connessione a internet.'}<br>Premi OK per continuare.</p>`;
  if(n==2)body=head('Step 2 di 5','RICONOSCIMENTO OPERATORE INTERNET')+'<p>Il tuo My Sky è connesso a internet (Step 1).<br>Premi OK per procedere con il riconoscimento del tuo operatore.</p>';
  if(n==3){body=head('Step 3 di 5','INFORMATIVA PRIVACY')+`<p>I tuoi dati restano in questo browser: nessuna preferenza viene inviata a Sky.</p><p>Premi il tasto "i" per leggere l'informativa privacy.</p><div class="ch"><span data-k="ok" class="${S.no?'':'sel'}">Acconsento</span><span data-k="ok" class="${S.no?'sel':''}">Non Acconsento</span></div>`;foot=pill('info','i','Informativa sulla Privacy')}
  if(n==4){body=head('Step 4 di 5','SMART CARD SKY')+`<p>Inserisci la Smart Card per vedere i canali Sky<br>(la tua lista IPTV Sky), poi premi OK.</p><p>${sky.length?'Smart Card inserita: '+sky.length+' canali':'Smart Card non inserita'}</p>`;foot=load('Inserisci Smart Card')}
  if(n==5){body=head('Step 5 di 5','SINTONIZZAZIONE DIGITALE TERRESTRE')+`<p>Per vedere i canali in chiaro tramite My Sky carica la tua lista IPTV DTT,<br>poi premi OK per avviare la ricerca dei canali.</p><p>${dtt.length?'Lista DTT caricata: '+dtt.length+' canali':'Lista DTT non caricata'}</p>`;foot=load('Lista DTT')}
  if(n==6){body=`<div class="opz"><header>Opzioni</header><h4>DIGITALE TERRESTRE</h4><p>Ricerca dei canali del Digitale Terrestre</p><div class="box">Ricerca in corso attendere ...<i><s></s></i><span>TV: ${dtt.filter(c=>c.type=='tv').length}</span><span>Radio: 0</span></div></div>`;foot=pill('back','ESC','Interrompi')}
  if(n==7){body='<div class="abil"><header>AVVISO <em>109</em></header><p>Richiesta abilitazioni in corso...<br>Attendere prego...</p></div>';foot=''}
  if(n==8){body=head('','BENVENUTO')+'<p>Siamo felici di darti il benvenuto in Sky, stai per scoprire un modo nuovo di vivere la TV.<br>Scopri tutto quello che puoi fare da oggi con Sky.<br>Buona visione</p>';foot=pill('green','●','Guida TV')+pill('red','●','On Demand')+pill('back','ESC','Chiudi')}
  ui.innerHTML=`<div class="a setup">${body}<footer>${foot}</footer><img class="a logo" src="assets/sky.svg" alt="sky"></div>`},

 conf(){S.old??={...cfg};items=Object.values(CONF)[S.c].map(r=>item(r.l,()=>{if(r.go)r.go();else{r.ch(1);applyCfg()}}));S.i=Math.min(S.i||0,items.length-1);
  ui.innerHTML=tabs(6)+`<div class="a bar top cat">${Object.keys(CONF)[S.c]}</div><div class="a help"><b class="ti">${Object.keys(CONF)[S.c].toUpperCase()}</b><br>${DESC[S.c]}</div>`+confRows(S.c,S.i)+`<div class="a how">Modificare le impostazioni usando le frecce</div>`+hints([['#c22','Ripristina'],['#3a3','Salva']])},
 prima(){items=PF.map(n=>item(n,()=>pop('Servizio non disponibile')));S.i=Math.min(S.i||0,3);
  const films=chans.filter(c=>c.type=='film'),f=films[0],img=c=>c?.logo?`<img src="${esc(c.logo)}" alt="">`:'';
  ui.innerHTML=`<div class="a prima"><img class="a pl" src="assets/primafila.svg" alt="Sky Primafila"><div class="a ptxt"><p>Il Grande Cinema in anteprima sempre<br>disponibile, anche in HD!</p><p>Trovi Primafila Film sui canali dal 350<br>al 369</p></div>
  <div class="a week"><img class="wk" src="assets/primafila.svg" alt=""><h6>QUESTA SETTIMANA</h6><h4>${esc(f?.name||'Nessun film in programmazione')}</h4><p>${f?'GENERE: '+esc(f.group):'Carica una playlist con dei film.'}</p>${img(f)}</div>
  <div class="a full">ⓘ SCHERMO PIENO</div>${PF.map((n,k)=>`<div class="a poster ${k==S.i?'on':''}" data-i="${k}" style="left:${140+k*285}px">${img(k==0?f:null)||'<i></i>'}<span>${k==S.i?'◀ &nbsp; '+n.toUpperCase()+' &nbsp; ▶':n.toUpperCase()}</span></div>`).join('')}</div>`+hints([['#c22','Come acquistare'],['#3a3','Parental Control'],['#e8c030','I tuoi acquisti'],['#27d','Ricaricabile']])},

 menu(){items=MENU[S.tab]();S.i=Math.min(S.i||0,Math.max(0,items.length-1));
  ui.innerHTML=tabs()+list(5)+`<div class="a help">Per scegliere usa le frecce, per confermare premi OK</div>`+(S.tab==6?confRows(S.i,-1)+confHints():nowInfo()+hints([['#3a3','OK Seleziona'],['#e8c030','◂▸ Sezioni']]))},
 list(){items=S.items();S.i=Math.min(S.i||0,Math.max(0,items.length-1));const c=items[S.i]?.c;
  ui.innerHTML=tabs()+list(5)+`<div class="a help">${c?esc(c.group):'Nessun contenuto disponibile. Carica una playlist da Configura.'}</div>`+
  `<div class="a tiles">${rows(items,S.i,10).map(([x,k])=>`<div class="bar ${k==S.i?'sel':''}" data-i="${k}">${x.c.logo?`<img src="${esc(x.c.logo)}" alt="">`:'<img alt="">'}${esc(x.label)}</div>`).join('')}</div>`+hints(S.rec?[['#3a3','Salva sul dispositivo'],['#e8c030','Cancella']]:[['#3a3','OK Guarda'],['#e8c030','Preferito'],['#c22','Schermo intero']])},
 guide(){const list=chans.filter(c=>c.type=='tv'&&(!S.g||(S.g=='fav'?favs.includes(c.name):c.group==S.g))),slot=18e5;S.t??=Math.floor(Date.now()/slot)*slot;
  items=list.map(c=>item(c.name,()=>play(c),{c}));S.i=Math.min(S.i||0,Math.max(0,items.length-1));
  const end=S.t+3*slot,x=t=>360+(Math.max(S.t,Math.min(end,t))-S.t)/(3*slot)*880;
  let h=head(0,S.g=='fav'?'Preferiti':S.g||'Tutti i canali');const c=list[S.i],ps=c?progs(c):[],p=ps.find(p=>p.s<=Math.max(S.t,Date.now())&&p.e>Math.max(S.t,Date.now()))||ps.find(p=>p.e>S.t);
  h+=`<div class="a" style="left:40px;top:150px;width:750px;height:150px;overflow:hidden">${p?`<b style="color:#ffd21f">${hm(p.s)} ${esc(p.t)}</b><br>${esc(p.d||'Nessuna descrizione disponibile.')}`:'Informazioni sul programma non disponibili'}</div><div class="g">`;
  h+=[0,1,2].map(k=>`<div style="left:${360+k*293}px;top:334px">${hm(S.t+k*slot)}</div>`).join('')+`<div style="left:40px;top:334px">${new Date(S.t).toLocaleDateString('it-IT',{weekday:'long',day:'numeric'})}</div>`;
  rows(items,S.i,5).forEach(([it,k],r)=>{const y=374+r*49,s=k==S.i?'sel':'';h+=`<div class="bar ${s}" data-i="${k}" style="left:40px;top:${y}px;width:315px">${chNum(it.c)}&emsp;${it.c.logo?`<img src="${esc(it.c.logo)}" height="26" alt=""> `:''}${esc(it.label)}</div>`;
   const vis=progs(it.c).filter(q=>q.e>S.t&&q.s<end);(vis.length?vis:[{s:S.t,e:end,t:'Nessuna informazione'}]).forEach((q,n,a)=>h+=`<div class="bar ${s&&(q.s==p?.s||!vis.length)?'sel':''}" style="left:${x(q.s)}px;top:${y}px;width:${x(q.e)-x(q.s)-3}px">${n==0?'<b class="al">◀</b>':''}${esc(q.t)}${n==a.length-1?'<b class="ar">▶</b>':''}</div>`)});
  const n=Date.now();ui.innerHTML=h+(n>S.t&&n<end?`<div class="now" style="left:${x(n)}px"></div>`:'')+'</div>'+hints([['#fff','▲▼ Canali · ◂▸ Orario'],['#3a3','Info'],['#e8c030','Preferito'],['#c22','Schermo intero']])},
 meteo(){S.path??=[];const P=S.path,fav=P[0]=='★';let node=TREE;if(!fav)P.forEach(k=>node=node[k]);
  const leaf=fav||Array.isArray(node),enter=k=>()=>{(S.hist??=[]).push(S.i);P.push(k);S.i=0;draw()};
  if(leaf)items=(fav?places:node.map(n=>places.find(p=>p.n==n)||found[n]||{n,co:P[P.length-1]})).map(c=>item(c.n,()=>{},{city:c}));
  else items=[...(P.length?[]:places.map(c=>item(c.n+' ✓',()=>{const k=places.indexOf(c);enter('★')();S.i=k;draw()}))),...(P.length?[]:[item('Cerca località…',searchPlace)]),...Object.keys(node).filter(k=>k!='RISULTATI').map(k=>item(k,enter(k),{sub:k.startsWith('località')}))];
  S.i=Math.max(0,Math.min(S.i||0,items.length-1));const c=leaf&&items[S.i]?.city,W=S.warn,n=Math.min(items.length,8),first=Math.max(0,Math.min(S.i-6,items.length-n));
  const crumb=fav?'PREFERITI':P.map((x,k)=>k?x:x.replace(' Città',' / Città')).join(' / ').toUpperCase();
  const panel=W?`<div class="a panel"><h3>AVVISO:</h3><p>Hai raggiunto il numero massimo di città preferite. Per impostare ${esc(W.c.n)}, scegline una da sostituire.</p><div class="pick">‹ <span>${esc(places[W.i].n)}</span> ›</div></div>`
   :c?'<div class="a cols" id="f"><p>Caricamento previsioni…</p></div>':'<div class="a panel"><h3>Meteo</h3><p>Tutte le previsioni sempre aggiornate per Italia, Europa, Mondo</p><em>SUGGERIMENTO: imposta la tua città come preferita, premi il tasto blu quando visualizzi i dati meteo!</em></div>';
  const bar=W?'<span class="end"><u></u>sostituisci</span>':c?['oggi','domani','dopodomani'].map((d,i)=>`<span class="${i==S.day?'d':''}" data-day="${i}">${i==S.day?'<i>‹</i>'+d+'<i>›</i>':d}</span>`).join('')+`<span class="end"><u></u>${places.some(p=>p.n==c.n)?'rimuovi dai':'aggiungi ai'} preferiti</span>`:'<span>OK visualizza</span>';
  ui.innerHTML=`<div class="a meteo"><div class="a head red"></div><div class="a dati">dati:</div><img class="a ilm" src="assets/ilmeteo.png" alt="il Meteo"><img class="a brand" src="assets/SKYMETEO24.svg" alt="sky meteo 24"><div class="a crumb">${esc(crumb)}</div>
  <div class="a mlist">${items.slice(first,first+n).map((x,r)=>{const k=first+r;return`<div data-i="${k}" class="${k==S.i?'sel':''}${x.sub?' sub':''}"><s>${k!=S.i?'':chev(k==0?'M2 9l7 7 7-7':k==items.length-1?'M2 15l7-7 7 7':'M2 8l7-6 7 6M2 16l7 6 7-6')}</s>${esc(x.label)}</div>`}).join('')}</div>${panel}<div class="a days red">${bar}<span class="esc" data-esc>esc</span></div></div>`;
  card(c||places[0]||{n:'Roma',la:41.89,lo:12.48});const key=(c?c.n:'')+S.day;S.key=key;clearTimeout(S.to);if(!c||W)return;S.to=setTimeout(async()=>{let h;const sea=P[0]=='località di mare',mont=P[0]=='località montane';try{const d=await forecast(c,sea),H=d.hourly;
    h=[['MATTINA',9],['POMERIGGIO',15],['SERA',21]].map(([name,o])=>{const k=S.day*24+o,w=Math.round(H.wind_speed_10m[k]),dir=['Nord','Nord Est','Est','Sud Est','Sud','Sud Ovest','Ovest','Nord Ovest'][Math.round(H.wind_direction_10m[k]/45)%8];
     let x=`Umidità ${H.relative_humidity_2m[k]}%<br>Vento ${w<6?'calmo Variabile':(w<20?'debole ':w<39?'moderato ':'forte ')+dir}`;const wave=d.sea?.hourly.wave_height[k];if(sea)x+=`<br>Onde ${wave==null?'n.d.':wave+' m'}`;
     return `<div><h3>${name}</h3><big>${icon(H.weather_code[k])} ${Math.round(H.temperature_2m[k])}°C</big><p>${x}</p></div>`}).join('');
    const uv=d.daily.uv_index_max[S.day];if(mont||sea)h+=`<footer>${mont?`❄ Neve ${H.snow_depth[S.day*24+12]==null?'n.d.':Math.round(H.snow_depth[S.day*24+12]*100)+' cm'} &emsp; Impianti: n.d. &emsp; `:''}<span>${uv==null?'n.d.':Math.round(uv)+'/11'}</span> raggi UV</footer>`}catch{h='<p>Previsioni non disponibili. Controlla la connessione e riprova.</p>'}
   if(S.key==key&&$('#f'))$('#f').innerHTML=h},250)}
};
const list=n=>`<div class="a list">${rows(items,S.i,n).map(([x,k])=>`<div class="bar ${k==S.i?'sel':''}" data-i="${k}">${esc(x.label)}</div>`).join('')}</div>`;
function nowInfo(){const p=cur&&onNow(cur);return `<div class="a info bar" style="padding:20px"><b style="color:#ffd21f">${esc(cur?.name||'')}</b><br>${p?`${hm(p.s)}–${hm(p.e)} <b>${esc(p.t)}</b><br>${esc(p.d)}`:'Informazioni sul programma non disponibili'}</div>`}
const chev=d=>`<svg width="18" height="24" viewBox="0 0 18 24"><path d="${d}" fill="none" stroke="#222" stroke-width="2.4"/></svg>`;
let before;
const meteoCh=()=>{const l=chans.filter(c=>c.type=='tv');for(const r of[/meteo\W*24/i,/meteo/i,/tg\W*24/i]){const c=l.find(c=>r.test(c.name));if(c)return c}return l.find(c=>c.group=='Notizie')};
function preview(){if(S.type=='meteo'){if(before===undefined){before=cur||null;const c=rec?null:meteoCh();if(c?.url)play(c);tv.classList.toggle('live',!!c?.url)}}else{tv.classList.remove('live');if(before!==undefined){const b=before;before=undefined;if(b)play(b)}}}
function card(){$('#wx').innerHTML=`<footer><span>${hm(Date.now())}</span><span><u></u>schermo pieno</span></footer>`}
const found={};
async function searchPlace(){const q=await ask_('Nome della località, in qualsiasi parte del mondo');if(!q)return;try{const d=await getJ('https://geocoding-api.open-meteo.com/v1/search?language=it&count=20&name='+encodeURIComponent(q));if(!d.results)return pop('Località non trovata');
 TREE.RISULTATI=d.results.map(r=>{const n=[r.name,r.admin1,r.country].filter(Boolean).join(', ');found[n]={n,la:r.latitude,lo:r.longitude};return n});(S.hist??=[]).push(S.i);S.path=['RISULTATI'];S.i=0;draw()}catch{pop('Ricerca non disponibile')}}
function draw(){$('#tv').classList.toggle('cfg',S.type=='conf'||S.type=='menu'&&S.tab==6);tv.classList.toggle('m',S.type=='meteo');tv.classList.toggle('p',S.type=='prima'||S.type=='setup');preview();VIEW[S.type]()}

let bt,bi=0;const bn=$('#banner');
function banner(){const c=cur;if(!c)return;const n=Date.now(),all=progs(c).filter(p=>p.e>n),p=all.slice(bi,bi+3),first=p[0],day=new Date().toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'short'});
 bn.innerHTML=`<header><span>${chNum(c)}</span><span>${esc(c.name)}</span><span>${/HD/i.test(c.name)?'HD':''}</span><span>${day[0].toUpperCase()+day.slice(1)} ${hm(n)}</span></header><div class="bt"><span>${first?(first.s<=n?'Iniziato da '+Math.floor((n-first.s)/6e4)+' minuti':hm(first.s)):''}</span><span>${p[1]?hm(p[1].s):''}</span><span>${p[2]?hm(p[2].s):''}</span></div>
 <div class="bp">${[0,1,2].map(k=>`<div class="${k?'':'sel'}">${esc(p[k]?.t||(k?'':'Nessuna informazione'))}${k==2&&all[bi+3]?'<b class="ar">▶</b>':''}</div>`).join('')}</div><footer><span>▲▼ Canale</span><span>◀▶ Orario</span><span><u style="background:#b3121b">R</u>Registra</span><span><u style="background:#f0a81c"></u>Lingua</span><span><u style="background:#2a8fd0"></u>Canali preferiti</span><span><u style="background:#ddd;color:#123">i</u>Info</span></footer>`;
 bn.hidden=false;clearTimeout(bt);bt=setTimeout(()=>bn.hidden=true,6000)}
const unban=()=>{bn.hidden=true;clearTimeout(bt)};
function setFull(on){mini.classList.toggle('full',on);bi=0;on&&S.type!='meteo'?banner():unban();if(S.type=='meteo')on&&!$('#tv').classList.contains('live')?pop('Nessun segnale su questo canale. Prova a sintonizzare un altro canale.'):pop('')}
let num='',nt;
const zap=d=>{const l=chans.filter(c=>c.type=='tv');if(!l.length)return;play(l[(l.indexOf(cur)+d+l.length)%l.length]);bi=0;if(mini.classList.contains('full')&&S.type!='meteo')banner()};
function act(k){if(k!='ok'&&k!='back')pop('');const full=mini.classList.contains('full');
 if(k=='back')return $('#pop').textContent?pop(''):back();
 if(k=='play')return v.paused?v.play():v.pause();
 if($('#tv').classList.contains('standby')&&k!='power')return;
 if(k=='power'){const off=tv.classList.toggle('standby');off?(stopRec(),v.pause()):v.play().catch(()=>{});return}
 if(S.type=='setup'){if(k!='back')pop('');else if($('#pop').textContent)return pop('');return setupKey(k)}
 if(S.type=='conf'&&k=='red'){Object.assign(cfg,S.old);applyCfg();return draw()}
 if(S.type=='conf'&&k=='green'){applyCfg();back();return pop('Impostazioni salvate')}
 if(k=='rec')return record();if(k=='stop')return rec?stopRec():setFull(false);
 if(k=='mute'){cfg.mute=!cfg.mute;return applyCfg()}if(k=='vol+'||k=='vol-'){cfg.mute=false;cfg.vol=Math.max(0,Math.min(100,cfg.vol+(k=='vol+'?10:-10)));applyCfg();return pop('Volume '+cfg.vol+'%')}
 if(k=='rew'||k=='ff'){if(isFinite(v.duration))v.currentTime+=k=='ff'?10:-10;return}
 if(k=='p+'||k=='p-')return zap(k=='p+'?1:-1);
 if(/^\d$/.test(k)){num=(num+k).slice(-4);pop('Canale '+num);clearTimeout(nt);nt=setTimeout(()=>{const c=chans.find(c=>chNum(c)==num)||chans[num-1];num='';pop('');if(c){play(c);setFull(true)}else pop('Canale non disponibile')},1500);return}
 if(k=='txt'){if(hls?.subtitleTracks.length)hls.subtitleTrack=hls.subtitleTrack<0?0:-1;else pop('Sottotitoli non disponibili');return}
 const go={sky:0,menu:0,my:1,interattivi:5}[k];if(go!==undefined){setFull(false);stack=[];S={type:'menu',tab:go,i:0};return draw()}
 if(k=='guida'||k=='primafila'){setFull(false);stack=[{type:'menu',tab:0,i:0}];S={type:k=='guida'?'guide':'prima',i:0};draw();if(k=='primafila')pop('Servizio non disponibile');return}
 if(k=='tv')return setFull(!full);
 if(k=='red'){if(full&&S.type!='meteo')return record();return setFull(!full)}
 if(full&&S.type!='meteo'){if(k=='left'||k=='right'){bi=Math.max(0,bi+(k=='left'?-1:1));return banner()}if(k=='yellow'){audio(1);return banner()}if(k=='blue'){toggleFav(cur);return banner()}if(k=='green'||k=='ok'){return !bn.hidden&&k=='ok'?unban():banner()}}
 if(k=='info')return banner();
 if(S.warn){const W=S.warn;if(k=='left'||k=='right')W.i=(W.i+(k=='left'?2:1))%3;if(k=='blue'){places[W.i]=W.c;save('places',places);S.warn=null}return draw()}
 if(full){const l=chans.filter(c=>c.type=='tv'),d={up:1,down:-1}[k];if(d){play(l[(l.indexOf(cur)+d+l.length)%l.length]);bi=0;if(S.type!='meteo')banner()}return}
 if(S.type=='conf'&&(k=='left'||k=='right')){const r=Object.values(CONF)[S.c][S.i];if(r.ch){r.ch(k=='left'?-1:1);applyCfg()}return draw()}
 if(S.type=='prima'&&(k=='left'||k=='right')){S.i=(S.i+(k=='left'?3:1))%4;return draw()}
 if(k=='blue'&&S.type=='menu'&&S.tab==2)return open({type:'prima'});
 if(k=='up'||k=='down')S.i=(S.i+(k=='up'?-1:1)+items.length)%(items.length||1);
 if(k=='left'||k=='right'){const d=k=='left'?-1:1;if(S.type=='menu'){S.tab=(S.tab+d+TABS.length)%TABS.length;S.i=0}else if(S.type=='guide')S.t+=d*18e5;else if(S.type=='meteo')S.day=(S.day+d+3)%3;else S.i=Math.max(0,Math.min(items.length-1,S.i+d))}
 if(k=='ok'){if($('#pop').textContent)return pop('');return items[S.i]?.go()}
 if(k=='green'&&S.rec)return saveRec(items[S.i]?.r);
 if(k=='yellow'){if(S.rec){const r=items[S.i]?.r;if(r){recs=recs.filter(x=>x!=r);DB.set('recs',recs);pop('Registrazione cancellata')}}else toggleFav(items[S.i]?.c)}
 if(k=='green'&&S.type=='guide'){const c=items[S.i]?.c,p=c&&(progs(c).find(p=>p.e>Math.max(S.t,Date.now())));return pop(p?`${p.t} (${hm(p.s)}–${hm(p.e)}) ${p.c||''} ${p.d}`:'Nessuna informazione')}
 if(k=='blue'&&S.type=='meteo'){const c=items[S.i]?.city;if(c){if(places.some(p=>p.n==c.n))places=places.filter(p=>p.n!=c.n);else if(places.length<3)places=[...places,c];else S.warn={c,i:0};save('places',places)}}
 draw()}
const KEY={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',Enter:'ok',Escape:'back',Backspace:'back',' ':'play',MediaPlayPause:'play',i:'info',r:'red',s:'stop',m:'mute',0:'0',1:'1',2:'2',3:'3',4:'4',5:'5',6:'6',7:'7',8:'8',9:'9',g:'green',y:'yellow',b:'blue'},CODE={403:'red',404:'green',405:'yellow',406:'blue',461:'back',10009:'back',415:'play',19:'play'};
onkeydown=e=>{const k=CODE[e.keyCode]||KEY[e.key];if(k){e.preventDefault();act(k)}};
tv.onclick=e=>{v.muted=cfg.mute;if(S.type=='setup'){const b=e.target.closest('[data-k]');if(e.target.closest('#pop'))return pop('');if(b){if(b.parentNode.className=='ch')S.no=b.nextElementSibling==null;act(b.dataset.k)}return}const dd=e.target.closest('[data-d]'),rw=e.target.closest('[data-row]');if(rw){if(S.type!='conf')open({type:'conf',c:S.i});S.i=+rw.dataset.row;if(dd)act(dd.dataset.d<0?'left':'right');else{items[S.i].go();draw()}return}const t=e.target.closest('[data-tab]'),i=e.target.closest('[data-i]'),h=e.target.closest('.hints span,.days span');
 if(t){stack=[];S={type:'menu',tab:+t.dataset.tab,i:0};draw()}else if(i){S.i=+i.dataset.i;items[S.i].go();draw()}
 else if(e.target.closest('[data-day]')){S.day=+e.target.closest('[data-day]').dataset.day;draw()}
 else if(e.target.closest('[data-esc]'))back();else if(h){const x=h.textContent;act(/Cancella/.test(x)?'yellow':/Ripristina/.test(x)?'red':/Salva/.test(x)?'green':/Schermo/.test(x)?'red':/Preferito/.test(x)?'yellow':/Info/.test(x)?'green':/preferiti/.test(x)?'blue':/esc/.test(x)?'back':'ok')}
 else if(e.target.closest('#pop')){if(!$('#pop input'))pop('')}else if(e.target.closest('#mini'))setFull(!mini.classList.contains('full'))};
const rc=$('#rc'),touch=matchMedia('(hover:none) and (pointer:coarse)').matches;rc.hidden=!touch;
const B=(k,l,area,c='',a=k)=>`<button data-k="${k}" class="${c}" aria-label="${a}" style="grid-area:${area}">${l}</button>`;
rc.innerHTML='<div id="pad">'+B('power','<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M12 3v9M7 6a8 8 0 1010 0"/></svg>','1/1','','accensione')+B('guida','guida tv','1/2','bl')+B('sky','<img src="assets/sky.svg" alt="">','1/3','bl')+B('menu','menu','1/4','bl')+B('primafila','prima<br>fila','1/5','bl')+
B('vol+','VOL +','2/1')+B('mute','muto','3/1')+B('vol-','VOL −','4/1')+B('up','▲','2/3','bl','su')+B('left','◀','3/2','bl','sinistra')+B('ok','OK','3/3','bl')+B('right','▶','3/4','bl','destra')+B('down','▼','4/3','bl','giù')+B('p+','P +','2/5')+B('my','my','3/5','bl')+B('p-','P −','4/5')+
B('back','esc','5/1','','indietro')+B('info','i','5/2')+B('tv','tv','5/3')+B('interattivi','meteo','5/4')+B('num','123','5/5','','numeri')+
B('red','','6/1','col','rosso')+B('green','','6/2','col','verde')+B('yellow','','6/3','col','giallo')+B('blue','','6/4','col','blu')+B('txt','txt','6/5')+
B('rew','◀◀','7/1','','indietro veloce')+B('play','▶ ▮▮','7/2','bl','play pausa')+B('ff','▶▶','7/3','','avanti veloce')+B('rec','● REC','7/4','r','registra')+B('stop','■','7/5')+
'<div id="nums" hidden>'+[1,2,3,4,5,6,7,8,9,'num',0,'back'].map(n=>`<button data-k="${n}">${n=='num'?'chiudi':n=='back'?'esc':n}</button>`).join('')+'</div></div>';
rc.onclick=e=>{const k=e.target.closest('[data-k]')?.dataset.k;if(!k)return;const n=$('#nums');if(k=='num'){n.hidden=!n.hidden;return}if(!/^\d$/.test(k))n.hidden=true;navigator.vibrate?.(15);v.muted=cfg.mute;act(k)};
const fit=()=>{const side=touch&&innerWidth>innerHeight,w=innerWidth-(side?280:0),h=innerHeight,s=Math.min(w/1280,h/720);if(touch)rc.style.top=side?'0px':Math.round(720*s+28)+'px'
 document.body.className=side?'side':'';tv.style.left=w/2+'px';tv.style.top=(touch&&!side?360*s+20:h/2)+'px';tv.style.transform=`translate(-50%,-50%) scale(${s})`};onresize=fit;fit();
setInterval(()=>{$('#clock').textContent=hm(Date.now())},1000);
(async()=>{try{const m=await DB.get('m3u'),d=await DB.get('dtt'),x=await DB.get('xml');if(m)sky=parseM3U(m);if(d)dtt=parseDtt(d);rebuild();if(x)epg=parseXMLTV(x);recs=await DB.get('recs')||[]}catch{}S=load('setup',0)?{type:'menu',tab:0,i:0}:{type:'setup',step:1};play(chans[0]);applyCfg();v.muted=true;draw()})();

function ask(q){return new Promise(ok=>{const p=$('#pop');p.innerHTML='<div></div><input style="width:100%;font:inherit;margin-top:12px">';p.firstChild.textContent=q+' (Invio conferma, Esc annulla)';const i=p.querySelector('input');i.focus();i.onkeydown=e=>{e.stopPropagation();if(e.key=='Enter'||e.key=='Escape'){const x=e.key=='Enter'?i.value.trim():'';p.textContent='';i.blur();ok(x)}}})}
