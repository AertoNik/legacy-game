/* LEGACY — static game data (content definitions). All values are virtual. */
'use strict';
L.D = {};

L.D.PALETTE = {
  emerald: '#163B32', graphite: '#171C22', cream: '#F1E7D5', gold: '#C5A36A',
  burgundy: '#702F3C', navy: '#22344B', brown: '#795640'
};

/* ---------- Countries ---------- */
L.D.COUNTRIES = {
  it: {
    name: { ru: 'Италия', en: 'Italy' }, city: { ru: 'Порто Серено', en: 'Porto Sereno' },
    walls: ['#EBC79B', '#E0A877', '#F2DDB9', '#D79466', '#EFC28E', '#E7B484'],
    roofType: 'terra', roof: '#B4583C', trim: '#F6EBD7', shutter: '#3F6B55', tree: 'cypress',
    ground: '#9DB070', ground2: '#8FA563', plaza: '#E2CFA9', accent: '#702F3C',
    mods: { hospitality: 1.15, leisure: 1.05 },
    desc: { ru: 'Гостеприимство и кухня: кофейни, рестораны и отели +15%, клубы +5%.', en: 'Hospitality & cuisine: cafés, restaurants and hotels +15%, clubs +5%.' }
  },
  fr: {
    name: { ru: 'Франция', en: 'France' }, city: { ru: 'Сен-Лорель', en: 'Saint-Laurel' },
    walls: ['#EFE5D2', '#E6D7BC', '#DCCBAE', '#F3EBDB', '#E9DCC4'],
    roofType: 'mansard', roof: '#55667A', trim: '#FFFFFF', shutter: '#22344B', tree: 'plane',
    ground: '#A3B276', ground2: '#94A569', plaza: '#DCD3C0', accent: '#22344B',
    mods: { retail: 1.12, civic: 1.10, hospitality: 1.05 },
    desc: { ru: 'Стиль и дипломатия: торговля +12%, общественные организации +10%, престиж от образа выше.', en: 'Style & diplomacy: retail +12%, civic organizations +10%, higher prestige from attire.' }
  },
  uk: {
    name: { ru: 'Великобритания', en: 'United Kingdom' }, city: { ru: 'Эшфорд-Вэйл', en: 'Ashford Vale' },
    walls: ['#A65846', '#9A4C3C', '#EDE6D8', '#B2634F', '#E4DCCB'],
    roofType: 'slate', roof: '#454E59', trim: '#F4F0E6', shutter: '#163B32', tree: 'oak',
    ground: '#8CAA6B', ground2: '#7F9D5F', plaza: '#CFC8BB', accent: '#163B32',
    mods: { finance: 1.18, leisure: 1.05 },
    desc: { ru: 'Финансовый центр: финансовые компании +18%, клубы +5%.', en: 'Financial hub: finance firms +18%, clubs +5%.' }
  },
  us: {
    name: { ru: 'США', en: 'USA' }, city: { ru: 'Харбор-Сити', en: 'Harbor City' },
    walls: ['#C9B79E', '#9FB3C4', '#B8735A', '#D8CDBB', '#8DA2B6'],
    roofType: 'flat', roof: '#5B5F66', trim: '#EDEDED', shutter: '#22344B', tree: 'maple',
    ground: '#93AE6E', ground2: '#86A262', plaza: '#D4CEC4', accent: '#22344B',
    mods: { tech: 1.18, retail: 1.08 },
    desc: { ru: 'Технологии и рынок: технологические компании +18%, торговля +8%.', en: 'Tech & markets: tech companies +18%, retail +8%.' }
  }
};

/* ---------- Specializations ---------- */
L.D.SPECS = {
  entrepreneur: {
    name: { ru: 'Предприниматель', en: 'Entrepreneur' }, color: '#C5A36A', icon: 'briefcase',
    perks: { incomeMult: 1.10, upgradeDisc: 0.10, cardBonus: { contract: 1.2 } }, stats: { ent: 2 }, startCards: ['staged_payment'],
    desc: { ru: '+10% доход бизнеса, −10% к стоимости улучшений, договорные карты +20%.', en: '+10% business income, −10% upgrade cost, contract cards +20%.' }
  },
  politician: {
    name: { ru: 'Политик', en: 'Politician' }, color: '#22344B', icon: 'podium',
    perks: { prestigeMult: 1.2, cardBonus: { diplomatic: 1.25 }, allianceBonus: 10 }, stats: { cha: 2 }, startCards: ['active_listening'],
    desc: { ru: '+20% престижа, дипломатические карты +25%, союзы заключаются легче.', en: '+20% prestige, diplomatic cards +25%, alliances are easier.' }
  },
  syndicate: {
    name: { ru: 'Мафиози', en: 'Mafioso' }, color: '#702F3C', icon: 'rose',
    perks: { cardBonus: { influence: 1.25 }, hardTension: 0.6, startTrustPenalty: 0 }, stats: { cha: 1, dis: 1 }, startCards: ['competence'],
    desc: { ru: 'Вымышленная теневая роль: карты влияния +25%, «Жёсткая позиция» вызывает меньше напряжения.', en: 'Fictional shadow role: influence cards +25%, Hard Stance causes less tension.' }
  },
  financier: {
    name: { ru: 'Финансист', en: 'Financier' }, color: '#163B32', icon: 'chart',
    perks: { dividendMult: 1.2, cardBonus: { analytic: 1.25 }, revealFloor: true }, stats: { int: 2 }, startCards: ['financial_argument'],
    desc: { ru: '+20% дивиденды с долей, аналитические карты +25%, видит минимальную цену оппонента.', en: '+20% stake dividends, analytic cards +25%, sees opponent price floor.' }
  },
  innovator: {
    name: { ru: 'Инноватор', en: 'Innovator' }, color: '#3E7C8C', icon: 'bulb',
    perks: { effBonus: 0.08, cardBonus: { strategic: 1.25 }, techMult: 1.12 }, stats: { edu: 1, int: 1 }, startCards: ['long_term'],
    desc: { ru: '+8% эффективность компаний, технологический бизнес +12%, стратегические карты +25%.', en: '+8% company efficiency, tech businesses +12%, strategic cards +25%.' }
  }
};

/* ---------- Stats ---------- */
L.D.STATS = {
  int: { name: { ru: 'Интеллект', en: 'Intelligence' }, icon: 'brain', color: '#4A7BA6', use: { ru: 'Аналитические карты, точный прогноз эффектов карт (от 3).', en: 'Analytic cards, exact card previews (3+).' } },
  dis: { name: { ru: 'Дисциплина', en: 'Discipline' }, icon: 'shield', color: '#2F6B57', use: { ru: 'Перенос 1 очка действия (от 4), повторная раздача (от 8).', en: 'Carry over 1 AP (4+), redraw hand (8+).' } },
  end: { name: { ru: 'Выносливость', en: 'Endurance' }, icon: 'heart', color: '#A04A55', use: { ru: 'Меньше напряжения в переговорах, +1 раунд (от 6).', en: 'Less tension in talks, +1 round (6+).' } },
  cha: { name: { ru: 'Харизма', en: 'Charisma' }, icon: 'chat', color: '#B07A3C', use: { ru: 'Дипломатические карты, стартовое доверие.', en: 'Diplomatic cards, starting trust.' } },
  ent: { name: { ru: 'Предпринимательство', en: 'Entrepreneurship' }, icon: 'briefcase', color: '#795640', use: { ru: 'Договорные карты, +1% дохода бизнеса за пункт (макс. 20%).', en: 'Contract cards, +1% business income per point (max 20%).' } },
  edu: { name: { ru: 'Образованность', en: 'Education' }, icon: 'book', color: '#6A5A8C', use: { ru: 'Стратегические карты, −1% к стоимости улучшений за пункт (макс. 15%).', en: 'Strategic cards, −1% upgrade cost per point (max 15%).' } }
};

L.D.RANKS = [
  { p: 0, name: { ru: 'Новичок', en: 'Novice' } },
  { p: 50, name: { ru: 'Амбициозный', en: 'Ambitious' } },
  { p: 150, name: { ru: 'Перспективный', en: 'Promising' } },
  { p: 400, name: { ru: 'Влиятельный', en: 'Influential' } },
  { p: 900, name: { ru: 'Представитель элиты', en: 'Elite' } },
  { p: 2000, name: { ru: 'Магнат', en: 'Magnate' } },
  { p: 4500, name: { ru: 'Легенда', en: 'Legend' } }
];

