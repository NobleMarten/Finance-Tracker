/**
 * Maps an expense title to a QuietGlass semantic icon key and muted tint palette.
 * Uncategorized or untitled expenses fall back to the neutral `ArrowUpRight` tile
 * (`ui.row` in `frontend/elyx/QuietGlass/ui.elyx`).
 */

// Match word starts so «раф» does not match «штраф» and «чай» does not
// match «случайная». Specific services take precedence over store names.
function category(key, color, pattern) {
  return {
    key, fg: color, bg: color + '19', border: color + '11',
    re: new RegExp(`(?:^|[^a-zа-яё])(?:${pattern})`, 'i'),
  }
}

const CATEGORIES = [
  category('subscription', '#bca8ff', 'подписк|яндекс плюс|кинопоиск|spotify|netflix|icloud|youtube premium|apple music'),
  category('cinema', '#ffac90', 'кино|фильм|cinema|imax'),
  category('entertainment', '#ed9fcc', 'театр|концерт|выставк|музей|развлеч|боулинг|квест|аттракцион|steam|игры'),
  category('pharmacy', '#79d8d1', 'аптек|лекарств|таблетк|витамин|pharmacy'),
  category('health', '#ff99a7', 'врач|клиник|стоматолог|анализы|медицин'),
  category('clothing', '#d2abff', 'одежд|футболк|джинс|брюк|куртк|платье|рубашк|свитер|худи'),
  category('fitness', '#a7d588', 'спортзал|фитнес|тренировк|бассейн|абонемент в зал'),
  category('books', '#eabc84', 'книг|учебник|учёб|обучени|курс по'),
  category('home', '#90c6eb', 'квартплат|аренда квартир|жкх|коммунал|электроэнерг'),
  category('mobile', '#8ccff3', 'интернет|мобильная связь|телефон|мтс|мегафон|билайн'),
  category('coffee', '#e6ba89', 'кофе|кафе|латте|капучино|эспрессо|раф|матча|чай|coffee|cafe|starbucks|surf'),
  category('groceries', '#7fd9b2', 'вкусвилл|продукт|пят[её]рочк|перекр[её]ст|магнит|лента|дикси|ашан|самокат|лавка|супермаркет|магазин|овощ|фрукт|хлеб|молоко|grocer'),
  category('transit', '#8fbaf9', 'метро|поезд|электричк|мцд|мцк|автобус|трамвай|троллейбус|тройк|проезд|транспорт|маршрутк|ржд|аэроэкспресс|metro|train'),
  category('dining', '#e6a698', 'ужин|обед|завтрак|еда|ресторан|бургер|пицц|суши|ролл|столов|шаурм|доставка|бизнес-ланч|ланч|dinner|lunch|food'),
  category('taxi', '#c8acfc', 'такси|яндекс\\s*go|uber|ситимобил|бензин|азс|парковк|каршеринг|мойк|авто|taxi'),
  category('shopping', '#c8acfc', 'кроссовк|обув|покупк|озон|ozon|wb|wildberries|маркет|спорт|косметик|подар|shop'),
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
