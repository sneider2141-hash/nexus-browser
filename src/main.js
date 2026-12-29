const {app,BrowserWindow,WebContentsView,ipcMain,session,Menu,dialog} = require('electron');
const {randomUUID}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const {HOME,httpUrl,normalize,tracker,proxyRule}=require('./policy');
app.enableSandbox();
const smoke=process.argv.includes('--smoke-test');
let win, active=null, panel=false, closing=false, home=HOME, db, filename, current;
const startingSessions=new Map();
const tabs=new Map(), sessions=new Map(), histories=new Map(), downloads=new Map(), blocked=new Map();
const prefs={nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,allowRunningInsecureContent:false,webviewTag:false};
function save(){if(smoke)return;const tmp=filename+'.tmp';fs.writeFileSync(tmp,JSON.stringify(db,null,2));fs.renameSync(tmp,filename);}
function init(){
 filename=path.join(app.getPath('userData'),'nexus-v2.json');
 try{db=JSON.parse(fs.readFileSync(filename,'utf8'));if(!Array.isArray(db.profiles)||!db.profiles.length)throw Error();}catch{db={profiles:[{id:randomUUID(),name:'Personal',proxy:'',tracking:true,favorites:[]} ]};}
 current=db.profiles[0].id;
}
function profile(id){const p=db.profiles.find(p=>p.id===id);if(!p)throw Error('Perfil inválido');return p;}
async function getSession(id){
 if(sessions.has(id))return sessions.get(id);
 if(startingSessions.has(id))return startingSessions.get(id);
 const start=configureSession(id);startingSessions.set(id,start);try{return await start;}finally{startingSessions.delete(id);}
}
async function configureSession(id){
 const p=profile(id), s=session.fromPartition('nexus-'+id,{cache:false});
 s.setPermissionRequestHandler((_wc,_permission,cb)=>cb(false));
 s.setPermissionCheckHandler(()=>false);
 s.webRequest.onBeforeRequest((d,cb)=>{const cancel=p.tracking && d.resourceType!=='mainFrame' && tracker(d.url);if(cancel){blocked.set(id,(blocked.get(id)||0)+1);}cb({cancel});});
 s.on('will-download',(_e,item)=>{
   const key=randomUUID(), entry={id:key,profile:id,name:item.getFilename(),received:0,total:item.getTotalBytes(),status:'progressing'};
   downloads.set(key,entry);
   item.setSaveDialogOptions({title:'Guardar descarga'});
   item.on('updated',(_e,state)=>{entry.status=state;entry.received=item.getReceivedBytes();entry.total=item.getTotalBytes();publish();});
   item.once('done',(_e,state)=>{entry.status=state;entry.received=item.getReceivedBytes();publish();});
   publish();
 });
 await s.setProxy(p.proxy?{mode:'fixed_servers',proxyRules:p.proxy}:{mode:'system'});
 sessions.set(id,s);return s;
}
function state(){
 const t=tabs.get(active), wc=t?.view.webContents;
 const p=profile(current);
 return {active,current,profiles:db.profiles.map(({id,name})=>({id,name})),tabs:[...tabs.values()].filter(x=>x.profile===current).map(x=>({id:x.id,title:x.view.webContents.getTitle()||'Nueva pestaña',url:x.view.webContents.getURL(),loading:x.view.webContents.isLoading()})),url:wc?.getURL()||'',back:!!wc?.navigationHistory.canGoBack(),forward:!!wc?.navigationHistory.canGoForward(),loading:!!wc?.isLoading(),error:t?.error||'',favorites:p.favorites,history:histories.get(current)||[],downloads:[...downloads.values()].filter(x=>x.profile===current),privacy:{proxy:p.proxy,tracking:p.tracking,blocked:blocked.get(current)||0}};
}
function publish(){if(win&&!win.isDestroyed()&&!win.webContents.isDestroyed())win.webContents.send('nexus:state',state());}
function layout(){if(!win||win.isDestroyed())return;const [width,height]=win.getContentSize();for(const t of tabs.values()){t.view.setBounds({x:0,y:100,width,height:Math.max(0,height-100)});t.view.setVisible(!panel&&t.id===active);}}
function activate(id){const t=tabs.get(id);if(!t||t.profile!==current)throw Error('Pestaña inválida');active=id;panel=false;layout();publish();}
function record(t){const wc=t.view.webContents,url=httpUrl(wc.getURL());if(!url)return;const h=histories.get(t.profile)||[];if(h[0]?.url===url){h[0].title=wc.getTitle()||url;}else h.unshift({url,title:wc.getTitle()||url,time:Date.now()});histories.set(t.profile,h.slice(0,250));}
async function navigate(t,input){const url=normalize(input);if(!url)throw Error('Solo se permiten direcciones HTTP y HTTPS.');t.error='';try{await t.view.webContents.loadURL(url);}catch(e){if(e.code!=='ERR_ABORTED')t.error='No se pudo cargar la página: '+(e.code||'error de conexión');}publish();}
async function newTab(input=home,pid=current){
 const s=await getSession(pid);
 if(closing||!win||win.isDestroyed())throw Error('Ventana cerrada');
 const id=randomUUID(),view=new WebContentsView({webPreferences:{...prefs,session:s}});
 const t={id,view,profile:pid,error:''};tabs.set(id,t);win.contentView.addChildView(view);
 const wc=view.webContents;
 wc.setWindowOpenHandler(({url})=>{if(httpUrl(url))void newTab(url,pid).catch(console.error);return {action:'deny'};});
 wc.on('will-navigate',(e,url)=>{if(!httpUrl(url))e.preventDefault();});
 wc.on('will-redirect',(e,url)=>{if(!httpUrl(url))e.preventDefault();});
 wc.on('will-attach-webview',e=>e.preventDefault());
 wc.on('did-navigate',()=>{record(t);publish();});
 wc.on('did-navigate-in-page',(_e,_url,main)=>{if(main){record(t);publish();}});
 wc.on('page-title-updated',()=>{record(t);publish();});
 for(const ev of ['did-start-loading','did-stop-loading','render-process-gone'])wc.on(ev,publish);
 if(pid===current)activate(id);else layout();
 await navigate(t,input);return id;
}
function dispose(t){tabs.delete(t.id);win.contentView.removeChildView(t.view);if(!t.view.webContents.isDestroyed())t.view.webContents.close();}
async function closeTab(id){const t=tabs.get(id);if(!t||t.profile!==current)return;dispose(t);if(active===id){const next=[...tabs.values()].filter(x=>x.profile===current).at(-1);if(next){active=next.id;layout();}else await newTab();}publish();}
async function switchProfile(id){profile(id);current=id;const t=[...tabs.values()].find(x=>x.profile===id);if(t)activate(t.id);else{active=null;await newTab();}publish();}
function activeTab(){const t=tabs.get(active);if(!t||t.profile!==current)throw Error('No hay pestaña activa');return t;}
function bind(name,fn){ipcMain.handle('nexus:'+name,async(e,value)=>{if(!win||e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame)throw Error('Origen no autorizado');try{return {ok:true,value:await fn(value)};}catch(err){return {ok:false,error:err.message};}});}
function handlers(){
 bind('state',state);bind('new',()=>newTab());bind('activate',activate);bind('close',closeTab);
 bind('navigate',v=>navigate(activeTab(),v));bind('home',()=>navigate(activeTab(),home));
 bind('back',()=>{const h=activeTab().view.webContents.navigationHistory;if(h.canGoBack())h.goBack();});
 bind('forward',()=>{const h=activeTab().view.webContents.navigationHistory;if(h.canGoForward())h.goForward();});
 bind('reload',()=>activeTab().view.webContents.reload());
 bind('panel',v=>{panel=v===true;layout();});
 bind('profile',switchProfile);
 bind('create-profile',async v=>{const name=String(v||'').trim().slice(0,50);if(!name)throw Error('Escribe un nombre');const id=randomUUID();db.profiles.push({id,name,proxy:'',tracking:true,favorites:[]});save();await switchProfile(id);});
 bind('favorite',()=>{const wc=activeTab().view.webContents,u=httpUrl(wc.getURL());if(!u)throw Error('No hay página para guardar');const p=profile(current);if(!p.favorites.some(x=>x.url===u))p.favorites.unshift({url:u,title:wc.getTitle()||u});save();publish();});
 bind('remove-favorite',v=>{const p=profile(current);p.favorites=p.favorites.filter(x=>x.url!==v);save();publish();});
 bind('tracking',v=>{profile(current).tracking=v===true;save();publish();});
 bind('proxy',async v=>{const rule=proxyRule(v),s=await getSession(current);await s.setProxy(rule?{mode:'fixed_servers',proxyRules:rule}:{mode:'system'});await s.closeAllConnections();profile(current).proxy=rule;save();publish();});
 bind('clear',async()=>{const id=current,s=await getSession(id);for(const t of [...tabs.values()])if(t.profile===id)dispose(t);active=null;await s.clearStorageData();await s.clearCache();await s.clearAuthCache();histories.delete(id);blocked.delete(id);await newTab();publish();});
}
async function createWindow(){
 win=new BrowserWindow({width:1360,height:900,minWidth:900,minHeight:600,backgroundColor:'#0b1020',title:'NEXUS Browser 2.0',autoHideMenuBar:true,webPreferences:{...prefs,preload:path.join(__dirname,'preload.js')}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',e=>e.preventDefault());
 win.webContents.on('will-redirect',e=>e.preventDefault());
 win.webContents.on('will-attach-webview',e=>e.preventDefault());
 win.on('resize',layout);
 win.on('close',e=>{if(closing)return;e.preventDefault();closing=true;for(const t of [...tabs.values()])dispose(t);Promise.allSettled([...sessions.values()].map(async s=>{await s.clearStorageData();await s.clearCache();await s.clearAuthCache();})).finally(()=>app.exit(0));});
 await win.loadFile(path.join(__dirname,'index.html'));
 await newTab();
}
async function test(){
 const assert=require('node:assert/strict'),http=require('node:http');
 const server=http.createServer((_q,r)=>{r.setHeader('Content-Type','text/html');r.end('<title>Nexus smoke</title><h1>Test</h1>');});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 home='http://127.0.0.1:'+server.address().port+'/';
 await createWindow();
 try{
 const a=activeTab(),s=await getSession(current);
 assert.equal(a.view.webContents.getTitle(),'Nexus smoke');
 await s.cookies.set({url:home,name:'test',value:'isolated'});
 await a.view.webContents.executeJavaScript("localStorage.setItem('test','isolated')");
 const id=randomUUID();db.profiles.push({id,name:'Test',proxy:'',tracking:true,favorites:[]});
 await switchProfile(id);
 const b=await getSession(id);assert.equal((await b.cookies.get({name:'test'})).length,0);
 assert.equal(await activeTab().view.webContents.executeJavaScript("localStorage.getItem('test')"),null);
 const t=await newTab();assert.equal(state().tabs.length,2);await closeTab(t);assert.equal(state().tabs.length,1);
 assert.equal(state().history[0].title,'Nexus smoke');
 assert.equal(activeTab().view.webContents.getLastWebPreferences().nodeIntegration,false);
 console.log('NEXUS_SMOKE_OK'); closing=true;server.close();app.exit(0);
 }catch(e){console.error(e);server.close();app.exit(1);}
}
app.whenReady().then(async()=>{init();handlers();Menu.setApplicationMenu(null);if(smoke)await test();else await createWindow();}).catch(e=>{console.error(e);if(!smoke)dialog.showErrorBox('NEXUS',String(e));app.exit(1);});
