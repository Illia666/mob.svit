export function readBanners(defaults, settings) {
  if (Array.isArray(settings.bannerList)) return structuredClone(settings.bannerList);
  return defaults.map((banner, index) => ({...banner, ...settings.banners?.[index]}));
}