/* ---------- Task categories & presets ---------- */
L.D.TASK_CATS = {
  health: { name: { ru: 'Здоровье', en: 'Health' }, icon: 'heart', color: '#A04A55' },
  sport: { name: { ru: 'Спорт', en: 'Sport' }, icon: 'dumbbell', color: '#B5603E' },
  education: { name: { ru: 'Образование', en: 'Education' }, icon: 'cap', color: '#6A5A8C' },
  reading: { name: { ru: 'Чтение', en: 'Reading' }, icon: 'book', color: '#4A7BA6' },
  work: { name: { ru: 'Работа', en: 'Work' }, icon: 'briefcase', color: '#795640' },
  business: { name: { ru: 'Бизнес', en: 'Business' }, icon: 'chart', color: '#C5A36A' },
  productivity: { name: { ru: 'Продуктивность', en: 'Productivity' }, icon: 'target', color: '#2F6B57' },
  discipline: { name: { ru: 'Дисциплина', en: 'Discipline' }, icon: 'shield', color: '#22344B' },
  personal: { name: { ru: 'Личное развитие', en: 'Personal growth' }, icon: 'spark', color: '#B07A3C' },
  recovery: { name: { ru: 'Отдых', en: 'Recovery' }, icon: 'leaf', color: '#5E8C61' }
};

// diff: 1 easy, 2 medium, 3 hard. min: suggested focus minutes (0 = no timer)
L.D.TASKS = [
  { id: 't_read20', cat: 'reading', reward: 150, stat: 'int', diff: 1, min: 25, period: 'daily', t: { ru: 'Прочитать 20 страниц', en: 'Read 20 pages' } },
  { id: 't_workout', cat: 'sport', reward: 250, stat: 'end', diff: 2, min: 45, period: 'daily', t: { ru: 'Провести тренировку', en: 'Do a workout' } },
  { id: 't_lang30', cat: 'education', reward: 200, stat: 'edu', diff: 2, min: 30, period: 'daily', t: { ru: 'Изучать язык 30 минут', en: 'Study a language for 30 min' } },
  { id: 't_deep60', cat: 'work', reward: 300, stat: 'dis', diff: 2, min: 60, period: 'daily', t: { ru: 'Продуктивно работать 60 минут', en: 'Deep work for 60 minutes' } },
  { id: 't_project', cat: 'business', reward: 400, stat: 'ent', diff: 3, min: 60, period: 'daily', t: { ru: 'Поработать над своим проектом', en: 'Work on your own project' } },
  { id: 't_water', cat: 'health', reward: 100, stat: 'end', diff: 1, min: 0, period: 'daily', t: { ru: 'Выпить 2 литра воды', en: 'Drink 2 liters of water' } },
  { id: 't_sleep', cat: 'health', reward: 150, stat: 'end', diff: 1, min: 0, period: 'daily', t: { ru: 'Спать не менее 7 часов', en: 'Sleep at least 7 hours' } },
  { id: 't_steps', cat: 'sport', reward: 200, stat: 'end', diff: 2, min: 0, period: 'daily', t: { ru: 'Пройти 10 000 шагов', en: 'Walk 10,000 steps' } },
  { id: 't_course', cat: 'education', reward: 250, stat: 'edu', diff: 2, min: 40, period: 'daily', t: { ru: 'Пройти урок онлайн-курса', en: 'Complete an online course lesson' } },
  { id: 't_network', cat: 'business', reward: 250, stat: 'cha', diff: 2, min: 0, period: 'daily', t: { ru: 'Написать новому деловому контакту', en: 'Reach out to a new business contact' } },
  { id: 't_plan', cat: 'productivity', reward: 100, stat: 'dis', diff: 1, min: 10, period: 'daily', t: { ru: 'Спланировать завтрашний день', en: 'Plan tomorrow' } },
  { id: 't_inbox', cat: 'productivity', reward: 150, stat: 'dis', diff: 1, min: 20, period: 'daily', t: { ru: 'Разобрать входящие', en: 'Clear your inbox' } },
  { id: 't_nosocial', cat: 'discipline', reward: 200, stat: 'dis', diff: 2, min: 0, period: 'daily', t: { ru: 'Без соцсетей до полудня', en: 'No social media until noon' } },
  { id: 't_early', cat: 'discipline', reward: 200, stat: 'dis', diff: 2, min: 0, period: 'daily', t: { ru: 'Подъём до 7:00', en: 'Wake up before 7:00' } },
  { id: 't_journal', cat: 'personal', reward: 120, stat: 'int', diff: 1, min: 10, period: 'daily', t: { ru: 'Дневник рефлексии — 10 минут', en: 'Reflection journal — 10 min' } },
  { id: 't_speech', cat: 'personal', reward: 250, stat: 'cha', diff: 2, min: 15, period: 'daily', t: { ru: 'Практика публичной речи', en: 'Practice public speaking' } },
  { id: 't_walk', cat: 'recovery', reward: 120, stat: 'end', diff: 1, min: 30, period: 'daily', t: { ru: 'Прогулка на свежем воздухе', en: 'Walk outside' } },
  { id: 't_meditate', cat: 'recovery', reward: 120, stat: 'dis', diff: 1, min: 10, period: 'daily', t: { ru: 'Медитация 10 минут', en: 'Meditate for 10 minutes' } },
  { id: 't_detox', cat: 'recovery', reward: 150, stat: 'dis', diff: 1, min: 0, period: 'daily', t: { ru: 'Вечер без экранов', en: 'Screen-free evening' } },
  { id: 'w_goal', cat: 'productivity', reward: 1500, stat: 'dis', diff: 3, min: 0, period: 'weekly', prestige: 10, xp: 150, t: { ru: 'Выполнить недельную цель', en: 'Complete your weekly goal' } },
  { id: 'w_book', cat: 'reading', reward: 1200, stat: 'int', diff: 3, min: 0, period: 'weekly', prestige: 6, xp: 120, t: { ru: 'Дочитать книгу', en: 'Finish a book' } },
  { id: 'w_train3', cat: 'sport', reward: 900, stat: 'end', diff: 3, min: 0, period: 'weekly', prestige: 5, xp: 100, t: { ru: 'Три тренировки за неделю', en: 'Three workouts this week' } },
  { id: 'w_review', cat: 'productivity', reward: 600, stat: 'dis', diff: 2, min: 30, period: 'weekly', prestige: 4, xp: 80, t: { ru: 'Недельный обзор и план', en: 'Weekly review & plan' } },
  { id: 'w_meet', cat: 'business', reward: 1000, stat: 'cha', diff: 3, min: 0, period: 'weekly', prestige: 6, xp: 110, t: { ru: 'Провести деловую встречу', en: 'Hold a business meeting' } },
  // comeback tasks (shown after absence)
  { id: 'c_return', cat: 'personal', reward: 300, stat: 'dis', diff: 1, min: 0, period: 'daily', comeback: true, t: { ru: 'Возвращение: одна маленькая победа', en: 'Comeback: one small win' } },
  { id: 'c_review', cat: 'productivity', reward: 250, stat: 'int', diff: 1, min: 15, period: 'daily', comeback: true, t: { ru: 'Возвращение: пересмотреть цели', en: 'Comeback: revisit your goals' } }
];
L.D.DEFAULT_TASKS = ['t_read20', 't_workout', 't_lang30', 't_deep60', 't_project', 't_plan', 'w_goal', 'w_book'];
L.D.DIFF = {
  1: { xp: 15, prestige: 0, custom: 120, name: { ru: 'Лёгкая', en: 'Easy' } },
  2: { xp: 25, prestige: 1, custom: 220, name: { ru: 'Средняя', en: 'Medium' } },
  3: { xp: 40, prestige: 2, custom: 320, name: { ru: 'Сложная', en: 'Hard' } }
};
L.D.LIMITS = { customActive: 6, customPerDay: 3, dailyCapBase: 2000, dailyCapPerLevel: 150, dailyCapMax: 5000 };
// Alpha 2.0: stat growth limits per calendar day (protects against farming; money cap above stays separate)
L.D.STAT_LIMITS = { perStatDay: 3, totalDay: 10 };
// long-term progression stages = the four tiers of the player's own specialization path (see L.Biz.stage)
L.D.STAGES = [
  { id: 's1', tier: 1, name: { ru: 'Первый шаг', en: 'First step' } },
  { id: 's2', tier: 2, name: { ru: 'Своё дело', en: 'Own venture' } },
  { id: 's3', tier: 3, name: { ru: 'Крупный игрок', en: 'Major player' } },
  { id: 's4', tier: 4, name: { ru: 'Империя', en: 'Empire' } }
];

