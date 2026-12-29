const $=id=>document.getElementById(id), api=window.nexus;
let s=null,mode=null;
async function call(name,v){try{const r=await api[name](v);if(!r.ok)throw Error(r.error);return r.value;}catch(e){$('notice').textContent=e.message;alert(e.message);}}
function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;return b;}
function show(modeNext){mode=modeNext;$('panel').hidden=!mode;void call('panel',!!mode);renderPanel();}
function open(url){show(null);void call('navigate',url);}
function entry(title,sub,actions){const row=document.createElement('div');row.className='entry';const info=document.createElement('div');info.className='details';const b=document.createElement('b'),span=document.createElement('span');b.textContent=title;span.textContent=sub;info.append(b,span);row.append(info,...actions);$('list').append(row);}
function renderPanel(){if(!s||!mode)return;$('panelTitle').textContent={favorites:'Favoritos',history:'Historial de esta sesión',downloads:'Descargas',privacy:'Privacidad',profile:'Nuevo perfil'}[mode];$('privacy').hidden=mode!=='privacy';$('profile').hidden=mode!=='profile';$('list').replaceChildren();
 if(mode==='privacy'){$('tracking').checked=s.privacy.tracking;$('blocked').textContent=s.privacy.blocked+' solicitudes bloqueadas en esta sesión';if(document.activeElement!==$('proxy'))$('proxy').value=s.privacy.proxy||'';}
 if(mode==='favorites'||mode==='history'){for(const x of s[mode])entry(x.title||x.url,x.url,[button('Abrir',()=>open(x.url)),...(mode==='favorites'?[button('Eliminar',()=>call('remove-favorite',x.url))]:[])]);}
 if(mode==='downloads'){for(const x of s.downloads)entry(x.name,x.status+' · '+Math.round(x.received/1024)+' KB'+(x.total>0?' / '+Math.round(x.total/1024)+' KB':''),[]);}
 if(['favorites','history','downloads'].includes(mode)&&!s[mode].length){const p=document.createElement('p');p.textContent='Aún no hay elementos en este perfil.';$('list').append(p);}
}
function render(next){s=next;$('tabs').replaceChildren();for(const t of s.tabs){const tab=document.createElement('div');tab.className='tab'+(t.id===s.active?' active':'');const title=button((t.loading?'… ':'')+t.title,()=>{show(null);void call('activate',t.id);});title.title=t.title;const close=button('×',()=>call('close',t.id));close.title='Cerrar pestaña';tab.append(title,close);$('tabs').append(tab);}
 $('profiles').replaceChildren(...s.profiles.map(p=>{let o=document.createElement('option');o.value=p.id;o.textContent=p.name;return o;}));$('profiles').value=s.current;
 if(document.activeElement!==$('address'))$('address').value=s.url;$('scheme').textContent=s.url.startsWith('https:')?'HTTPS':s.url.startsWith('http:')?'HTTP':'WEB';
 $('back').disabled=!s.back;$('forward').disabled=!s.forward;$('reload').textContent=s.loading?'…':'↻';
 $('favorite').textContent=s.favorites.some(x=>x.url===s.url)?'★':'☆';$('error').hidden=!s.error;$('error').textContent=s.error||'';renderPanel();
}
for(const k of ['back','forward','reload','home','new'])$(k).onclick=()=>{show(null);void call(k);};
$('favorite').onclick=()=>call('favorite');$('addProfile').onclick=()=>show('profile');$('profiles').onchange=()=>{show(null);void call('profile',$('profiles').value);};
document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>show(b.dataset.panel));$('closePanel').onclick=()=>show(null);
$('addressForm').onsubmit=e=>{e.preventDefault();$('address').blur();open($('address').value);};
$('profileForm').onsubmit=async e=>{e.preventDefault();await call('create-profile',$('profileName').value);$('profileName').value='';show(null);};
$('proxyForm').onsubmit=async e=>{e.preventDefault();await call('proxy',$('proxy').value);$('notice').textContent='Configuración del proxy solicitada.';};
$('proxyReset').onclick=()=>call('proxy','');$('tracking').onchange=()=>call('tracking',$('tracking').checked);
$('clear').onclick=()=>{if(confirm('¿Cerrar las pestañas y borrar datos web de este perfil?')){show(null);void call('clear');}};
api.onState(render);call('state').then(x=>{if(x)render(x)});
