/**
 * Maps an expense title to a QuietGlass semantic icon key and muted tint palette.
 * Uncategorized or untitled expenses fall back to the neutral `ArrowUpRight` tile
 * (`ui.row` in `frontend/elyx/QuietGlass/ui.elyx`).
 */

const CATEGORIES = [
  {
    key: 'coffee',
    fg: '#e6ba89',
    bg: 'rgba(230, 186, 137, 0.098)',
    border: 'rgba(230, 186, 137, 0.067)',
    re: /(кофе|кофейн|кафе|латте|капучино|эспрессо|раф|матча|чай|coffee|cafe|starbucks|surf)/i,
  },
  {
    key: 'groceries',
    fg: '#7fd9b2',
    bg: 'rgba(127, 217, 178, 0.098)',
    border: 'rgba(127, 217, 178, 0.067)',
    re: /(вкусвилл|продукт|пят[её]рочк|перекр[её]ст|магнит|лента|дикси|ашан|самокат|лавка|супермаркет|магазин|овощ|фрукт|хлеб|молоко|grocer)/i,
  },
  {
    key: 'transit',
    fg: '#8fbaf9',
    bg: 'rgba(143, 186, 249, 0.098)',
    border: 'rgba(143, 186, 249, 0.067)',
    re: /(метро|поезд|электричк|мцд|мцк|автобус|трамвай|троллейбус|тройк|проезд|транспорт|ржд|аэроэкспресс|metro|train)/i,
  },
  {
    key: 'dining',
    fg: '#e6a698',
    bg: 'rgba(230, 166, 152, 0.098)',
    border: 'rgba(230, 166, 152, 0.067)',
    re: /(ужин|обед|завтрак|еда|ресторан|бургер|пицц|суши|ролл|столов|шаурм|доставка|бизнес-ланч|ланч|dinner|lunch|food)/i,
  },
  {
    key: 'taxi',
    fg: '#c8acfc',
    bg: 'rgba(200, 172, 252, 0.098)',
    border: 'rgba(200, 172, 252, 0.067)',
    re: /(такси|яндекс\s*go|uber|ситимобил|бензин|азс|парковк|каршеринг|мойк|авто|taxi)/i,
  },
  {
    key: 'shopping',
    fg: '#c8acfc',
    bg: 'rgba(200, 172, 252, 0.098)',
    border: 'rgba(200, 172, 252, 0.067)',
    re: /(кроссовк|одежд|обув|покупк|книг|озон|ozon|wb|wildberries|маркет|спорт|аптек|косметик|подар|shop)/i,
  },
]

const NEUTRAL = {
  key: 'neutral',
  fg: 'var(--qg-accent)',
  bg: 'var(--qg-expenseTint)',
  border: 'rgba(255, 255, 255, 0.067)',
}

export function getCategoryMeta(title) {
  const clean = typeof title === 'string' ? title.trim() : ''
  if (!clean) return NEUTRAL
  for (const cat of CATEGORIES) {
    if (cat.re.test(clean)) return cat
  }
  return NEUTRAL
}