/* ---------- Alpha 3.0: specialization paths (Codex building pack 01) ---------- */
// game specialization → Codex faction, its own 4-step chain, its profile resource and key stats
L.D.PATHS = {
  entrepreneur: { fac: 'entrepreneur', chain: ['E01', 'E02', 'E03', 'E04'], res: 'clients', key: ['ent', 'dis', 'cha'],
    focus: { ru: 'Коммерция, клиенты и персонал', en: 'Commerce, customers and staff' } },
  syndicate: { fac: 'syndicate', chain: ['M01', 'M02', 'M03', 'M04'], res: 'influence', key: ['cha', 'int', 'dis'],
    focus: { ru: 'Влияние, закрытые клубы, связи и сеть заведений (вымышленная роль)', en: 'Influence, private clubs, connections and a venue network (fictional role)' } },
  financier: { fac: 'finance', chain: ['F01', 'F02', 'F03', 'F04'], res: 'rating', key: ['int', 'edu', 'ent'],
    focus: { ru: 'Капитал, виртуальные инвестиции, финансовые услуги и доли', en: 'Capital, virtual investments, financial services and stakes' } },
  politician: { fac: 'politics', chain: ['P01', 'P02', 'P03', 'P04'], res: 'support', key: ['cha', 'edu', 'int'],
    focus: { ru: 'Репутация, общественное влияние и дипломатия', en: 'Reputation, public influence and diplomacy' } },
  innovator: { fac: 'innovator', chain: ['I01', 'I02', 'I03', 'I04'], res: 'research', key: ['int', 'dis', 'edu'],
    focus: { ru: 'Исследования, технологии и продукты', en: 'Research, technology and products' } }
};
L.D.PATH_ORDER = ['entrepreneur', 'syndicate', 'financier', 'politician', 'innovator'];
// profile resources: produced by the path's enterprises (per hour, while they work), counted for life (`earned`) for unlocks
L.D.RES = {
  clients: { icon: 'people', name: { ru: 'Клиентская база', en: 'Customer base' },
    use: { ru: '+1% к доходу ваших предприятий за каждые 150 клиентов (до +20%).', en: '+1% income of your enterprises per 150 customers (up to +20%).' } },
  influence: { icon: 'rose', name: { ru: 'Влияние', en: 'Influence' },
    use: { ru: 'Сеть заведений: каждое ваше заведение даёт остальным +6% дохода. Влияние тратится на «Услугу связей» (+12 к отношениям с NPC).', en: 'Venue network: each venue gives the others +6% income. Influence buys “Favour” (+12 relationship with an NPC).' } },
  rating: { icon: 'chart', name: { ru: 'Инвест-рейтинг', en: 'Investment rating' },
    use: { ru: '+1% к дивидендам по долям за каждые 100 очков (до +25%); финансовые компании +4% дохода за каждую вашу долю (до +24%).', en: '+1% stake dividends per 100 points (up to +25%); finance firms +4% income per stake you hold (up to +24%).' } },
  support: { icon: 'podium', name: { ru: 'Общественная поддержка', en: 'Public support' },
    use: { ru: '+1% к поступлениям в бюджет организаций за каждые 120 очков (до +20%). Бюджет организаций отделён от личного капитала.', en: '+1% organization budget inflow per 120 points (up to +20%). The organization budget is separate from personal capital.' } },
  research: { icon: 'bulb', name: { ru: 'Очки исследований', en: 'Research points' },
    use: { ru: 'Тратятся на технологии: постоянные бонусы и условие для следующих компаний.', en: 'Spent on technologies: permanent bonuses and a condition for the next companies.' } }
};

