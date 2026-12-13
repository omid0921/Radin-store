(() => {
  const carousel = document.getElementById('radinCarousel');
  const track = document.getElementById('radinCarouselTrack');
  const dotsBox = document.getElementById('radinCarouselDots');

  if (!carousel || !track || !dotsBox) return;

  const slides = [...track.querySelectorAll('.radin-slide')];
  const dots = [...dotsBox.querySelectorAll('button')];

  if (slides.length < 2 || slides.length !== dots.length) return;

  let current = 0;
  let timer = null;
  let startX = 0;
  let paused = false;

  function updateCarouselHeight() {
    const index = current;
    const image = slides[index].querySelector('img');

    if (!image) return;

    const applyHeight = () => {
      if (current !== index || !image.naturalWidth) return;
      const height = carousel.clientWidth * image.naturalHeight / image.naturalWidth;
      carousel.style.height = height + 'px';
    };

    if (image.complete && image.naturalWidth) {
      applyHeight();
    } else {
      image.addEventListener('load', applyHeight, { once: true });
    }
  }

  function showSlide(index) {
    current = (index + slides.length) % slides.length;
    track.style.transform = `translateX(-${current * 100}%)`;

    slides.forEach((slide, i) => {
      slide.classList.toggle('is-active', i === current);
      slide.setAttribute('aria-hidden', String(i !== current));
    });

    updateCarouselHeight();

    dots.forEach((dot, i) => {
      dot.classList.toggle('is-active', i === current);
      if (i === current) {
        dot.setAttribute('aria-current', 'true');
      } else {
        dot.removeAttribute('aria-current');
      }
    });
  }

  function stopAuto() {
    clearInterval(timer);
    timer = null;
  }

  function startAuto() {
    stopAuto();
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    timer = setInterval(() => showSlide(current + 1), 6000);
  }

  document.getElementById('radinSlidePrev')?.addEventListener('click', () => {
    showSlide(current - 1);
    startAuto();
  });

  document.getElementById('radinSlideNext')?.addEventListener('click', () => {
    showSlide(current + 1);
    startAuto();
  });

  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => {
      showSlide(i);
      startAuto();
    });
  });

  carousel.addEventListener('mouseenter', () => {
    paused = true;
    stopAuto();
  });

  carousel.addEventListener('mouseleave', () => {
    paused = false;
    startAuto();
  });

  carousel.addEventListener('focusin', stopAuto);
  carousel.addEventListener('focusout', () => {
    if (!carousel.contains(document.activeElement)) startAuto();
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

  window.addEventListener("resize", updateCarouselHeight);
  showSlide(0);
  startAuto();
})();
