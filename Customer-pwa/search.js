(function (root) {
  "use strict";

  const STOP_WORDS = new Set([
    "برای", "یه", "یک", "با", "در", "از", "میخوام", "میخواهم", "میخایم",
    "لطفا", "لطفاً", "خوب", "عالی", "مناسب", "ارزان", "ارزون", "بهترین",
    "چی", "چطور", "دارم", "نیاز", "لازم", "بخرم", "بهم", "بده", "کن",
    "کنم", "است", "هست", "رو", "را", "و", "یا", "هم", "که", "این",
    "اون", "آن", "یکم", "یه", "میخوامش", "میخوام"
  ]);

  const SYNONYM_GROUPS = [
    ["شارژر", "شارژ", "آداپتور", "کلگی"],
    ["سریع", "فست", "فست شارژ", "شارژ سریع", "pd", "power delivery"],
    ["هندزفری", "ایرفون", "هدفون", "هدست", "earbuds", "headphones"],
    ["بلوتوثی", "بی سیم", "وایرلس", "wireless", "bluetooth"],
    ["گیمینگ", "بازی", "گیمر", "گیم", "دسته بازی"],
    ["موس", "ماوس", "mouse"],
    ["فلش", "حافظه usb", "usb flash"],
    ["پاوربانک", "شارژر همراه", "باتری همراه"],
    ["گوشی", "موبایل", "تلفن همراه", "اسمارت فون"],
    ["کابل", "سیم", "cord", "cable"],
    ["اسپیکر", "بلندگو", "speaker"],
    ["میکروفون", "میکروفن", "mic"],
    ["تماس", "مکالمه", "هندزفری", "هدست", "میکروفون"],
    ["آیفون", "اپل", "iphone", "apple"],
    ["سامسونگ", "samsung"],
    ["شیائومی", "xiaomi", "redmi"],
    ["typec", "usbc", "تایپسی"],
    ["لپتاپ", "لپ تاپ", "نوت بوک", "laptop", "notebook"],
    ["دوربین", "camera", "وبکم", "webcam"]
  ];

  function normalize(value = "") {
    return String(value)
      .toLocaleLowerCase("fa")
      .replace(/[۰-۹]/g, digit => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
      .replace(/[٠-٩]/g, digit => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
      .replace(/[يى]/g, "ی")
      .replace(/ك/g, "ک")
      .replace(/[\u064B-\u065F\u0670]/g, "")
      .replace(/(?:usb|type)[\s-]*c/gi, match => match.toLowerCase().startsWith("usb") ? "usbc" : "typec")
      .replace(/تایپ[\s‌-]*سی/g, "تایپسی")
      .replace(/بی[\s‌-]*سیم/g, "بیسیم")
      .replace(/[\u200c\u200f\u200e]/g, "")
      .replace(/[ـ]/g, "")
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  const normalizedGroups = SYNONYM_GROUPS.map(group => group.map(normalize));
  const GROUP_BY_TERM = new Map();
  for (const group of normalizedGroups) {
    for (const term of group) GROUP_BY_TERM.set(term, group);
  }

  function variantsFor(word) {
    return GROUP_BY_TERM.get(word) || [word];
  }

  function scoreProduct(product, query) {
    const normalizedQuery = normalize(query);
    if (!normalizedQuery) return 1;

    const words = [...new Set(normalizedQuery.split(" ").filter(word =>
      word.length > 1 && !STOP_WORDS.has(word)
    ))];
    if (!words.length) return 0;

    const fields = [
      { value: product?.name, weight: 10 },
      { value: product?.brand, weight: 9 },
      { value: product?.category?.name, weight: 7 },
      { value: product?.description, weight: 4 },
      { value: (product?.variants || []).map(variant => variant?.title || "").join(" "), weight: 6 }
    ].map(field => ({ ...field, normalized: normalize(field.value || "") }));

    let matched = 0;
    let score = 0;
    for (const word of words) {
      const variants = variantsFor(word);
      let best = 0;
      for (const field of fields) {
        if (variants.some(variant => variant && field.normalized.includes(variant))) {
          best = Math.max(best, field.weight);
        }
      }
      if (best) {
        matched += 1;
        score += best;
      }
    }

    const coverage = matched / words.length;
    const minimumCoverage = words.length <= 2 ? 0.5 : 0.35;
    if (matched === 0 || coverage < minimumCoverage) return 0;

    if (fields.some(field => field.normalized.includes(normalizedQuery))) score += 12;
    return score + matched * 2 + Math.round(coverage * 5);
  }

  root.RadinSearch = Object.freeze({ normalize, scoreProduct });
})(typeof window !== "undefined" ? window : globalThis);
