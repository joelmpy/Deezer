// Menu mobile
const header = document.querySelector('.site-header');
const toggle = document.querySelector('.menu-toggle');
const menu = document.querySelector('.nav-links');

function setMenu(open) {
  header.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
}

toggle.addEventListener('click', () => setMenu(!header.classList.contains('open')));

menu.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenu(false);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && header.classList.contains('open')) {
    setMenu(false);
    toggle.focus();
  }
});

// Recherche : ouvre les résultats sur deezer.com
document.querySelector('.search-bar').addEventListener('submit', (event) => {
  event.preventDefault();
  const query = document.querySelector('#recherche').value.trim();
  if (query) window.location.href = `https://www.deezer.com/search/${encodeURIComponent(query)}`;
});
