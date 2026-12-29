const $ = (id) => document.getElementById(id);
const address = $('address');
const form = $('addressForm');
$('back').addEventListener('click', () => window.nexus.back());
$('forward').addEventListener('click', () => window.nexus.forward());
$('reload').addEventListener('click', () => window.nexus.reload());
$('home').addEventListener('click', () => window.nexus.home());
$('newTab').addEventListener('click', () => window.nexus.newTab());
form.addEventListener('submit', (event) => {
  event.preventDefault();
  window.nexus.navigate(address.value);
  address.blur();
});
address.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') address.blur();
});
window.nexus.onState((state) => {
  if (document.activeElement !== address) address.value = state.url || '';
  $('back').disabled = !state.canGoBack;
  $('forward').disabled = !state.canGoForward;
  $('statusText').textContent = state.loading ? 'Cargando…' : 'Listo';
  document.title = state.title ? state.title + ' — NEXUS Browser' : 'NEXUS Browser';
});
