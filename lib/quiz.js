/**
 * Quiz Books — игра по книгам библиотеки.
 *
 * Квиз — одна строка в таблице quizzes:
 *   settings  — команды, участники, раунды, время, баллы, приз;
 *   questions — вопросы (книги — ссылками на каталог, с названием на случай удаления книги);
 *   state     — ход игры на экране ведущего: шаг, начисленные баллы, поправки.
 */

export const ROUND_KINDS = {
  emoji: { label: 'Эмодзи', hint: 'Книга зашифрована эмодзи, четыре варианта ответа' },
  plot: { label: 'По сюжету', hint: 'Описание без имён и названий, четыре варианта ответа' },
  clues: { label: 'Три подсказки', hint: 'Подсказки открываются по одной, ответ без вариантов. Чем раньше угадали — тем больше баллов' }
}

export const TEAM_COLORS = ['#1a56db', '#e0a100', '#16a34a', '#db2777', '#7c3aed', '#ea580c']
const TEAM_NAMES = ['Синие', 'Золотые', 'Изумрудные', 'Рубиновые', 'Фиолетовые', 'Оранжевые']
export const DEFAULT_GRADES = ['7', '8', '9', '10', '11']

export const uid = (p = 'x') => `${p}${Math.random().toString(36).slice(2, 9)}`

export function makeTeam(i, players = 5, grades = DEFAULT_GRADES) {
  return {
    id: `t${i + 1}`,
    name: TEAM_NAMES[i] || `Команда ${i + 1}`,
    color: TEAM_COLORS[i % TEAM_COLORS.length],
    members: Array.from({ length: players }, (_, k) => ({ grade: grades[k] || '', name: '' }))
  }
}

export function defaultSettings() {
  return {
    date: '',
    place: 'Библиотека',
    players: 5,
    grades: DEFAULT_GRADES,
    teams: [0, 1, 2].map(i => makeTeam(i)),
    rounds: [
      {
        id: 'r1', kind: 'emoji', title: 'Найди книгу по эмодзи', time: 30, points: 1,
        rules: 'Каждая строка эмодзи — книга из нашей библиотеки. 30 секунд и четыре варианта. Ответ пишите на листе.'
      },
      {
        id: 'r2', kind: 'plot', title: 'Узнай по сюжету', time: 45, points: 2,
        rules: 'Читаем описание без имён и названий. Варианты похожи друг на друга — будьте внимательны.'
      },
      {
        id: 'r3', kind: 'clues', title: 'Три подсказки', time: 60, points: 3,
        rules: 'Подсказки открываются по одной — от самой сложной к самой лёгкой. Угадали после первой — 3 балла, после второй — 2, после третьей — 1.'
      }
    ],
    prize: 'Команда-победитель получает 100 монет Bookify — по 20 каждому участнику',
    sound: true
  }
}

