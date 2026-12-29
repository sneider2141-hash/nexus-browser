const HOME = 'https://www.google.com/';
const trackers = ['doubleclick.net','google-analytics.com','googletagmanager.com','connect.facebook.net','hotjar.com','clarity.ms','scorecardresearch.com','adnxs.com','segment.io'];
function httpUrl(value) { try { const u = new URL(value); return ['https:','http:'].includes(u.protocol) && !u.username && !u.password ? u.href : null; } catch { return null; } }
function normalize(value) {
  const v = String(value || '').trim();
  if (!v) return HOME;
  if (/^https?:\/\//i.test(v)) return httpUrl(v);
  if (/^(localhost|127\.0\.0\.1)(:\d+)?(\/.*)?$/i.test(v)) return httpUrl('http://'+v);
  if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?$/i.test(v)) return httpUrl('https://'+v);
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return null;
  return 'https://www.google.com/search?q='+encodeURIComponent(v);
}
function tracker(url) { try { const h = new URL(url).hostname.toLowerCase(); return trackers.some(x=>h===x||h.endsWith('.'+x)); } catch {return false;} }
function proxyRule(value) {
  const v = String(value||'').trim();
  if (!v) return '';
  if (!/^(https?|socks5):\/\/[a-z0-9.-]+:\d{1,5}$/i.test(v)) throw Error('Usa http://host:puerto o socks5://host:puerto, sin credenciales.');
  const u = new URL(v); const port=Number(v.split(':').pop());
  if (!(port>0&&port<=65535)||!u.hostname) throw Error('Puerto inválido.');
  return v;
}
module.exports={HOME,httpUrl,normalize,tracker,proxyRule};