/* ---------- Businesses: the 20 Codex enterprises ---------- */
// inc/exp: $ per hour at level 1, 100% efficiency · pts: profile resource per hour at level 1 · lvl: player level
// req: personal stats (only real tasks raise them) · ach: achievements needed besides money
//   prev = level of the previous enterprise in the chain, res = profile resource earned, staff = staff in your enterprises,
//   contacts, alliances, stakes = other specializations you hold stakes in, techs, inits = public initiatives held, prestige
// fp: Codex footprint in metres (manifest recommended_use.footprint_m), used to fit plots
// budget: true → bought, upgraded and staffed from the political organizations' budget (P02–P04), income goes to that budget
L.D.BUSINESS = {
  E01: { fp: [10.5, 10.8], spec: 'entrepreneur', tier: 1, name: { ru: 'Кофейня', en: 'Coffee House' }, cost: 1200, inc: 32, exp: 10, staff: 2, pts: 6, cat: 'hospitality', lvl: 1, req: { ent: 2 } },
  E02: { fp: [14.9, 13.5], spec: 'entrepreneur', tier: 2, name: { ru: 'Премиальный ресторан', en: 'Premium Restaurant' }, cost: 6500, inc: 135, exp: 48, staff: 4, pts: 18, cat: 'hospitality', lvl: 4, req: { ent: 6, dis: 4 }, ach: { prev: 2, res: 120 } },
  E03: { fp: [13.5, 15.0], spec: 'entrepreneur', tier: 3, name: { ru: 'Бутик-отель', en: 'Boutique Hotel' }, cost: 32000, inc: 540, exp: 210, staff: 7, pts: 55, cat: 'hospitality', lvl: 8, req: { ent: 12, dis: 9, cha: 6 }, ach: { prev: 3, res: 900, staff: 10 } },
  E04: { fp: [25.6, 20.4], spec: 'entrepreneur', tier: 4, name: { ru: 'Торговый центр', en: 'Commercial Center' }, cost: 120000, inc: 1750, exp: 700, staff: 10, pts: 150, cat: 'retail', lvl: 12, req: { ent: 20, dis: 15, cha: 12 }, ach: { prev: 4, res: 4000, staff: 22, stakes: 1 } },

  M01: { fp: [10.5, 10], spec: 'syndicate', tier: 1, name: { ru: 'Бильярдный клуб', en: 'Billiard Club' }, cost: 1500, inc: 34, exp: 12, staff: 2, pts: 4, cat: 'leisure', lvl: 1, req: { cha: 2 } },
  M02: { fp: [13.5, 12], spec: 'syndicate', tier: 2, name: { ru: 'Ночной клуб', en: 'Night Club' }, cost: 8000, inc: 150, exp: 58, staff: 4, pts: 12, cat: 'leisure', lvl: 4, req: { cha: 6, int: 4 }, ach: { prev: 2, res: 80, contacts: 3 } },
  M03: { fp: [15.5, 14.6], spec: 'syndicate', tier: 3, name: { ru: 'Закрытый элитный клуб', en: 'Private Elite Club' }, cost: 36000, inc: 560, exp: 225, staff: 5, pts: 35, cat: 'leisure', lvl: 8, req: { cha: 12, int: 9, dis: 6 }, ach: { prev: 3, res: 600, contacts: 6, prestige: 150 } },
  M04: { fp: [25.4, 21.1], spec: 'syndicate', tier: 4, name: { ru: 'Резиденция синдиката', en: 'Syndicate Residence' }, cost: 130000, inc: 1650, exp: 650, staff: 7, pts: 90, cat: 'leisure', lvl: 12, req: { cha: 20, int: 15, dis: 12 }, ach: { prev: 4, res: 2500, alliances: 1, stakes: 2 } },

  F01: { fp: [10.6, 10.6], spec: 'financier', tier: 1, name: { ru: 'Финансовое бюро', en: 'Financial Office' }, cost: 1800, inc: 28, exp: 9, staff: 2, pts: 3, cat: 'finance', lvl: 1, req: { int: 2 } },
  F02: { fp: [16, 14], spec: 'financier', tier: 2, name: { ru: 'Брокерская компания', en: 'Brokerage Firm' }, cost: 9500, inc: 128, exp: 46, staff: 3, pts: 10, cat: 'finance', lvl: 4, req: { int: 6, edu: 4 }, ach: { prev: 2, res: 70, stakes: 1 } },
  F03: { fp: [19.0, 16.8], spec: 'financier', tier: 3, name: { ru: 'Частный банк', en: 'Private Bank' }, cost: 42000, inc: 490, exp: 190, staff: 5, pts: 30, cat: 'finance', lvl: 8, req: { int: 12, edu: 9, ent: 6 }, ach: { prev: 3, res: 500, stakes: 2 } },
  F04: { fp: [23.5, 21.7], spec: 'financier', tier: 4, name: { ru: 'Штаб инвестиционного фонда', en: 'Investment Fund HQ' }, cost: 140000, inc: 1550, exp: 610, staff: 6, pts: 80, cat: 'finance', lvl: 12, req: { int: 20, edu: 15, ent: 12 }, ach: { prev: 4, res: 2200, stakes: 3, prestige: 500 } },

  P01: { fp: [13.2, 11.0], spec: 'politician', tier: 1, name: { ru: 'Общественная приёмная', en: 'Public Reception Office' }, cost: 1000, inc: 40, exp: 12, staff: 2, pts: 5, cat: 'civic', lvl: 1, req: { cha: 2 }, budget: true },
  P02: { fp: [19.1, 16.25], spec: 'politician', tier: 2, name: { ru: 'Аналитический институт', en: 'Policy Institute' }, cost: 7000, inc: 170, exp: 60, staff: 4, pts: 15, cat: 'civic', lvl: 4, req: { cha: 6, edu: 4 }, ach: { prev: 2, res: 100, prestige: 60 }, budget: true },
  P03: { fp: [21.0, 17.6], spec: 'politician', tier: 3, name: { ru: 'Партийный штаб', en: 'Party Headquarters' }, cost: 30000, inc: 600, exp: 230, staff: 6, pts: 45, cat: 'civic', lvl: 8, req: { cha: 12, edu: 9, int: 6 }, ach: { prev: 3, res: 700, inits: 1, contacts: 5 }, budget: true },
  P04: { fp: [28.6, 23.8], spec: 'politician', tier: 4, name: { ru: 'Дипломатический центр', en: 'Diplomatic Center' }, cost: 110000, inc: 1800, exp: 700, staff: 8, pts: 120, cat: 'civic', lvl: 12, req: { cha: 20, edu: 15, int: 12 }, ach: { prev: 4, res: 3000, alliances: 2, inits: 3 }, budget: true },

  I01: { fp: [11.8, 11.5], spec: 'innovator', tier: 1, name: { ru: 'IT-студия', en: 'IT Studio' }, cost: 1400, inc: 26, exp: 10, staff: 2, pts: 5, cat: 'tech', lvl: 1, req: { int: 2 } },
  I02: { fp: [19.6, 16.3], spec: 'innovator', tier: 2, name: { ru: 'Исследовательская лаборатория', en: 'Research Lab' }, cost: 9000, inc: 118, exp: 48, staff: 4, pts: 15, cat: 'tech', lvl: 4, req: { int: 6, dis: 4 }, ach: { prev: 2, techs: 1 } },
  I03: { fp: [24.7, 19.0], spec: 'innovator', tier: 3, name: { ru: 'Робототехническая компания', en: 'Robotics Company' }, cost: 38000, inc: 520, exp: 210, staff: 6, pts: 40, cat: 'tech', lvl: 8, req: { int: 12, dis: 9, edu: 6 }, ach: { prev: 3, techs: 3 } },
  I04: { fp: [27.6, 22.8], spec: 'innovator', tier: 4, name: { ru: 'Штаб технологической корпорации', en: 'Tech Corporation HQ' }, cost: 135000, inc: 1900, exp: 720, staff: 8, pts: 110, cat: 'tech', lvl: 12, req: { int: 20, dis: 15, edu: 12 }, ach: { prev: 4, techs: 5, stakes: 1 } }
};
L.D.BUSINESS_ORDER = ['E01', 'E02', 'E03', 'E04', 'M01', 'M02', 'M03', 'M04', 'F01', 'F02', 'F03', 'F04', 'P01', 'P02', 'P03', 'P04', 'I01', 'I02', 'I03', 'I04'];
Object.keys(L.D.BUSINESS).forEach((id) => { L.D.BUSINESS[id].id = id; });

// Alpha 2.x enterprises: kept only as "legacy assets" of old saves (income, collection and sale at valuation keep working)
L.D.LEGACY_BIZ = {
  cafe: { name: { ru: 'Кофейня (2.x)', en: 'Coffee House (2.x)' }, cost: 1200, inc: 30, exp: 10, staff: 2, cat: 'hospitality', lvl: 1, legacy: true },
  shop: { name: { ru: 'Небольшой магазин (2.x)', en: 'Corner Shop (2.x)' }, cost: 2500, inc: 56, exp: 18, staff: 3, cat: 'retail', lvl: 2, legacy: true },
  restaurant: { name: { ru: 'Ресторан (2.x)', en: 'Restaurant (2.x)' }, cost: 5000, inc: 104, exp: 36, staff: 4, cat: 'hospitality', lvl: 3, legacy: true },
  boutique: { name: { ru: 'Бутик одежды (2.x)', en: 'Fashion Boutique (2.x)' }, cost: 8000, inc: 160, exp: 56, staff: 3, cat: 'retail', lvl: 4, legacy: true },
  agency: { name: { ru: 'Маркетинговое агентство (2.x)', en: 'Marketing Agency (2.x)' }, cost: 12000, inc: 228, exp: 80, staff: 5, cat: 'tech', lvl: 5, legacy: true },
  autosalon: { name: { ru: 'Автосалон (2.x)', en: 'Car Dealership (2.x)' }, cost: 25000, inc: 430, exp: 160, staff: 5, cat: 'retail', lvl: 7, legacy: true },
  hotel: { name: { ru: 'Отель (2.x)', en: 'Hotel (2.x)' }, cost: 50000, inc: 820, exp: 320, staff: 8, cat: 'hospitality', lvl: 9, legacy: true },
  invest: { name: { ru: 'Инвестиционная компания (2.x)', en: 'Investment Firm (2.x)' }, cost: 100000, inc: 1520, exp: 600, staff: 6, cat: 'finance', lvl: 11, legacy: true }
};
// transparent conversion of old enterprises into the same kind of Codex venue (entrepreneur path only, same concept)
L.D.LEGACY_MAP = { entrepreneur: { cafe: 'E01', restaurant: 'E02', hotel: 'E03' } };
L.D.BIZ_RULES = { maxLevel: 5, storeHours: 8, managerStoreHours: 24, managerFee: 0.12, staffIncome: 0.07, staffWage: 0.035, minOwnShare: 51, maxNpcStake: 49, polSalary: 0.12, favourCost: 30, favourRel: 12 };

/* ---------- Innovator technologies (bought with research points) ---------- */
L.D.TECHS = [
  { id: 'cloud', cost: 60, fx: { eff: 0.05 }, name: { ru: 'Облачная платформа', en: 'Cloud platform' }, desc: { ru: '+5% к эффективности ваших компаний', en: '+5% efficiency of your companies' } },
  { id: 'lab', cost: 150, fx: { pts: 0.15 }, name: { ru: 'Открытая лаборатория', en: 'Open lab' }, desc: { ru: '+15% к очкам исследований', en: '+15% research points' } },
  { id: 'ai', cost: 300, fx: { inc: 0.08 }, name: { ru: 'Прикладной ИИ', en: 'Applied AI' }, desc: { ru: '+8% к доходу ваших компаний', en: '+8% income of your companies' } },
  { id: 'robot', cost: 600, need: 'I02', fx: { exp: 0.10 }, name: { ru: 'Робототехника', en: 'Robotics' }, desc: { ru: '−10% к расходам ваших компаний (нужна лаборатория)', en: '−10% expenses of your companies (needs the lab)' } },
  { id: 'product', cost: 1100, fx: { inc: 0.15 }, name: { ru: 'Запуск продукта', en: 'Product launch' }, desc: { ru: '+15% к доходу ваших компаний', en: '+15% income of your companies' } },
  { id: 'license', cost: 1800, need: 'I03', fx: { div: 0.10 }, name: { ru: 'Лицензирование', en: 'Licensing' }, desc: { ru: '+10% к дивидендам по долям (нужна робототехническая компания)', en: '+10% stake dividends (needs the robotics company)' } }
];

