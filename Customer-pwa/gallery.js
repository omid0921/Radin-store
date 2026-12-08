(function () {
  const $ = id => document.getElementById(id);
  const gallery = $('productGallery');
  const picture = $('galleryImage');
  const stage = $('galleryStage');

  if (!gallery || !picture || !stage) {
    console.error('اجزای گالری در صفحه پیدا نشدند.');
    return;
  }

  let images = [];
  let index = 0;
  let scale = 1;
  let rotation = 0;
  let offsetX = 0;
  let offsetY = 0;
  let pointers = new Map();
  let startDistance = 0;
  let startScale = 1;
  let startX = 0;
  let startY = 0;
  let startOffsetX = 0;
  let startOffsetY = 0;

  function resetZoom() {
    scale = 1;
    rotation = 0;
    offsetX = 0;
    offsetY = 0;
    updateTransform();
  }

  function updateTransform() {
    picture.style.transform =
      'translate(' + offsetX + 'px,' + offsetY + 'px) scale(' +
      scale + ') rotate(' + rotation + 'deg)';
  }

  function showImage() {
    if (!images.length) return;
    picture.src = images[index];
    picture.alt = 'تصویر ' + (index + 1);
    $('galleryCounter').textContent =
      (index + 1) + ' از ' + images.length;
    $('galleryPrev').disabled = images.length < 2;
    $('galleryNext').disabled = images.length < 2;
    $('galleryThumbs').replaceChildren();

    images.forEach((url, i) => {
      const thumb = document.createElement('button');
      const img = document.createElement('img');
      thumb.type = 'button';
      thumb.className = 'gallery-thumb' + (i === index ? ' active' : '');
      thumb.setAttribute('aria-label', 'تصویر ' + (i + 1));
      img.src = url;
      img.alt = '';
      thumb.appendChild(img);
      thumb.addEventListener('click', () => {
        index = i;
        resetZoom();
        showImage();
      });
      $('galleryThumbs').appendChild(thumb);
    });
  }

  function openGallery(productId) {
    const product = state.products.find(p => String(p.id) === String(productId));
    if (!product) return;

    images = [...new Set([
      ...(Array.isArray(product.images) ? product.images : []),
      product.imageUrl
    ].filter(Boolean))].slice(0, 5);

    if (!images.length) return;

    index = 0;
    resetZoom();
    $('galleryTitle').textContent = product.name || 'تصاویر محصول';
    gallery.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    showImage();
  }

  function closeGallery() {
    gallery.classList.add('hidden');
    document.body.style.overflow = '';
    picture.removeAttribute('src');
    pointers.clear();
  }

  function move(step) {
    if (images.length < 2) return;
    index = (index + step + images.length) % images.length;
    resetZoom();
    showImage();
  }

  document.addEventListener('click', event => {
    const open = event.target.closest('[data-gallery-product]');
    if (open) {
      openGallery(open.dataset.galleryProduct);
      return;
    }
  });

  $('galleryClose').addEventListener('click', closeGallery);
  $('galleryPrev').addEventListener('click', () => move(-1));
  $('galleryNext').addEventListener('click', () => move(1));
  $('galleryZoomIn').addEventListener('click', () => {
    scale = Math.min(4, scale + 0.25);
    updateTransform();
  });
  $('galleryZoomOut').addEventListener('click', () => {
    scale = Math.max(1, scale - 0.25);
    if (scale === 1) {
      offsetX = 0;
      offsetY = 0;
    }
    updateTransform();
  });
  $('galleryZoomReset').addEventListener('click', resetZoom);
  $('galleryRotate').addEventListener('click', () => {
    rotation = (rotation + 90) % 360;
    updateTransform();
  });

  gallery.addEventListener('click', event => {
    if (event.target === gallery) closeGallery();
  });

  document.addEventListener('keydown', event => {
    if (gallery.classList.contains('hidden')) return;
    if (event.key === 'Escape') closeGallery();
    if (event.key === 'ArrowLeft') move(1);
    if (event.key === 'ArrowRight') move(-1);
  });

  stage.addEventListener('pointerdown', event => {
    if (event.target !== picture && pointers.size === 0) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    stage.setPointerCapture(event.pointerId);

    if (pointers.size === 1) {
      startX = event.clientX;
      startY = event.clientY;
      startOffsetX = offsetX;
      startOffsetY = offsetY;
    } else if (pointers.size === 2) {
      const points = [...pointers.values()];
      startDistance = Math.hypot(
        points[0].x - points[1].x,
        points[0].y - points[1].y
      );
      startScale = scale;
    }
  });

  stage.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (pointers.size === 2 && startDistance) {
      const points = [...pointers.values()];
      const distance = Math.hypot(
        points[0].x - points[1].x,
        points[0].y - points[1].y
      );
      scale = Math.max(1, Math.min(4, startScale * distance / startDistance));
      updateTransform();
    } else if (pointers.size === 1 && scale > 1) {
      offsetX = startOffsetX + event.clientX - startX;
      offsetY = startOffsetY + event.clientY - startY;
      updateTransform();
    }
  });

  function endPointer(event) {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) startDistance = 0;
    if (pointers.size === 1) {
      const point = [...pointers.values()][0];
      startX = point.x;
      startY = point.y;
      startOffsetX = offsetX;
      startOffsetY = offsetY;
    }
  }

  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);

  picture.style.touchAction = 'none';
  console.log('کنترل‌های گالری آماده شدند.');
})();
