(function (root) {
  'use strict';

  const synonymGroups = [
    ['شارژر', 'شارژ', 'آداپتور', 'کلگی', 'charger', 'adapter'],
    ['سریع', 'فست', 'fast', 'fastcharge'],
    ['هندزفری', 'ایرفون', 'هدفون', 'هدست', 'earphone', 'headphone', 'headset'],
    ['تماس', 'مکالمه', 'میکروفون', 'mic', 'call', 'هندزفری', 'هدست'],
    ['بلوتوثی', 'بی سیم', 'وایرلس', 'wireless', 'bluetooth'],
    ['گیمینگ', 'بازی', 'گیمر', 'gaming', 'gamer'],
    ['موس', 'ماوس', 'mouse'],
    ['فلش', 'حافظه usb', 'usb flash', 'flash drive'],
    ['پاوربانک', 'شارژر همراه', 'powerbank', 'power bank'],
    ['گوشی', 'موبایل', 'تلفن همراه', 'phone', 'smartphone'],
    ['کابل', 'سیم', 'cable'],
    ['اسپیکر', 'بلندگو', 'speaker'],
    ['تایپ سی', 'type c', 'type-c', 'usb c', 'usb-c'],
    ['سامسونگ', 'سامسونک', 'samsung'],
    ['شیائومی', 'شیاومی', 'xiaomi', 'redmi', 'ردمی', 'poco', 'پوکو'],
    ['اپل', 'apple', 'آیفون', 'ایفون', 'iphone'],
    ['هواوی', 'huawei'],
    ['انکر', 'anker'],
    ['باسئوس', 'بیسوس', 'baseus'],
    ['هترون', 'hatron'],
    ['مک دودو', 'مکدودو', 'mcdodo']
  ];

  const stopWords = new Set([
    'برای', 'یه', 'یک', 'با', 'در', 'از', 'میخوام', 'میخواهم', 'میخواد', 'می', 'خوام', 'خواهم',
    'میخوامش', 'من', 'دنبال', 'میگردم', 'میگرده', 'بگرد', 'لطفا', 'لطفاً', 'چی', 'چیه', 'چه', 'کن', 'پیدا',
    'بگرد', 'بگردم', 'نیاز', 'دارم', 'خوب', 'عالی', 'بهترین', 'مناسب',
    'قیمت', 'ارزان', 'ارزون', 'اقتصادی', 'موجود', 'می‌شود', 'میشه'
  ]);

  function normalizeSearchText(value) {
    return String(value || '')
      .toLocaleLowerCase('fa')
      .replace(/[يى]/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632))
      .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 1776))
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[\u200c\u200f\u200e]/g, ' ')
      .replace(/[ـ]/g, '')
      .replace(/type[\s-]*c|usb[\s-]*c/g, 'تایپ سی')
      .replace(/بی\s*سیم|وایرلس|wireless|bluetooth/g, 'بلوتوثی')
      .replace(/فست\s*شارژ|شارژ\s*سریع|fast\s*charge/g, 'سریع')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function searchWordVariants(word) {
    const found = new Set([word]);
    for (const group of synonymGroups) {
      const normalized = group.map(normalizeSearchText);
      if (normalized.includes(word)) normalized.forEach(value => found.add(value));
    }
    return [...found];
  }

  function editDistanceAtMostOne(a, b) {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
    let i = 0;
    let j = 0;
    let edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) {
        i++;
        j++;
        continue;
      }
      edits++;
      if (edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else { i++; j++; }
    }
    if (i < a.length || j < b.length) edits++;
    return edits <= 1;
  }

  function productSearchFields(product) {
    const variants = Array.isArray(product?.variants) ? product.variants : [];
    return [
      { value: product?.name, weight: 12 },
      { value: product?.brand, weight: 10 },
      { value: product?.category?.name, weight: 7 },
      { value: product?.description, weight: 4 },
      { value: variants.map(item => item?.title || '').join(' '), weight: 6 },
      { value: [product?.model, product?.sku, product?.barcode, product?.searchKeywords].filter(Boolean).join(' '), weight: 8 },
      { value: variants.map(item => [item?.sku, item?.barcode, item?.model].filter(Boolean).join(' ')).join(' '), weight: 6 }
    ];
  }

  function scoreProductSearch(product, query) {
    const normalizedQuery = normalizeSearchText(query);
    if (!normalizedQuery) return 1;

    const words = normalizedQuery.split(' ')
      .filter(word => word.length > 1 && !stopWords.has(word));
    if (!words.length) return 0;

    const fields = productSearchFields(product).map(field => ({
      weight: field.weight,
      text: normalizeSearchText(field.value),
      tokens: normalizeSearchText(field.value).split(' ').filter(Boolean)
    }));

    let score = 0;
    let matched = 0;
    for (const word of words) {
      const variants = searchWordVariants(word);
      let best = 0;
      for (const field of fields) {
        const found = variants.some(variant => {
          if (!variant) return false;
          if (field.text.includes(variant)) return true;
          return field.tokens.some(token =>
            (variant.length >= 4 && token.startsWith(variant)) ||
            editDistanceAtMostOne(variant, token)
          );
        });
        if (found) best = Math.max(best, field.weight);
      }
      if (best) {
        matched++;
        score += best;
      }
    }

    if (matched / words.length < 0.6) return 0;
    if (normalizedQuery.length >= 3 && fields.some(field => field.text.includes(normalizedQuery))) score += 15;
    return score + matched * 3;
  }

  root.RadinSearch = Object.freeze({ normalizeSearchText, searchWordVariants, scoreProductSearch });
})(window);