/* ---------- Politician public initiatives (paid from the organizations' budget) ---------- */
// target: the specialization the initiative helps; while active, your stakes in its enterprises pay +15% dividends
L.D.INITIATIVES = [
  { id: 'smallbiz', target: 'entrepreneur', cost: 600, hours: 24, rel: 6, res: 60, prestige: 3, name: { ru: 'Поддержка малого бизнеса', en: 'Small business support' } },
  { id: 'nightlife', target: 'syndicate', cost: 900, hours: 24, rel: 6, res: 80, prestige: 3, name: { ru: 'Программа ночной экономики', en: 'Night economy programme' } },
  { id: 'finforum', target: 'financier', cost: 1500, hours: 24, rel: 6, res: 120, prestige: 5, name: { ru: 'Городской финансовый форум', en: 'City finance forum' } },
  { id: 'techgrant', target: 'innovator', cost: 1200, hours: 24, rel: 6, res: 100, prestige: 4, name: { ru: 'Технологический грант', en: 'Technology grant' } }
];

/* ---------- Cross-specialization synergies (stakes in other paths' enterprises) ---------- */
// full effect from 15% total stake in a path; your own path gives none (that one you run directly)
L.D.SYNERGY = {
  entrepreneur: { fx: 'inc', v: 0.04, name: { ru: 'Клиентский поток', en: 'Customer flow' }, desc: { ru: '+4% к доходу ваших предприятий', en: '+4% income of your enterprises' } },
  syndicate: { fx: 'eff', v: 0.03, name: { ru: 'Деловые связи', en: 'Business connections' }, desc: { ru: '+3% к эффективности', en: '+3% efficiency' } },
  financier: { fx: 'upg', v: 0.06, name: { ru: 'Финансирование', en: 'Financing' }, desc: { ru: '−6% к стоимости улучшений', en: '−6% upgrade cost' } },
  politician: { fx: 'pts', v: 0.10, name: { ru: 'Общественная поддержка', en: 'Public backing' }, desc: { ru: '+10% к профильному ресурсу пути', en: '+10% path resource' } },
  innovator: { fx: 'exp', v: 0.05, name: { ru: 'Технологии', en: 'Technology' }, desc: { ru: '−5% к расходам', en: '−5% expenses' } }
};

/* ---------- Country Visual Presets (Codex buildings, applied in code; GLB files stay untouched) ---------- */
// colours are sRGB; [colour, strength] is mixed into the original value (0 = Codex original, 1 = full replacement).
// wall/stone/brick → base-colour factor of the textured *_Wall / *_Stone / *_Brick materials (texture detail is kept)
// light/dark/accent/accent2 → vertex-colour groups of *_Architectural_Finish (light trims, dark frames, painted accents, green accents)
// brass/glass → colour of *_Brass and *_Glazing (multiplies their vertex colour) · decor → small props at the lot front
// Adding a country = one more entry here (+ L.D.COUNTRIES); nothing else changes.
L.D.COUNTRY_VISUALS = {
  it: { label: { ru: 'Средиземноморье: тёплый крем, терракота, натуральный камень, оливковые и бордовые акценты', en: 'Mediterranean: warm cream, terracotta, natural stone, olive and burgundy accents' },
    wall: ['#E9C49A', 0.38], stone: ['#D8C3A0', 0.28], brick: ['#B65A3C', 0.3],
    light: ['#F4DDBC', 0.3], dark: ['#5B3A2C', 0.45], accent: ['#7E2C38', 0.55], accent2: ['#66713A', 0.6],
    brass: '#D8A85C', glass: '#5A7470', decor: 'it' },
  fr: { label: { ru: 'Париж: светлый камень, крем и приглушённый серо-голубой, аккуратный металл', en: 'Parisian: light stone, cream and muted grey-blue, neat metalwork' },
    wall: ['#EEE5D4', 0.42], stone: ['#E6DDCB', 0.32], brick: ['#CDBBA0', 0.25],
    light: ['#F3EEE3', 0.32], dark: ['#3D4A5E', 0.55], accent: ['#5E7089', 0.6], accent2: ['#7F8F9E', 0.55],
    brass: '#CDB98C', glass: '#5C6E82', decor: 'fr' },
  uk: { label: { ru: 'Британское наследие: красно-коричневый кирпич, камень, тёмно-зелёные и бордовые акценты', en: 'British heritage: red-brown brick, stone, dark green and burgundy accents' },
    wall: ['#9C5846', 0.32], stone: ['#BEB4A2', 0.22], brick: ['#8F4335', 0.4],
    light: ['#EDE5D4', 0.2], dark: ['#1E3A2F', 0.6], accent: ['#6A2733', 0.6], accent2: ['#24473A', 0.6],
    brass: '#B08A4E', glass: '#3F5852', decor: 'uk' },
  us: { label: { ru: 'Деловой город: светлый камень, графит и тёмно-синие акценты, современные вывески', en: 'Business city: light stone, graphite and navy accents, modern signage' },
    wall: ['#D9D3C7', 0.38], stone: ['#CECAC2', 0.32], brick: ['#A06C5A', 0.18],
    light: ['#EEEEEA', 0.3], dark: ['#2A3038', 0.6], accent: ['#22344B', 0.65], accent2: ['#4B5B6C', 0.55],
    brass: '#BCC0C4', glass: '#42586F', decor: 'us' }
};

/* ---------- Property ---------- */
L.D.RESIDENCES = [
  { id: 'res0', tier: 0, price: 0, prestige: 0, lvl: 1, name: { ru: 'Стартовая квартира', en: 'Starter Apartment' } },
  { id: 'res1', tier: 1, price: 4000, prestige: 15, lvl: 3, name: { ru: 'Улучшенная квартира', en: 'Upgraded Apartment' } },
  { id: 'res2', tier: 2, price: 22000, prestige: 60, lvl: 6, name: { ru: 'Пентхаус', en: 'Penthouse' } },
  { id: 'res3', tier: 3, price: 45000, prestige: 120, lvl: 8, name: { ru: 'Загородный дом', en: 'Country House' } },
  { id: 'res4', tier: 4, price: 95000, prestige: 250, lvl: 11, name: { ru: 'Особняк', en: 'Mansion' } },
  { id: 'res5', tier: 5, price: 200000, prestige: 500, lvl: 14, name: { ru: 'Элитная вилла', en: 'Elite Villa' } }
];
L.D.CARS = [
  { id: 'car1', price: 7500, prestige: 20, lvl: 2, color: '#702F3C', kind: 'classic', name: { ru: 'Классическое купе', en: 'Classic Coupé' } },
  { id: 'car2', price: 16000, prestige: 40, lvl: 4, color: '#163B32', kind: 'roadster', name: { ru: 'Родстер', en: 'Roadster' } },
  { id: 'car3', price: 42000, prestige: 90, lvl: 7, color: '#22344B', kind: 'gt', name: { ru: 'Гран-туризмо', en: 'Grand Tourer' } },
  { id: 'car4', price: 88000, prestige: 180, lvl: 10, color: '#C5A36A', kind: 'sport', name: { ru: 'Спортивный GT', en: 'Sport GT' } }
];
L.D.ITEMS = [
  { id: 'cl1', group: 'clothes', price: 1500, prestige: 5, lvl: 1, unlockOutfit: 3, name: { ru: 'Костюм на заказ', en: 'Tailored Suit' } },
  { id: 'cl2', group: 'clothes', price: 3200, prestige: 10, lvl: 3, unlockOutfit: 4, name: { ru: 'Кашемировое пальто', en: 'Cashmere Coat' } },
  { id: 'cl3', group: 'clothes', price: 9000, prestige: 22, lvl: 6, unlockOutfit: 5, name: { ru: 'Фирменный образ', en: 'Signature Attire' } },
  { id: 'wa1', group: 'watch', price: 2000, prestige: 6, lvl: 2, name: { ru: 'Стальные часы', en: 'Steel Watch' } },
  { id: 'wa2', group: 'watch', price: 8500, prestige: 18, lvl: 5, name: { ru: 'Золотые часы', en: 'Gold Watch' } },
  { id: 'wa3', group: 'watch', price: 30000, prestige: 50, lvl: 9, name: { ru: 'Турбийон', en: 'Tourbillon' } },
  { id: 'in1', group: 'interior', price: 6000, prestige: 15, lvl: 3, name: { ru: 'Коллекция живописи', en: 'Art Collection' } },
  { id: 'in2', group: 'interior', price: 12000, prestige: 25, lvl: 6, name: { ru: 'Домашняя библиотека', en: 'Private Library' } },
  { id: 'in3', group: 'interior', price: 25000, prestige: 40, lvl: 9, name: { ru: 'Концертный рояль', en: 'Grand Piano' } }
];

