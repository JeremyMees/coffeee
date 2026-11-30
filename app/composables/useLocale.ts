export function useLocale() {
  return useState('locale', () =>
    import.meta.server
      ? fallbackLocale
      : pickLocale(navigator.languages.join(',')),
  )
}