/* ---------- Готовые вопросы по книгам, которые реально берут в нашей библиотеке ---------- */
const B = (book_id, title, author = '') => ({ book_id, title, author })
const ATOM = B(6, 'Атомные привычки', 'Джеймс Клир')
const NAKOP = B(82, 'Накопительный эффект', 'Даррен Харди')
const SEVEN = B(12, '7 навыков высокоэффективных людей', 'Стивен Кови')
const CLUB5 = B(80, 'Клуб 5 часов утра', 'Робин Шарма')
const PRINCE = B(485, 'Маленький принц', 'Антуан де Сент-Экзюпери')
const HP1 = B(586, 'Гарри Поттер и философский камень', 'Дж. К. Роулинг')
const HP3 = B(585, 'Гарри Поттер и узник Азкабана', 'Дж. К. Роулинг')
const HP7 = B(583, 'Гарри Поттер и Дары Смерти', 'Дж. К. Роулинг')
const PERCY = B(592, 'Перси Джексон и Последнее Пророчество', 'Рик Риордан')
const HATIKO = B(938, 'Хатико', 'Луис Пратс')
const GULLIVER = B(1043, 'Путешествия Гулливера', 'Джонатан Свифт')
const OLDMAN = B(510, 'Старик и море', 'Эрнест Хемингуэй')
const ROBINSON = B(991, 'Робинзон Крузо', 'Даниэль Дефо')
const CAPTAIN = B(555, 'Он бес жасар капитан', 'Жюль Верн')
const WORLD80 = B(549, 'Вокруг света в восемьдесят дней', 'Жюль Верн')
const AKAZU = B(1021, 'Ақ Азу', 'Джек Лондон')
const MANI = B(594, 'Пёс по имени Мани', 'Бодо Шефер')
const DRAGON = B(609, 'Повелитель драконов', 'Корнелия Функе')
const ANIMAL = B(999, 'Скотный двор', 'Джордж Оруэлл')
const KOKSEREK = B(1022, 'Көксерек', 'Мұхтар Әуезов')
const BABYLON = B(175, 'Самый богатый человек в Вавилоне', 'Джордж Клейсон')
const HILL = B(14, 'Думай и богатей', 'Наполеон Хилл')
const RICH = B(178, 'Стать богатым может каждый', 'Саидмурод Давлатов')
const MILLION = B(945, 'Думай как миллионер', 'Т. Харв Экер')
const FAMILY = B(995, 'Наша семья', 'Бауыржан Момышұлы')
const VOLOK = B(701, 'Волоколамское шоссе', 'Александр Бек')
const KOZHA = B(606, 'Менің атым Қожа', 'Бердібек Соқпақбаев')
const CLARINET = B(1029, 'Мой брат играет на кларнете', 'Анатолий Алексин')
const LEGEND = B(989, 'Истина и легенда', 'Азильхан Нуршаихов')
const METRO = B(553, 'Метро 2035', 'Дмитрий Глуховский')
const THREE = B(514, 'Три товарища', 'Эрих Мария Ремарк')
const GATSBY = B(915, 'Великий Гэтсби', 'Ф. Скотт Фицджеральд')
const IDIOT = B(1025, 'Идиот', 'Фёдор Достоевский')
const SOULS = B(498, 'Мёртвые души', 'Н. В. Гоголь')
const CUCKOO = B(1033, 'Зов Кукушки', 'Роберт Гэлбрейт')
const HORDE = B(704, 'Золотая Орда', 'Ильяс Есенберлин')
const NOMADS = B(708, 'Кочевники', 'Ильяс Есенберлин')
const STEPPE = B(666, 'История степей', 'Султан Акимбеков')
const GENGHIS = B(153, 'Секреты лидерства Чингисхана', 'Джон Мэн')
const TOMSAWYER = B(513, 'Том Сойердің басынан кешкендері', 'Марк Твен')
const ABAI = B(448, 'Абай. Слова назидания', 'Абай Құнанбаев')
const JOBS = B(997, 'Стив Джобс', 'Уолтер Айзексон')
const OYAN = B(501, 'Оян, қазақ', 'Міржақып Дулатов')
const RING = B(940, 'Братство кольца', 'Дж. Р. Р. Толкин')
const WILL = B(982, 'Сила воли', 'Келли Макгонигал')
const IKIGAI = B(993, 'Икигай', 'Кен Моги')
const MUSK = B(50, 'Илон Маск', 'Уолтер Айзексон')

const choice = (round, prompt, options, correct) => ({ id: uid('q'), round, prompt, options, correct, clues: [], answer: null })
const clues = (round, list, answer) => ({ id: uid('q'), round, prompt: '', options: [], correct: 0, clues: list, answer })

