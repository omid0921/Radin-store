/* Lightweight locale/market formatting foundation.
 * No external dependencies, network requests, or automatic currency conversion.
 * Iran remains the active market until a complete translated storefront is approved.
 */
(() => {
  const DEFAULT_PROFILE = Object.freeze({
    market: 'IR',
    locale: 'fa-IR',
    direction: 'rtl',
    numberingSystem: 'arabext',
    moneyUnitLabel: 'تومان',
    maximumFractionDigits: 0
  });

  let profile = { ...DEFAULT_PROFILE };

  function configure(next = {}) {
    const locale = typeof next.locale === 'string' && next.locale.trim()
      ? next.locale.trim()
      : profile.locale;
    const direction = next.direction === 'ltr' || next.direction === 'rtl'
      ? next.direction
      : profile.direction;
    const maximumFractionDigits = Number.isInteger(next.maximumFractionDigits)
      && next.maximumFractionDigits >= 0 && next.maximumFractionDigits <= 4
      ? next.maximumFractionDigits
      : profile.maximumFractionDigits;

    profile = {
      ...profile,
      ...next,
      locale,
      direction,
      maximumFractionDigits
    };

    document.documentElement.lang = profile.locale;
    document.documentElement.dir = profile.direction;
    return getProfile();
  }

  function formatNumber(value, options = {}) {
    const numericValue = Number(value ?? 0);
    if (!Number.isFinite(numericValue)) return '—';

    return new Intl.NumberFormat(profile.locale, {
      numberingSystem: profile.numberingSystem,
      maximumFractionDigits: profile.maximumFractionDigits,
      ...options
    }).format(numericValue);
  }

  function formatMoney(value) {
    return `${formatNumber(value)} ${profile.moneyUnitLabel}`;
  }

  function getProfile() {
    return { ...profile };
  }

  window.RadinLocale = Object.freeze({
    configure,
    formatNumber,
    formatMoney,
    getProfile
  });

  configure();
})();
