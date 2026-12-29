/**
 * Maps an expense title to a QuietGlass semantic icon key and muted tint palette.
 * Uncategorized or untitled expenses fall back to the neutral `ArrowUpRight` tile
 * (`ui.row` in `frontend/elyx/QuietGlass/ui.elyx`).
 */

// Match word starts so «раф» does not match «штраф» and «чай» does not
// match «случайная». Specific services take precedence over store names.
function category(key, label, color, pattern) {
  return {
    key, label, fg: color, bg: color + '19', border: color + '11',
    re: new RegExp(`(?:^|[^a-zа-яё])(?:${pattern})`, 'i'),
  }
}

const CATEGORIES = [
  category('subscription', 'Подписки', '#bca8ff', 'подписк|яндекс плюс|кинопоиск|spotify|netflix|icloud|youtube premium|apple music'),
  category('cinema', 'Кино', '#ffac90', 'кино|фильм|cinema|imax'),
  category('entertainment', 'Досуг', '#ed9fcc', 'театр|концерт|выставк|музей|развлеч|боулинг|квест|аттракцион|steam|игры'),
  category('pharmacy', 'Аптека', '#79d8d1', 'аптек|лекарств|таблетк|витамин|pharmacy'),
  category('health', 'Здоровье', '#ff99a7', 'врач|клиник|стоматолог|анализы|медицин'),
  category('clothing', 'Одежда', '#d2abff', 'одежд|футболк|джинс|брюк|куртк|платье|рубашк|свитер|худи'),
  category('fitness', 'Спорт', '#a7d588', 'спортзал|фитнес|тренировк|бассейн|абонемент в зал'),
  category('books', 'Книги и учёба', '#eabc84', 'книг|учебник|учёб|обучени|курс по'),
  category('home', 'Дом и ЖКХ', '#90c6eb', 'квартплат|аренда квартир|жкх|коммунал|электроэнерг'),
  category('mobile', 'Связь', '#8ccff3', 'интернет|мобильная связь|телефон|мтс|мегафон|билайн'),
  category('coffee', 'Кофе и чай', '#e6ba89', 'кофе|кафе|латте|капучино|эспрессо|раф|матча|чай|coffee|cafe|starbucks|surf'),
  category('groceries', 'Продукты', '#7fd9b2', 'вкусвилл|продукт|пят[её]рочк|перекр[её]ст|магнит|лента|дикси|ашан|самокат|лавка|супермаркет|магазин|овощ|фрукт|хлеб|молоко|grocer'),
  category('transit', 'Транспорт', '#8fbaf9', 'метро|поезд|электричк|мцд|мцк|автобус|трамвай|троллейбус|тройк|проезд|транспорт|маршрутк|ржд|аэроэкспресс|metro|train'),
  category('dining', 'Еда вне дома', '#e6a698', 'ужин|обед|завтрак|еда|ресторан|бургер|пицц|суши|ролл|столов|шаурм|доставка|бизнес-ланч|ланч|dinner|lunch|food'),
  category('taxi', 'Такси и авто', '#c8acfc', 'такси|яндекс\\s*go|uber|ситимобил|бензин|азс|парковк|каршеринг|мойк|авто|taxi'),
  category('shopping', 'Покупки', '#c8acfc', 'кроссовк|обув|покупк|озон|ozon|wb|wildberries|маркет|спорт|косметик|подар|shop'),
]

const NEUTRAL = {
  key: 'neutral', label: 'Другое',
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

export function categoryTotals(expenses) {
  const totals = new Map()
  for (const expense of expenses) {
    const meta = getCategoryMeta(expense.description ?? expense.title)
    const group = totals.get(meta.key)
    if (group) group.total += expense.amount
    else totals.set(meta.key, { ...meta, total: expense.amount })
  }
  return [...totals.values()].sort((a, b) => b.total - a.total)
}