export function templateQuestions() {
  return [
    // Раунд 1 — эмодзи: разминка, но варианты с подвохом
    choice('r1', '⚛️ 🔁 📈 ✅', [NAKOP, ATOM, SEVEN, CLUB5], 1),
    choice('r1', '👦 🌹 🦊 🪐', [PRINCE, HP1, HATIKO, GULLIVER], 0),
    choice('r1', '👴 🛶 🐟 🦈 🌊', [ROBINSON, CAPTAIN, OLDMAN, WORLD80], 2),
    choice('r1', '🐕 🚉 ⏳ ❤️', [AKAZU, MANI, DRAGON, HATIKO], 3),
    choice('r1', '⚡ 👓 🧙‍♂️ 💎', [HP3, HP1, HP7, PERCY], 1),
    choice('r1', '🐷 🐴 🐔 🚜 ✊', [ANIMAL, AKAZU, KOKSEREK, HATIKO], 0),
    choice('r1', '🌍 🚂 🚢 ⏱️ 8️⃣0️⃣', [CAPTAIN, GULLIVER, ROBINSON, WORLD80], 3),
    choice('r1', '🦁 🏛️ 💰 🧱 👑', [HILL, BABYLON, RICH, MILLION], 1),

    // Раунд 2 — сюжет: варианты специально похожи (тот же автор, та же тема)
    choice('r2', 'Автобиографическая повесть о детстве будущего героя войны. Мальчик растёт в ауле, а рассказы и мудрость деда и бабушки, их традиции формируют его характер.', [VOLOK, FAMILY, LEGEND, KOZHA], 1),
    choice('r2', 'Осень 1941 года. Батальон молодого командира-казаха из панфиловской дивизии держит оборону под Москвой. Командир учит солдат не бояться смерти, а побеждать.', [FAMILY, LEGEND, VOLOK, METRO], 2),
    choice('r2', 'Германия после Первой мировой войны. Три друга-фронтовика держат маленькую автомастерскую, а один из них влюбляется в девушку, которая тяжело больна.', [THREE, GATSBY, IDIOT, SOULS], 0),
    choice('r2', 'Ловкий приезжий объезжает помещиков губернии и скупает у них… крестьян, которые уже умерли, но всё ещё числятся живыми по бумагам.', [IDIOT, BABYLON, THREE, SOULS], 3),
    choice('r2', 'Таинственный богач каждую неделю устраивает роскошные вечеринки в своём особняке — только ради того, чтобы однажды на одну из них пришла женщина, которую он любил пять лет назад.', [THREE, GATSBY, CUCKOO, IDIOT], 1),
    choice('r2', 'Роман о великой степной державе, созданной потомками Чингисхана: ханы, интриги, войны за власть и постепенный распад империи.', [NOMADS, STEPPE, HORDE, GENGHIS], 2),
    choice('r2', 'Девочка ведёт дневник о старшем брате — талантливом музыканте. Она гордится им и ревнует ко всем, кто становится ему близок, — и из-за этого совершает поступки, о которых потом жалеет.', [KOZHA, CLARINET, TOMSAWYER, HATIKO], 1),
    choice('r2', 'Наполовину волк, наполовину собака рождается в дикой северной глуши. Он проходит через жестокость людей и собачьи бои, но доброта одного человека меняет его.', [KOKSEREK, HATIKO, AKAZU, MANI], 2),

    // Раунд 3 — три подсказки, без вариантов: самое сложное
    clues('r3', [
      'Это не роман и не стихи — сорок пять коротких размышлений.',
      'Автор писал их в последние годы жизни, обращаясь к своему народу: о труде, знании и совести.',
      'Автор — великий казахский поэт и просветитель.'
    ], ABAI),
    clues('r3', [
      'Книга о характере, а не о «быстрых приёмах»: путь от зависимости к независимости и взаимозависимости.',
      'Один из принципов звучит так: «Начинай, представляя конечную цель».',
      'В нашей библиотеке есть и версия этой книги для подростков — её написал сын автора.'
    ], SEVEN),
    clues('r3', [
      'Автор провёл со своим героем больше сорока интервью.',
      'Книга вышла через несколько недель после смерти героя, в 2011 году.',
      'Герой основал компанию в гараже и подарил миру iPhone.'
    ], JOBS),
    clues('r3', [
      'Это сборник стихов, вышедший в 1909 году.',
      'Автора считают одним из лидеров движения «Алаш».',
      'Название — призыв к народу проснуться.'
    ], OYAN),
    clues('r3', [
      'Девять героев отправляются в путь, чтобы уничтожить одну-единственную вещь.',
      'Автор был профессором Оксфорда и придумал для своего мира целые языки.',
      'Хоббит должен донести кольцо до огненной горы.'
    ], RING),
    clues('r3', [
      'Книга выросла из популярного университетского курса в Стэнфорде.',
      'Главная мысль автора-психолога: самоконтроль похож на мышцу — его можно тренировать.',
      'Название — то самое качество, которого не хватает, когда вместо уроков хочется полистать ленту.'
    ], WILL),
    clues('r3', [
      'Автор — японский нейробиолог.',
      'В книге пять опор: начни с малого, освободись от себя, гармония, радость мелочей, жизнь здесь и сейчас.',
      'Это японское слово означает «то, ради чего стоит просыпаться по утрам».'
    ], IKIGAI),
    clues('r3', [
      'Автор этой биографии написал и книгу о герое третьего вопроса этого раунда.',
      'Два года автор ходил за героем по пятам: на заводы, совещания и запуски ракет.',
      'Герой мечтает сделать человечество многопланетным.'
    ], MUSK)
  ]
}