/* ---------- Organizations (fictional) ---------- */
L.D.ORGS = [
  { id: 'aurora', name: { ru: 'Клуб «Аврора»', en: 'Circolo Aurora' }, req: { prestige: 60 }, perk: { income: 0.05 }, color: '#C5A36A',
    desc: { ru: 'Деловой клуб владельцев малого бизнеса. +5% к доходу компаний.', en: 'A club of small business owners. +5% company income.' } },
  { id: 'meridian', name: { ru: 'Форум «Меридиан»', en: 'Meridian Forum' }, req: { specOr: 'politician', cha: 6 }, perk: { diplomatic: 0.1 }, color: '#22344B',
    desc: { ru: 'Площадка общественного диалога. Дипломатические карты +10%.', en: 'A forum for public dialogue. Diplomatic cards +10%.' } },
  { id: 'velvet', name: { ru: 'Бархатный круг', en: 'The Velvet Circle' }, req: { specOr: 'syndicate', prestige: 200 }, perk: { influence: 0.1 }, color: '#702F3C',
    desc: { ru: 'Вымышленная закрытая сеть влияния. Карты влияния +10%.', en: 'A fictional private network of influence. Influence cards +10%.' } },
  { id: 'atlas', name: { ru: 'Гильдия «Атлас»', en: 'Atlas Capital Guild' }, req: { specOr: 'financier', capital: 25000 }, perk: { dividend: 0.1 }, color: '#163B32',
    desc: { ru: 'Объединение инвесторов. +10% к дивидендам с долей.', en: 'An investors’ guild. +10% stake dividends.' } },
  { id: 'forge', name: { ru: 'Коллектив «Кузница»', en: 'Forge Collective' }, req: { specOr: 'innovator', edu: 5 }, perk: { eff: 0.05 }, color: '#3E7C8C',
    desc: { ru: 'Сообщество новаторов. +5% эффективности компаний.', en: 'A community of builders. +5% company efficiency.' } },
  { id: 'lumiere', name: { ru: 'Общество «Люмьер»', en: 'Société Lumière' }, req: { prestige: 900 }, perk: { income: 0.05, prestige: 0.1 }, color: '#F1E7D5',
    desc: { ru: 'Элитное общество. +5% дохода, +10% престижа.', en: 'An elite society. +5% income, +10% prestige.' } }
];

/* ---------- Negotiation: archetypes ---------- */
L.D.ARCHETYPES = {
  pragmatic: { name: { ru: 'Прагматик', en: 'Pragmatist' }, color: '#4A7BA6', reqTrust: 28, maxRisk: 62, floor: 0.9, ask: 1.18, concede: 0.22, tensionSens: 0.9, startTrust: 30,
    likes: { ru: 'Цифры, обоснование цены, выгода', en: 'Numbers, price justification, profit' }, dislikes: { ru: 'Пустые любезности', en: 'Empty pleasantries' } },
  conservative: { name: { ru: 'Консерватор', en: 'Conservative' }, color: '#2F6B57', reqTrust: 45, maxRisk: 36, floor: 0.94, ask: 1.22, concede: 0.15, tensionSens: 1.25, startTrust: 25,
    likes: { ru: 'Гарантии, безопасность, уважение', en: 'Guarantees, safety, respect' }, dislikes: { ru: 'Давление и риск', en: 'Pressure and risk' } },
  ambitious: { name: { ru: 'Амбициозный', en: 'Ambitious' }, color: '#B5603E', reqTrust: 34, maxRisk: 68, floor: 0.92, ask: 1.25, concede: 0.18, tensionSens: 0.95, startTrust: 32,
    likes: { ru: 'Рост, инвестиции, партнёрство', en: 'Growth, investment, partnership' }, dislikes: { ru: 'Мелочный торг', en: 'Petty haggling' } },
  status: { name: { ru: 'Статусный', en: 'Status-driven' }, color: '#C5A36A', reqTrust: 38, maxRisk: 55, floor: 0.95, ask: 1.3, concede: 0.14, tensionSens: 1.1, startTrust: 28,
    likes: { ru: 'Престиж, уважение, репутация', en: 'Prestige, respect, reputation' }, dislikes: { ru: 'Жёсткость и пренебрежение', en: 'Harshness and disregard' } },
  distrustful: { name: { ru: 'Недоверчивый', en: 'Distrustful' }, color: '#702F3C', reqTrust: 55, maxRisk: 42, floor: 0.92, ask: 1.2, concede: 0.12, tensionSens: 1.15, startTrust: 14,
    likes: { ru: 'Доказательства, компетентность, постепенность', en: 'Proof, competence, gradual steps' }, dislikes: { ru: 'Лесть и спешка', en: 'Flattery and haste' } }
};
L.D.ARCH_ORDER = ['pragmatic', 'conservative', 'ambitious', 'status', 'distrustful'];

L.D.INTERESTS = {
  liquidity: { name: { ru: 'Нужна ликвидность', en: 'Needs liquidity' }, boost: ['financial_argument', 'compromise'], dislike: ['staged_payment'] },
  legacy: { name: { ru: 'Думает о наследии', en: 'Thinks about legacy' }, boost: ['long_term', 'partnership'], dislike: ['hard_stance'] },
  security: { name: { ru: 'Ищет безопасность', en: 'Seeks security' }, boost: ['guarantees', 'valuation'], dislike: ['staged_payment'] },
  prestige: { name: { ru: 'Важен статус', en: 'Cares about status' }, boost: ['respect', 'reputation'], dislike: ['hard_stance'] },
  growth: { name: { ru: 'Хочет роста', en: 'Wants growth' }, boost: ['extra_investment', 'mutual_benefit'], dislike: ['compromise'] }
};

