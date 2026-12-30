// QuietGlass themes. Colours live in index.css under [data-theme='…'];
// Read the actual CSS colour when switching themes to update the iOS status bar.
// index.html applies the saved theme before first paint (inline script);
// keep THEME_KEY and the ids in sync with it.
export const THEME_KEY = 'ft_theme'

export const THEMES = [
  { id: 'e', label: 'Небо', swatch: 'linear-gradient(150deg, #dff0ff 0%, #4d94e4 50%, #0d2756 100%)' },
  { id: 'a', label: 'Океан', swatch: 'linear-gradient(135deg, #376fc6 0%, #164682 52%, #060a10 100%)' },
  { id: 'b', label: 'Закат', swatch: 'linear-gradient(135deg, #f4549c 0%, #702f59 52%, #0c070c 100%)' },
  { id: 'c', label: 'Лаванда', swatch: 'linear-gradient(135deg, #be9aff 0%, #492773 52%, #08070b 100%)' },
  { id: 'd', label: 'Вино', swatch: 'linear-gradient(135deg, #ff4457 0%, #742731 52%, #070607 100%)' },
]
export const DEFAULT_THEME = 'e'

const byId = (id) => THEMES.find(t => t.id === id)

export function getTheme() {
  try {
    const id = localStorage.getItem(THEME_KEY)
    return byId(id) ? id : DEFAULT_THEME
  } catch {
    return DEFAULT_THEME
  }
}

export function applyTheme(id) {
  const theme = byId(id) ?? byId(DEFAULT_THEME)
  document.documentElement.dataset.theme = theme.id
  const top = getComputedStyle(document.documentElement).getPropertyValue('--mesh-top').trim()
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach(meta => meta.setAttribute('content', top))
  try { localStorage.setItem(THEME_KEY, theme.id) } catch { /* private mode */ }
}
