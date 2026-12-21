# Finance Tracker — Frontend

## Быстрый старт

```bash
npm install
npm run dev
```

## Макеты в Elyx

Открой папку `frontend` в Elyx. При первом запуске после клонирования выполни из неё

```bash
npm ci
npm run elyx:check
elyx .
```

- Начни с `elyx/overview.elyx`. Здесь видны основные переходы между мобильными экранами.
- В `elyx/screens/dashboard.elyx`, `history.elyx` и `stats.elyx` рядом показаны телефон 390 × 844 и десктоп 1440 × 900. Каждый экран отрисовывается как React-компонент. Чтобы увидеть содержимое ниже первого экрана, увеличь высоту слоя.
- В `elyx/screens/add-expense.elyx` собраны пустая мобильная форма, повтор расхода и форма для десктопа. Выбери слой `form` и поменяй `amount` или `description` в инспекторе.
- В `elyx/components/library.elyx` показаны строки расходов, заголовок и состояния кнопок. Другие экземпляры можно вставить через Insert из `elyx/components/Finance.jsx`.
- `elyx/Root.jsx` подключает Manrope и собранный Tailwind. После изменения только CSS запусти `npm run elyx:css`. Для постоянной пересборки используй `npm run elyx:css -- --watch`. Файл `elyx/app.css` генерируется локально.
- Палитра `elyx/tokens/colors.elyx` применяется к слоям Elyx. При изменении палитры в `src/index.css` обнови соответствующие токены вручную.

После изменений в React, включая классы Tailwind, запусти `npm run elyx:build`. Команда собирает стили и отдельный модуль `elyx/generated/screens.js`. Конфигурация `elyx/preview/vite.config.js` действует только на эту сборку. Она подключает общие с Playwright тестовые данные из `e2e/design-data.js`, фиксирует дату на 16 ноября 2026 года и показывает итоговые значения без анимации. Градиенты и SVG адаптированы к ограничениям рендера Elyx.

Макеты используют React-компоненты приложения с демонстрационными данными. Изменения props остаются в макете. Превью статическое, без запросов к API. В строках расходов Elyx 1.0.2 может отобразить `RUB` вместо `₽` и иначе рассчитать ширину `calc(100% + 16px)`. Формат суммы и интерактивное поведение проверяй в браузере.

### Как сравнивать варианты

1. Открой [elyx/compare.elyx](elyx/compare.elyx). Слева в `Current…` показан текущий код. Справа в `Draft…` — тот же экран с экспериментальными стилями. В начале обе колонки совпадают. Сверху вниз идут главная, заполненная форма, история и статистика.
2. Измени один из токенов `draft` в начале файла. Например, задай `primary: #176557`. За фон отвечает `background`, за карточки и клавиши — `surface`. Используй непрозрачный шестизначный HEX. Для белого оставь строку `"#ffffff"`, так как Elyx 1.0.2 преобразует белый цвет в `.white` и пропускает его в React props.
3. Для отступов, типографики и градиентов используй [elyx/preview/draft.css](elyx/preview/draft.css). Каждый селектор начинай с `.ft-draft`. Пример для шапки главной есть в файле. Изменения самой структуры JSX следует делать отдельно в превью. Правка `src/` обновляет обе колонки при пересборке.
4. Запусти `npm run elyx:check`. Команда собирает превью, запускает диагностику, проверяет рендер компонентов и обновляет `screenshots/elyx/overview.png` и `screenshots/elyx/compare.png`. Сохрани отдельную копию PNG, если нужен неизменный снимок до правок. Папка скриншотов исключена из Git.
5. После выбора варианта перенеси нужные изменения вручную в токены и компоненты приложения. Затем проверь браузер через `npm run screenshots`. Playwright использует порт 5174 и тестовые ответы API. Для отдельной папки задай `SCREENSHOT_DIR=screenshots/variant-a npm run screenshots`. Эти сценарии показывают фиксированный ноябрь, исторический тренд частично синтетический.

[Аудит и сценарии проверки](elyx/AUDIT.md) описывают риски для формы, графика, навигации и тем. Для быстрой выгрузки одной версии без подписей выполни из `frontend`

```bash
elyx render elyx/compare.elyx --ref DraftHome --no-annotations -o /tmp/finance-home.png
```

## Переменные окружения

В файле `.env` укажи адрес твоего Go-бэкенда:

```
VITE_API_URL=http://localhost:8080
```

## Структура

```
src/
├── api/
│   └── api.js              # fetch-обёртки для Go REST API
├── components/
│   ├── Dashboard.jsx       # главный экран (день / неделя / месяц)
│   ├── History.jsx         # история с фильтром Day/Month/Year
│   ├── AddExpense.jsx      # экран добавления с нумпадом
│   └── BottomNav.jsx       # нижняя навигация
├── hooks/
│   └── useTransactions.js  # состояние транзакций + API-вызовы
├── utils/
│   └── format.js           # форматирование чисел, дат, приветствие
├── App.jsx
├── main.jsx
└── index.css
```

## Что ожидает бэкенд

`GET /transactions` → массив объектов:
```json
[{ "id": 1, "amount": 258, "description": "Coffee", "created_at": "2026-04-10T14:06:00Z" }]
```

`POST /transactions` → тело:
```json
{ "amount": 258, "description": "Coffee" }
```

`DELETE /transactions/:id` → 204 No Content

## Важно — CORS

Добавь в Go-бэкенд CORS middleware перед роутами:

```go
import "github.com/go-chi/cors"

r.Use(cors.Handler(cors.Options{
    AllowedOrigins: []string{"http://localhost:5173"},
    AllowedMethods: []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
    AllowedHeaders: []string{"Content-Type"},
}))
```