/* ---------- Negotiation cards (18) ----------
 aff: affinity per archetype [pragmatic, conservative, ambitious, status, distrustful] from -1..1
 eff: base effects. trust/tension/risk/just(ification)/value(points as % of fair price)
*/
L.D.CARD_CATS = {
  analytic: { name: { ru: 'Аналитика', en: 'Analytic' }, color: '#3D6E94', dark: '#22344B', icon: 'chart' },
  diplomatic: { name: { ru: 'Дипломатия', en: 'Diplomatic' }, color: '#3F7A5E', dark: '#163B32', icon: 'chat' },
  contract: { name: { ru: 'Договор', en: 'Contract' }, color: '#8C6A45', dark: '#5A3F2A', icon: 'scroll' },
  strategic: { name: { ru: 'Стратегия', en: 'Strategy' }, color: '#6A5A8C', dark: '#3B3152', icon: 'compass' },
  influence: { name: { ru: 'Влияние', en: 'Influence' }, color: '#8E3D4B', dark: '#702F3C', icon: 'crown' }
};
L.D.CARDS = {
  market_analysis: { cat: 'analytic', cost: 1, icon: 'chart', unlock: null, aff: [1, .3, 0, -.3, .5],
    eff: { just: 12, tension: -2, risk: -4 }, reveal: 'fair',
    n: { ru: 'Анализ рынка', en: 'Market Analysis' }, d: { ru: 'Обоснование +12, риск −4. Раскрывает рыночную стоимость.', en: 'Justification +12, risk −4. Reveals the fair market value.' } },
  financial_argument: { cat: 'analytic', cost: 2, icon: 'calc', unlock: { int: 3 }, aff: [1, .5, 0, -.5, .6],
    eff: { just: 18, trust: 3 }, needs: 'fair',
    n: { ru: 'Финансовая аргументация', en: 'Financial Argument' }, d: { ru: 'Обоснование +18. Вдвое слабее без раскрытой стоимости.', en: 'Justification +18. Half as strong without a revealed value.' } },
  valuation: { cat: 'analytic', cost: 2, icon: 'scale', unlock: { int: 5 }, aff: [.8, .6, .2, 0, .8],
    eff: { just: 8, risk: -6 }, reveal: 'floor',
    n: { ru: 'Оценка предприятия', en: 'Business Valuation' }, d: { ru: 'Показывает минимальную цену оппонента. Риск −6.', en: 'Reveals the opponent’s price floor. Risk −6.' } },
  rapport: { cat: 'diplomatic', cost: 1, icon: 'handshake', unlock: null, aff: [-.4, .3, .3, .5, -.5],
    eff: { trust: 8, tension: -6 },
    n: { ru: 'Установление контакта', en: 'Build Rapport' }, d: { ru: 'Доверие +8, напряжение −6.', en: 'Trust +8, tension −6.' } },
  common_ground: { cat: 'diplomatic', cost: 1, icon: 'link', unlock: { cha: 2 }, aff: [0, .4, .6, .2, .2],
    eff: { trust: 7, value: 2 },
    n: { ru: 'Общие интересы', en: 'Common Ground' }, d: { ru: 'Доверие +7, ценность +2. Сильнее, если интерес раскрыт.', en: 'Trust +7, value +2. Stronger if the interest is revealed.' } },
  respect: { cat: 'diplomatic', cost: 1, icon: 'laurel', unlock: null, aff: [-.3, .5, 0, 1, 0],
    eff: { trust: 5, tension: -8, risk: -3 },
    n: { ru: 'Проявление уважения', en: 'Show Respect' }, d: { ru: 'Доверие +5, напряжение −8, риск −3. Статусные ценят особенно.', en: 'Trust +5, tension −8, risk −3. Status-driven love it.' } },
  active_listening: { cat: 'diplomatic', cost: 1, icon: 'ear', unlock: { cha: 3 }, aff: [0, .4, .3, .2, .8],
    eff: { trust: 4, tension: -5 }, reveal: 'interest', boostNext: 'diplomatic',
    n: { ru: 'Активное слушание', en: 'Active Listening' }, d: { ru: 'Раскрывает скрытый интерес. Следующая дипломатическая карта +50%.', en: 'Reveals the hidden interest. Next diplomatic card +50%.' } },
  compromise: { cat: 'contract', cost: 1, icon: 'scale', unlock: null, aff: [.3, .5, .2, .3, .3],
    eff: { trust: 10, tension: -12, risk: -5 }, special: 'compromise',
    n: { ru: 'Компромисс', en: 'Compromise' }, d: { ru: 'Сдвигает ваше предложение на 30% к их цене. Доверие +10, напряжение −12, риск −5.', en: 'Moves your offer 30% toward their price. Trust +10, tension −12, risk −5.' } },
  counter_offer: { cat: 'contract', cost: 2, icon: 'swap', unlock: null, aff: [.6, -.2, .2, 0, -.2],
    eff: { tension: 6 }, special: 'counter',
    n: { ru: 'Контрпредложение', en: 'Counter-offer' }, d: { ru: 'Их цена сдвигается к вашей — сила зависит от обоснования. Напряжение +6.', en: 'Their price moves toward yours — strength depends on justification. Tension +6.' } },
  guarantees: { cat: 'contract', cost: 2, icon: 'shield', unlock: { ent: 2 }, aff: [.2, 1, -.2, .2, .7],
    eff: { risk: -18, trust: 5, value: 2 }, cond: 'guarantees',
    n: { ru: 'Гарантии', en: 'Guarantees' }, d: { ru: 'Риск −18, доверие +5. Добавляет условие «Гарантии».', en: 'Risk −18, trust +5. Adds the “Guarantees” term.' } },
  staged_payment: { cat: 'contract', cost: 1, icon: 'steps', unlock: { ent: 4 }, aff: [.3, -.6, .5, 0, -.5],
    eff: { value: 3, risk: 6 }, cond: 'staged',
    n: { ru: 'Поэтапная оплата', en: 'Staged Payment' }, d: { ru: '60% сейчас, 40% через день (+3% к цене). Риск +6, с гарантиями −4.', en: '60% now, 40% in a day (+3% price). Risk +6, with guarantees −4.' } },
  long_term: { cat: 'strategic', cost: 2, icon: 'hourglass', unlock: { edu: 2 }, aff: [-.2, .4, 1, .3, 0],
    eff: { value: 5, trust: 4, risk: -5 }, cond: 'longterm',
    n: { ru: 'Долгосрочное сотрудничество', en: 'Long-term Cooperation' }, d: { ru: 'Ценность +5, доверие +4, риск −5.', en: 'Value +5, trust +4, risk −5.' } },
  mutual_benefit: { cat: 'strategic', cost: 1, icon: 'link', unlock: null, aff: [.4, .3, .6, .2, .2],
    eff: { value: 4, tension: -5, trust: 3, risk: -2 },
    n: { ru: 'Взаимная выгода', en: 'Mutual Benefit' }, d: { ru: 'Ценность +4, напряжение −5, доверие +3, риск −2.', en: 'Value +4, tension −5, trust +3, risk −2.' } },
  partnership: { cat: 'strategic', cost: 3, icon: 'handshake', unlock: { edu: 5 }, aff: [0, -.2, 1, .8, -.6],
    eff: { value: 8, trust: 6 }, cond: 'partnership', reqTrust: 40,
    n: { ru: 'Стратегическое партнёрство', en: 'Strategic Partnership' }, d: { ru: 'Требует доверия 40+. Ценность +8, доверие +6.', en: 'Requires trust 40+. Value +8, trust +6.' } },
  extra_investment: { cat: 'strategic', cost: 2, icon: 'coins', unlock: { ent: 6 }, aff: [.7, .3, 1, .2, .4],
    eff: { value: 9, risk: -4 }, cond: 'invest',
    n: { ru: 'Дополнительные инвестиции', en: 'Extra Investment' }, d: { ru: 'Обязуетесь вложить +10% цены в развитие. Ценность +9.', en: 'Commit +10% of price to growth. Value +9.' } },
  reputation: { cat: 'influence', cost: 1, icon: 'crown', unlock: { prestige: 50 }, aff: [0, .3, .4, 1, -.5],
    eff: { trust: 2, just: 2 }, special: 'reputation',
    n: { ru: 'Репутация', en: 'Reputation' }, d: { ru: 'Сила зависит от вашего престижа относительно оппонента.', en: 'Strength depends on your prestige vs. the opponent’s.' } },
  competence: { cat: 'influence', cost: 2, icon: 'medal', unlock: { int: 4 }, aff: [.5, .4, .5, .3, 1],
    eff: { trust: 4 }, special: 'competence',
    n: { ru: 'Демонстрация компетентности', en: 'Show Competence' }, d: { ru: 'Обоснование растёт от интеллекта и образованности. Доверие +4.', en: 'Justification scales with Intelligence and Education. Trust +4.' } },
  hard_stance: { cat: 'influence', cost: 1, icon: 'fist', unlock: null, aff: [.6, -1, 0, -.6, -.4],
    eff: { just: 14, tension: 18, trust: -8 }, special: 'hard',
    n: { ru: 'Жёсткая позиция', en: 'Hard Stance' }, d: { ru: 'Их цена −12% разрыва. Напряжение +18, доверие −8.', en: 'Their price −12% of the gap. Tension +18, trust −8.' } }
};
L.D.CARD_ORDER = ['market_analysis', 'financial_argument', 'valuation', 'rapport', 'common_ground', 'respect', 'active_listening', 'compromise', 'counter_offer', 'guarantees', 'staged_payment', 'long_term', 'mutual_benefit', 'partnership', 'extra_investment', 'reputation', 'competence', 'hard_stance'];
L.D.STARTER_DECK = ['market_analysis', 'market_analysis', 'rapport', 'rapport', 'respect', 'compromise', 'compromise', 'counter_offer', 'counter_offer', 'mutual_benefit', 'mutual_benefit', 'hard_stance'];
L.D.COMBOS = [
  { id: 'rational', seq: ['market_analysis', 'financial_argument', 'counter_offer'], n: { ru: 'Рациональная стратегия', en: 'Rational Strategy' }, d: { ru: 'Контрпредложение +60% и обоснование +10.', en: 'Counter-offer +60% and justification +10.' } },
  { id: 'trust', seq: ['active_listening', 'common_ground', 'guarantees'], n: { ru: 'Стратегия доверия', en: 'Trust Strategy' }, d: { ru: 'Напряжение −15, риск −12, доверие +6.', en: 'Tension −15, risk −12, trust +6.' } },
  { id: 'longterm', seq: ['mutual_benefit', 'extra_investment', 'partnership'], n: { ru: 'Долгосрочная стратегия', en: 'Long-term Strategy' }, d: { ru: 'Открывает условие «Стратегический союз»: ценность +10.', en: 'Unlocks the “Strategic Alliance” term: value +10.' } },
  { id: 'reputation', seq: ['competence', 'reputation', 'counter_offer'], n: { ru: 'Стратегия репутации', en: 'Reputation Strategy' }, d: { ru: 'Контрпредложение ×1.8, если ваш статус соответствует заявленному.', en: 'Counter-offer ×1.8 if your real status backs the claim.' } }
];
L.D.CONDITIONS = {
  guarantees: { ru: 'Гарантии', en: 'Guarantees' },
  staged: { ru: 'Поэтапная оплата', en: 'Staged payment' },
  longterm: { ru: 'Долгосрочность', en: 'Long-term' },
  partnership: { ru: 'Партнёрство', en: 'Partnership' },
  invest: { ru: 'Инвестиции +10%', en: 'Investment +10%' },
  alliance: { ru: 'Стратегический союз', en: 'Strategic alliance' }
};
L.D.LOCATIONS = [
  { id: 'restaurant', name: { ru: 'Ресторан «Лоджия»', en: 'Loggia Restaurant' } },
  { id: 'club', name: { ru: 'Приватный клуб', en: 'Private Club' } },
  { id: 'terrace', name: { ru: 'Терраса отеля', en: 'Hotel Terrace' } },
  { id: 'office', name: { ru: 'Кабинет', en: 'Executive Office' } }
];