/** Все id книг, на которые ссылается квиз, — чтобы подтянуть обложки. */
export function bookIdsOf(questions = []) {
  const ids = new Set()
  for (const q of questions) {
    for (const o of q.options || []) if (o?.book_id) ids.add(Number(o.book_id))
    if (q.answer?.book_id) ids.add(Number(q.answer.book_id))
  }
  return [...ids].filter(Number.isFinite)
}

const str = (v, max) => String(v ?? '').slice(0, max)
const int = (v, min, max, def) => {
  const n = parseInt(v, 10)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def
}
const book = o => (o && (o.book_id || o.title)
  ? { book_id: o.book_id ? Number(o.book_id) || null : null, title: str(o.title, 200), author: str(o.author, 120) }
  : null)

/** Приводим настройки к ожидаемому виду: лимиты на количество и длину. */
export function cleanSettings(s = {}) {
  const d = defaultSettings()
  const players = int(s.players, 1, 10, d.players)
  const grades = Array.isArray(s.grades) ? s.grades.slice(0, 10).map(g => str(g, 12)) : d.grades
  const teams = (Array.isArray(s.teams) && s.teams.length ? s.teams : d.teams).slice(0, 6).map((t, i) => ({
    id: str(t.id || `t${i + 1}`, 20),
    name: str(t.name || `Команда ${i + 1}`, 40),
    color: /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : TEAM_COLORS[i % TEAM_COLORS.length],
    members: Array.from({ length: players }, (_, k) => ({
      grade: str(t.members?.[k]?.grade ?? grades[k] ?? '', 12),
      name: str(t.members?.[k]?.name, 60)
    }))
  }))
  const rounds = (Array.isArray(s.rounds) && s.rounds.length ? s.rounds : d.rounds).slice(0, 6).map((r, i) => ({
    id: str(r.id || `r${i + 1}`, 20),
    kind: ROUND_KINDS[r.kind] ? r.kind : 'emoji',
    title: str(r.title || `Раунд ${i + 1}`, 80),
    rules: str(r.rules, 400),
    time: int(r.time, 5, 600, 30),
    points: int(r.points, 1, 10, 1)
  }))
  return {
    date: str(s.date, 40),
    place: str(s.place, 80),
    players,
    grades,
    teams,
    rounds,
    prize: str(s.prize, 200),
    sound: s.sound !== false
  }
}

export function cleanQuestions(list = [], rounds = []) {
  const ids = new Set(rounds.map(r => r.id))
  return (Array.isArray(list) ? list : []).slice(0, 200).filter(q => ids.has(q.round)).map(q => ({
    id: str(q.id || uid('q'), 24),
    round: q.round,
    prompt: str(q.prompt, 600),
    options: (Array.isArray(q.options) ? q.options : []).slice(0, 6).map(book).filter(Boolean),
    correct: int(q.correct, 0, 5, 0),
    clues: (Array.isArray(q.clues) ? q.clues : []).slice(0, 5).map(c => str(c, 300)),
    answer: book(q.answer)
  }))
}

/** Ход игры: только то, что нужно экрану ведущего. */
export function cleanState(s = {}) {
  const awarded = {}
  for (const [qid, teams] of Object.entries(s.awarded || {}).slice(0, 300)) {
    awarded[str(qid, 24)] = {}
    for (const [tid, pts] of Object.entries(teams || {}).slice(0, 6)) awarded[str(qid, 24)][str(tid, 20)] = int(pts, -20, 20, 0)
  }
  const adjust = {}
  for (const [tid, pts] of Object.entries(s.adjust || {}).slice(0, 6)) adjust[str(tid, 20)] = int(pts, -200, 200, 0)
  return {
    step: int(s.step, 0, 1000, 0),
    revealed: !!s.revealed,
    clue: int(s.clue, 1, 5, 1),
    awarded,
    adjust,
    started_at: s.started_at ? str(s.started_at, 40) : null
  }
}
