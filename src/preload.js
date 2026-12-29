const {contextBridge,ipcRenderer}=require('electron');
const commands=['state','new','activate','close','navigate','home','back','forward','reload','panel','profile','create-profile','favorite','remove-favorite','tracking','proxy','clear'];
const api={};for(const c of commands)api[c]=(v)=>ipcRenderer.invoke('nexus:'+c,v);
api.onState=fn=>{if(typeof fn==='function')ipcRenderer.on('nexus:state',(_e,s)=>fn(s));};
contextBridge.exposeInMainWorld('nexus',api);