/* ---------- NPC roster (fictional demo characters) ---------- */
L.D.NPCS = [
  ['Lorenzo Vellani', 'm', 'it', 'entrepreneur', 'pragmatic'], ['Chiara Montebruni', 'f', 'it', 'financier', 'conservative'],
  ['Matteo Corsaldi', 'm', 'it', 'politician', 'status'], ['Bianca Torrisi', 'f', 'it', 'innovator', 'ambitious'],
  ['Sofia Arcangeli', 'f', 'it', 'syndicate', 'distrustful'], ['Julien Marceaux', 'm', 'fr', 'entrepreneur', 'ambitious'],
  ['Camille Duverne', 'f', 'fr', 'politician', 'status'], ['Antoine Beaufort', 'm', 'fr', 'financier', 'pragmatic'],
  ['Élodie Varenne', 'f', 'fr', 'innovator', 'conservative'], ['Hugo Saintclair', 'm', 'fr', 'syndicate', 'pragmatic'],
  ['Oliver Ashcombe', 'm', 'uk', 'financier', 'conservative'], ['Charlotte Pennworth', 'f', 'uk', 'entrepreneur', 'distrustful'],
  ['Edward Blakemoor', 'm', 'uk', 'politician', 'conservative'], ['Imogen Hartley', 'f', 'uk', 'innovator', 'ambitious'],
  ['Harriet Wexford', 'f', 'uk', 'syndicate', 'status'], ['Ethan Caldwell', 'm', 'us', 'entrepreneur', 'ambitious'],
  ['Madison Reyes', 'f', 'us', 'financier', 'pragmatic'], ['Marcus Holloway', 'm', 'us', 'syndicate', 'distrustful'],
  ['Avery Lin', 'f', 'us', 'innovator', 'pragmatic'], ['Daniel Okafor', 'm', 'us', 'politician', 'ambitious'],
  ['Grace Whitaker', 'f', 'us', 'entrepreneur', 'status'], ['Rafael Domenici', 'm', 'it', 'entrepreneur', 'conservative'],
  ['Noémie Castel', 'f', 'fr', 'entrepreneur', 'distrustful'], ['Theo Ramsdale', 'm', 'uk', 'entrepreneur', 'pragmatic']
];
L.D.NPC_BIZ_NAMES = {
  E01: ['Caffè Orsini', 'Café Lumen', 'The Copper Kettle', 'Brew & Bloom'], E02: ['Trattoria Velluto', 'Le Jardin Doré', 'The Ivory Table', 'Oak & Ember'],
  E03: ['Hotel Belvedere', 'Le Grand Rivage', 'The Ashcombe', 'Harborview Hotel'], E04: ['Galleria Sole', 'Passage Lumière', 'Kingsgate Arcade', 'Harbor Commons'],
  M01: ['Circolo Stecca', 'Le Billard Noir', 'The Green Baize', 'Corner Pocket Club'], M02: ['Velluto Notte', 'Le Néon Violet', 'The Gilded Marquee', 'Midnight Deco'],
  M03: ['Circolo Aurelio', 'Cercle Saint-Roch', 'The Ravensworth', 'Harbor Members Club'], M04: ['Palazzo Corvino', 'Domaine Valcourt', 'Blackmoor House', 'Hollow Oak Residence'],
  F01: ['Studio Bruni & Co.', 'Bureau Duval', 'Pennworth Advisory', 'Reyes Financial'], F02: ['Borsa Montebruni', 'Courtage Beaufort', 'Ashcombe Brokers', 'Atlas Brokerage'],
  F03: ['Banca Serena', 'Banque Valmont', 'Hartley Private Bank', 'Harbor Trust Bank'], F04: ['Montebruni Capital', 'Beaufort Partners', 'Ashcombe Trust', 'Atlas Holdings'],
  P01: ['Sportello Civico', 'Maison du Citoyen', 'Ashford Civic Desk', 'Harbor Community Office'], P02: ['Istituto Prospettiva', 'Institut Lumière', 'Wexford Policy Institute', 'Harbor Policy Lab'],
  P03: ['Sede Nuova Via', 'Siège Horizon', 'Westgate House', 'Harbor Forward HQ'], P04: ['Centro Diplomatico Sereno', 'Palais des Accords', 'Ashford Diplomatic Court', 'Harbor Diplomatic Center'],
  I01: ['Studio Arcano', 'Pixel Lumen', 'Northlight Studio', 'Brightline Labs'], I02: ['Laboratorio Orsa', 'Labo Clairval', 'Hartley Research', 'Prisma Lab'],
  I03: ['Robotica Serena', 'Atelier Mécanique', 'Ashcombe Robotics', 'Velocity Robotics'], I04: ['Arcano Tech', 'Lumière Technologies', 'Albion Dynamics', 'Atlas Tech Corp']
};
L.D.NPC_TRAITS = [
  { ru: 'Ценит пунктуальность и подготовку.', en: 'Values punctuality and preparation.' },
  { ru: 'Любит обсуждать перспективы за чашкой эспрессо.', en: 'Likes to discuss prospects over espresso.' },
  { ru: 'Известен(на) аккуратностью в договорах.', en: 'Known for careful contracts.' },
  { ru: 'Быстро принимает решения, если видит рост.', en: 'Decides fast when growth is visible.' },
  { ru: 'Не прощает нарушенных обещаний.', en: 'Never forgives broken promises.' },
  { ru: 'Собирает связи в деловых клубах.', en: 'Builds connections in business clubs.' }
];
