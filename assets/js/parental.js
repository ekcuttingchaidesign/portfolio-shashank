/* The Parental Controls case study (/work/parental-controls/): reveal, and
   the zoom. Both are extras. Without this file every block is visible and
   the screens are simply pictures. */
(() => {
  /* Each block rises once as it enters. */
  const els = document.querySelectorAll('[data-r]');
  if (!('IntersectionObserver' in window)) els.forEach(e => e.classList.add('in'));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach(e => io.observe(e));
  }

  /* A TV frame at 285 wide is a thumbnail. Every .shot opens its frame whole,
     including the cropped ones, which open the screen they were cut from. */
  const zoom = document.getElementById('zoom');
  if (!zoom || typeof zoom.showModal !== 'function') return;
  const pic = zoom.querySelector('img');
  const cap = zoom.querySelector('p');
  let opener = null;

  document.addEventListener('click', e => {
    const shot = e.target.closest('.shot');
    if (!shot) return;
    const img = shot.querySelector('img');
    opener = shot;
    pic.src = img.currentSrc || img.src;
    pic.alt = img.alt;
    pic.width = img.naturalWidth || img.width;
    pic.height = img.naturalHeight || img.height;
    cap.textContent = img.alt;
    zoom.showModal();
  });
  /* It is a picture, not a form: a click anywhere puts it away. */
  zoom.addEventListener('click', () => zoom.close());
  zoom.addEventListener('close', () => { if (opener) opener.focus({ preventScroll: true }); });
})();
