(() => {
  const carousel = document.getElementById('radinCarousel');
  const track = document.getElementById('radinCarouselTrack');
  const dotsBox = document.getElementById('radinCarouselDots');
  if (!carousel || !track) return;

  const slides = [...track.querySelectorAll('.radin-slide')];
  if (slides.length < 2) return;

  let dots = dotsBox ? [...dotsBox.querySelectorAll('button')] : [];
  if (dotsBox && dots.length !== slides.length) {
    dotsBox.innerHTML = slides.map((_, i) =>
      '<button type="button" aria-label="نمایش اسلاید ' + (i + 1) + '"></button>'
    ).join('');
    dots = [...dotsBox.querySelectorAll('button')];
  }

  const previous = document.getElementById('radinSlidePrev');
  const next = document.getElementById('radinSlideNext');
  let current = 0;
  let timer = null;
  let startX = 0;
  let paused = false;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function showSlide(index) {
    current = (index + slides.length) % slides.length;
    track.style.transform = 'translateX(-' + (current * 100) + '%)';
    slides.forEach((slide, i) => {
      slide.classList.toggle('is-active', i === current);
      slide.setAttribute('aria-hidden', String(i !== current));
      if (i === current) slide.removeAttribute('tabindex');
      else slide.setAttribute('tabindex', '-1');
    });
    dots.forEach((dot, i) => {
      dot.classList.toggle('is-active', i === current);
      if (i === current) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
  }

  function stopAuto() {
    if (timer) window.clearInterval(timer);
    timer = null;
  }

  function startAuto() {
    stopAuto();
    if (paused || reducedMotion.matches || document.hidden) return;
    timer = window.setInterval(() => showSlide(current + 1), 6500);
  }

  previous?.addEventListener('click', event => {
    event.preventDefault();
    showSlide(current - 1);
    startAuto();
  });
  next?.addEventListener('click', event => {
    event.preventDefault();
    showSlide(current + 1);
    startAuto();
  });
  dots.forEach((dot, i) => dot.addEventListener('click', () => {
    showSlide(i);
    startAuto();
  }));

  carousel.addEventListener('mouseenter', () => { paused = true; stopAuto(); });
  carousel.addEventListener('mouseleave', () => { paused = false; startAuto(); });
  carousel.addEventListener('focusin', () => { paused = true; stopAuto(); });
  carousel.addEventListener('focusout', () => {
    if (!carousel.contains(document.activeElement)) { paused = false; startAuto(); }
  });
  carousel.addEventListener('touchstart', event => {
    startX = event.changedTouches[0].clientX;
  }, { passive: true });
  carousel.addEventListener('touchend', event => {
    const distance = event.changedTouches[0].clientX - startX;
    if (Math.abs(distance) < 45) return;
    showSlide(current + (distance < 0 ? 1 : -1));
    startAuto();
  }, { passive: true });
  document.addEventListener('visibilitychange', startAuto);
  reducedMotion.addEventListener?.('change', startAuto);

  showSlide(0);
  startAuto();
})();