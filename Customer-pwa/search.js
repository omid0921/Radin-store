(function (root) {
  "use strict";
  const STOP_WORDS = new Set([
    "برای", "یه", "یک", "با", "در", "از", "من", "لطفا", "لطفاً",
    "میخوام", "میخواهم", "میخایم", "میخواد", "میخوامش", "می", "خوام", "خواهم",
    "دنبال", "میگردم", "میگرده", "بگرد", "بگردم", "پیدا", "کن", "کنم",
    "خوب", "عالی", "مناسب", "ارزان", "ارزون", "اقتصادی", "بهترین",
    "چی", "چیه", "چطور", "دارم", "نیاز", "لازم", "بخرم", "بهم", "بده",
    "است", "هست", "رو", "را", "و", "یا", "هم", "که", "این", "اون", "آن", "یکم"
  ]);
  const SYNONYM_GROUPS = [
    ["شارژر", "شارژ", "آداپتور", "کلگی", "کابل شارژ", "charger", "adapter"],
    ["سریع", "فست", "فست شارژ", "شارژ سریع", "fast", "fastcharge", "pd", "power delivery"],
    ["هندزفری", "ایرفون", "هدفون", "هدست", "earphone", "headphone", "headset", "earbuds"],
    ["تماس", "مکالمه", "میکروفون", "میکروفن", "mic", "call", "هندزفری", "هدست"],
    ["بلوتوثی", "بی سیم", "وایرلس", "wireless", "bluetooth"],
    ["گیمینگ", "بازی", "گیمر", "گیم", "دسته بازی", "gaming", "gamer"],
    ["موس", "ماوس", "mouse"],
    ["فلش", "حافظه usb", "usb flash", "flash drive"],
    ["پاوربانک", "شارژر همراه", "باتری همراه", "powerbank", "power bank"],
    ["گوشی", "موبایل", "تلفن همراه", "اسمارت فون", "phone", "smartphone"],
    ["کابل", "سیم", "cord", "cable"],
    ["اسپیکر", "بلندگو", "speaker"],
    ["تایپسی", "typec", "usbc", "type c", "usb c"],
    ["سامسونگ", "سامسونک", "samsung"],
    ["شیائومی", "شیاومی", "xiaomi", "redmi", "ردمی", "poco", "پوکو"],
    ["اپل", "apple", "آیفون", "ایفون", "iphone"],
    ["هواوی", "huawei"], ["انکر", "anker"], ["باسئوس", "بیسوس", "baseus"],
    ["هترون", "hatron"], ["مک دودو", "مکدودو", "mcdodo"],
    ["لپتاپ", "لپ تاپ", "نوت بوک", "laptop", "notebook"],
    ["دوربین", "camera", "وبکم", "webcam"]
  ];
  function normalize(value = "") {
    return String(value || "")
      .toLocaleLowerCase("fa")
      .replace(/[۰-۹]/g, digit => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
      .replace(/[٠-٩]/g, digit => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
      .replace(/[يى]/g, "ی").replace(/ك/g, "ک")
      .replace(/[\u064B-\u065F\u0670]/g, "")
      .replace(/(?:usb|type)[\s-]*c/gi, match => match.toLowerCase().startsWith("usb") ? "usbc" : "typec")
      .replace(/تایپ[\s‌-]*سی/g, "typec")
      .replace(/بی[\s‌-]*سیم/g, "بیسیم")
      .replace(/سیم\s+دار/g, "سیمدار")
      .replace(/پاور\s*بانک/g, "پاوربانک")
      .replace(/مک\s+دودو/g, "مکدودو")
      .replace(/(?:وایرلس|wireless|bluetooth)/g, "بلوتوثی")
      .replace(/(?:فست[\s‌-]*شارژ|شارژ[\s‌-]*سریع|fast[\s-]*charge)/g, "سریع")
      .replace(/[\u200c\u200f\u200e]/g, "")
      .replace(/[ـ]/g, "")
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .replace(/\s+/g, " ").trim();
  }
  const GROUPS_BY_TERM = new Map();
  for (const group of SYNONYM_GROUPS) {
    const normalized = [...new Set(group.map(normalize).filter(Boolean))];
    for (const term of normalized) {
      const current = GROUPS_BY_TERM.get(term) || new Set([term]);
      normalized.forEach(value => current.add(value));
      GROUPS_BY_TERM.set(term, current);
    }
  }
  function variantsFor(word) {
    return [...(GROUPS_BY_TERM.get(word) || new Set([word]))];
  }
  function editDistanceAtMostOne(a, b) {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
    let i = 0, j = 0, edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else { i++; j++; }
    }
    if (i < a.length || j < b.length) edits++;
    return edits <= 1;
  }
  function productFields(product) {
    const variants = Array.isArray(product?.variants) ? product.variants : [];
    return [
      { value: product?.name, weight: 12 },
      { value: product?.brand, weight: 10 },
      { value: product?.category?.name, weight: 7 },
      { value: product?.description, weight: 4 },
      { value: variants.map(item => item?.title || "").join(" "), weight: 6 },
      { value: [product?.model, product?.sku, product?.barcode, product?.searchKeywords].filter(Boolean).join(" "), weight: 8 },
      { value: variants.map(item => [item?.model, item?.sku, item?.barcode].filter(Boolean).join(" ")).join(" "), weight: 6 }
    ].map(field => {
      const text = normalize(field.value);
      return { weight: field.weight, text, tokens: text.split(" ").filter(Boolean) };
    });
  }
  function scoreProduct(product, query) {
    const normalizedQuery = normalize(query);
    if (!normalizedQuery) return 1;
    const words = [...new Set(normalizedQuery.split(" ").filter(word => word.length > 1 && !STOP_WORDS.has(word)))];
    if (!words.length) return 0;
    const fields = productFields(product);
    let matched = 0, score = 0;
    for (const word of words) {
      const variants = variantsFor(word);
      let best = 0;
      for (const field of fields) {
        const found = variants.some(variant => {
          if (!variant) return false;
          if (field.text.includes(variant)) return true;
          return field.tokens.some(token =>
            (variant.length >= 4 && token.startsWith(variant)) || editDistanceAtMostOne(variant, token)
          );
        });
        if (found) best = Math.max(best, field.weight);
      }
      if (best) { matched++; score += best; }
    }
    const coverage = matched / words.length;
    if (matched === 0 || coverage < 0.6) return 0;
    if (fields.some(field => field.text.includes(normalizedQuery))) score += 15;
    return score + matched * 3 + Math.round(coverage * 5);
  }
  root.RadinSearch = Object.freeze({ normalize, scoreProduct });
})(typeof window !== "undefined" ? window : globalThis);
