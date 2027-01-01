(() => {
  'use strict';

  const STORAGE_KEY = 'yap_sou_la_v4';
  const APP_VERSION = 'v12';
  const CURRENCY = 'HK$';

  const TUTORIAL_IMAGES = {
    step1: './tutorial/step1_overview.webp',
    step2: './tutorial/step2_quickadd.webp',
    step3: './tutorial/step3_budget.webp',
    step4: './tutorial/step4_calendar.webp',
    step5: './tutorial/step5_charts.webp'
  };

  const EMOJI_PRESETS = [
    '🍜','☕','🚇','🏠','🧻','🛍️','🎬','📱','🛡️','🧾','💊','✈️','📦','🎮',
    '📈','🏛️','💼','📊','💎','💰','🎁','⚡','🏦','💳','🚗','🍽️','🏋️','🧑','✨'
  ];

  const COLOR_PRESETS = [
    '#1E3A5F','#0F8A5F','#1D6FA5','#EA580C','#4F46E5','#DB2777',
    '#9333EA','#B45309','#C94038','#0891B2','#65A30D','#475569'
  ];

  // ---------- Date & Cycle Math ----------
  function round2(n) { return Math.round((Number(n) + Number.EPSILON) * 100) / 100; }
  function pad2(n) { return String(n).padStart(2, '0'); }

  function toDateStr(d) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function parseDateStr(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function addDays(dateStr, delta) {
    const d = parseDateStr(dateStr);
    d.setDate(d.getDate() + delta);
    return toDateStr(d);
  }

  function diffDaysInclusive(startStr, endStr) {
    const a = parseDateStr(startStr);
    const b = parseDateStr(endStr);
    return Math.round((b - a) / 86400000) + 1;
  }

  function getTodayDateStr() { return toDateStr(new Date()); }
  function parseYM(ym) { const [y, m] = ym.split('-').map(Number); return { y, m }; }
  function formatYM(y, m) { return `${y}-${pad2(m)}`; }

  function addMonths(ym, delta) {
    const { y, m } = parseYM(ym);
    const total = y * 12 + (m - 1) + delta;
    return formatYM(Math.floor(total / 12), ((total % 12) + 12) % 12 + 1);
  }

  function monthDiff(a, b) {
    const pa = parseYM(a), pb = parseYM(b);
    return (pb.y - pa.y) * 12 + (pb.m - pa.m);
  }

  function daysInMonth(ym) {
    const { y, m } = parseYM(ym);
    return new Date(y, m, 0).getDate();
  }

  function getCycleBounds(cycleYM, startDay = 1) {
    const sd = Math.min(31, Math.max(1, Number(startDay) || 1));
    if (sd === 1) {
      return {
        start: `${cycleYM}-01`,
        end: `${cycleYM}-${pad2(daysInMonth(cycleYM))}`
      };
    }
    if (sd <= 15) {
      const start = `${cycleYM}-${pad2(Math.min(sd, daysInMonth(cycleYM)))}`;
      const nextM = addMonths(cycleYM, 1);
      const nextStart = `${nextM}-${pad2(Math.min(sd, daysInMonth(nextM)))}`;
      return { start, end: addDays(nextStart, -1) };
    }
    const prevM = addMonths(cycleYM, -1);
    const start = `${prevM}-${pad2(Math.min(sd, daysInMonth(prevM)))}`;
    const curStart = `${cycleYM}-${pad2(Math.min(sd, daysInMonth(cycleYM)))}`;
    return { start, end: addDays(curStart, -1) };
  }

  function getCycleForDate(dateStr, startDay = 1) {
    const ym = dateStr.slice(0, 7);
    for (const candidate of [addMonths(ym, -1), ym, addMonths(ym, 1)]) {
      const b = getCycleBounds(candidate, startDay);
      if (dateStr >= b.start && dateStr <= b.end) return candidate;
    }
    return ym;
  }

  function getDateInCycleForDay(cycleYM, dayOfMonth, startDay = 1) {
    const b = getCycleBounds(cycleYM, startDay);
    const targetDay = Math.min(31, Math.max(1, Number(dayOfMonth) || 1));
    let cur = b.start;
    let guard = 0;
    let closest = b.start;
    while (cur <= b.end && guard < 40) {
      guard++;
      const dNum = Number(cur.slice(8, 10));
      if (dNum === targetDay) return cur;
      const curYM = cur.slice(0, 7);
      if (targetDay > daysInMonth(curYM) && dNum === daysInMonth(curYM)) closest = cur;
      cur = addDays(cur, 1);
    }
    return closest;
  }

  function getTodayCycleYM() {
    return getCycleForDate(getTodayDateStr(), state.cycleStartDay);
  }

  function formatShortMD(dateStr) {
    const [, m, d] = dateStr.split('-').map(Number);
    return `${m}/${d}`;
  }

  function formatCycleTitle(cycleYM) {
    const { y, m } = parseYM(cycleYM);
    return state.cycleStartDay === 1 ? `${y} 年 ${m} 月` : `${y} 年 ${m} 月週期`;
  }

  function formatCycleRange(cycleYM) {
    const b = getCycleBounds(cycleYM, state.cycleStartDay);
    return `${formatShortMD(b.start)} – ${formatShortMD(b.end)}`;
  }

  function formatMoney(val, showSign = false) {
    const num = round2(val || 0);
    const abs = Math.abs(num);
    const s = abs.toLocaleString('en-HK', {
      minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2
    });
    if (showSign) return `${num > 0 ? '+' : num < 0 ? '-' : ''}${CURRENCY}${s}`;
    return `${num < 0 ? '-' : ''}${CURRENCY}${s}`;
  }

  function formatCompactMoney(val) {
    const abs = Math.abs(val);
    return abs >= 1000 ? `${(abs / 1000).toFixed(1)}k` : `${Math.round(abs)}`;
  }

  function uid(p = 'id') { return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`; }
  function esc(s) {
    return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  function safeEvalExpr(expr) {
    const c = String(expr || '').replace(/[^0-9.+\-]/g, '');
    if (!c) return 0;
    const tokens = c.match(/[+-]?[0-9]*\.?[0-9]+/g);
    if (!tokens) return 0;
    const sum = tokens.reduce((acc, t) => acc + parseFloat(t || '0'), 0);
    return Number.isFinite(sum) ? Math.max(0, round2(sum)) : 0;
  }

  // ---------- Default Catalog & Generic Demo Seed ----------
  function defaultUiPrefs() {
    return {
      hideAmounts: false,
      hiddenMetrics: {},
      collapseLedgerDash: false,
      collapseChartDash: false,
      dismissedTutorialTip: false
    };
  }

  function defaultCatalog() {
    return {
      incomeCategories: [
        { id: 'inc_salary', name: '薪金', icon: '💼', color: '#0F8A5F' },
        { id: 'inc_bonus', name: '花紅/獎金', icon: '🎁', color: '#0D9488' },
        { id: 'inc_side', name: '兼職/副業', icon: '⚡', color: '#0284C7' },
        { id: 'inc_invest', name: '股息/利息', icon: '📈', color: '#2563EB' },
        { id: 'inc_other', name: '其他收入', icon: '💰', color: '#65A30D' }
      ],
      investmentCategories: [
        { id: 'inv_etf', name: '月供 ETF', icon: '📈', color: '#1D6FA5' },
        { id: 'inv_annuity', name: '年金', icon: '🏛️', color: '#2B5282' },
        { id: 'inv_reserve', name: '投資撥備', icon: '💼', color: '#0891B2' },
        { id: 'inv_stock', name: '股票/基金', icon: '📊', color: '#4F46E5' },
        { id: 'inv_other', name: '其他投資', icon: '💎', color: '#64748B' }
      ],
      expenseCategories: [
        { id: 'exp_food', name: '餐飲', icon: '🍜', color: '#EA580C' },
        { id: 'exp_transport', name: '交通', icon: '🚇', color: '#0284C7' },
        { id: 'exp_housing', name: '居住/租金', icon: '🏠', color: '#4F46E5' },
        { id: 'exp_daily', name: '日用品', icon: '🧻', color: '#0D9488' },
        { id: 'exp_shopping', name: '購物', icon: '🛍️', color: '#DB2777' },
        { id: 'exp_fun', name: '娛樂', icon: '🎬', color: '#9333EA' },
        { id: 'exp_bills', name: '通訊/水電', icon: '📱', color: '#2563EB' },
        { id: 'exp_insurance', name: '保險', icon: '🛡️', color: '#059669' },
        { id: 'exp_tax', name: '稅項', icon: '🧾', color: '#B45309' },
        { id: 'exp_health', name: '醫療健康', icon: '💊', color: '#C94038' },
        { id: 'exp_travel', name: '旅行', icon: '✈️', color: '#0891B2' },
        { id: 'exp_other', name: '其他支出', icon: '📦', color: '#64748B' }
      ],
      creditCards: [
        { id: 'card_hsbc_red', name: 'HSBC Red 卡', last4: '4821', color: '#C94038' },
        { id: 'card_sc_simply', name: '渣打 Simply Cash', last4: '7390', color: '#0284C7' },
        { id: 'card_citi_cb', name: 'Citi Cash Back', last4: '1156', color: '#1D4ED8' }
      ]
    };
  }

  function createEmptyState() {
    const base = defaultCatalog();
    return {
      version: 2,
      cycleStartDay: 1,
      initialSavings: 0,
      uiPrefs: defaultUiPrefs(),
      budget: {
        mode: 'percent',
        percentOfDisposable: 65,
        monthlyAmount: 0,
        deductAmortizedFromBase: false,
        excludeFixed: true,
        excludeAmortized: true
      },
      incomeCategories: base.incomeCategories,
      investmentCategories: base.investmentCategories,
      expenseCategories: base.expenseCategories,
      creditCards: [],
      transactions: [],
      recurringRules: [],
      amortizations: [],
      octopusTopups: []
    };
  }

  function createDemoState() {
    const cycleStartDay = 28; // 示範：每月 28 日出糧為 Day 1
    const today = getTodayDateStr();
    const c0 = getCycleForDate(today, cycleStartDay);
    const c1 = addMonths(c0, -1);
    const c2 = addMonths(c0, -2);
    const c3 = addMonths(c0, -3);
    const leaseEndCycle = addMonths(c0, 8);
    const leaseEndDate = getCycleBounds(leaseEndCycle, cycleStartDay).end;
    const base = defaultCatalog();

    const dInCycle = (c, day) => getDateInCycleForDay(c, day, cycleStartDay);
    const b0 = getCycleBounds(c0, cycleStartDay);
    const clampToToday = (dt) => (dt > today ? today : (dt < b0.start ? b0.start : dt));

    return {
      version: 2,
      cycleStartDay,
      initialSavings: 45000,
      uiPrefs: defaultUiPrefs(),
      budget: {
        mode: 'percent',
        percentOfDisposable: 65,
        monthlyAmount: 8500,
        deductAmortizedFromBase: false,
        excludeFixed: true,
        excludeAmortized: true
      },
      ...base,
      recurringRules: [
        {
          id: 'rec_salary', type: 'income', amount: 38000, categoryId: 'inc_salary',
          dayOfMonth: 28, startCycle: c3, endMode: 'forever', endDate: null, repeatCount: null, endCycle: null,
          paymentMethod: 'fps', cardId: null, note: '正職月薪（出糧日 Day 1）', active: true, skippedCycles: []
        },
        {
          id: 'rec_etf', type: 'investment', amount: 5000, categoryId: 'inv_etf',
          dayOfMonth: 1, startCycle: c3, endMode: 'forever', endDate: null, repeatCount: null, endCycle: null,
          paymentMethod: 'fps', cardId: null, note: '月供 VOO / 2800 ETF', active: true, skippedCycles: []
        },
        {
          id: 'rec_inv_res', type: 'investment', amount: 2500, categoryId: 'inv_reserve',
          dayOfMonth: 1, startCycle: c3, endMode: 'count', endDate: null, repeatCount: 12, endCycle: addMonths(c3, 11),
          paymentMethod: 'fps', cardId: null, note: '12 期新股／加倉投資撥備', active: true, skippedCycles: []
        },
        {
          id: 'rec_rent', type: 'expense', amount: 11800, categoryId: 'exp_housing',
          dayOfMonth: 1, startCycle: c3, endMode: 'date', endDate: leaseEndDate, repeatCount: null, endCycle: leaseEndCycle,
          paymentMethod: 'fps', cardId: null, note: '住宅租約（設結束日）', active: true, skippedCycles: []
        },
        {
          id: 'rec_phone', type: 'expense', amount: 238, categoryId: 'exp_bills',
          dayOfMonth: 5, startCycle: c3, endMode: 'count', endDate: null, repeatCount: 24, endCycle: addMonths(c3, 23),
          paymentMethod: 'card', cardId: 'card_sc_simply', note: '5G 電話月費 + 寬頻合約', active: true, skippedCycles: []
        }
      ],
      amortizations: [
        { id: 'amo_annuity', type: 'investment', title: '年度扣稅年金 (QDAP)', totalAmount: 60000, months: 12, startCycle: c3, categoryId: 'inv_annuity', paymentMethod: 'fps', cardId: null, note: '年供 HK$60,000 按 12 期攤分', active: true },
        { id: 'amo_insurance', type: 'expense', title: '年度危疾及自願醫保', totalAmount: 14400, months: 12, startCycle: c2, categoryId: 'exp_insurance', paymentMethod: 'card', cardId: 'card_sc_simply', note: '年繳保費均攤', active: true },
        { id: 'amo_tax', type: 'expense', title: '薪俸稅年度預留', totalAmount: 18000, months: 12, startCycle: c1, categoryId: 'exp_tax', paymentMethod: 'fps', cardId: null, note: '每月預留交稅', active: true }
      ],
      octopusTopups: [
        { id: uid('oct'), date: clampToToday(addDays(today, -3)), amount: 500, cardId: 'card_hsbc_red', note: '八達通自動增值' }
      ],
      transactions: [
        { id: uid('tx'), type: 'expense', nature: 'variable', amount: 76, categoryId: 'exp_food', date: clampToToday(today), paymentMethod: 'octopus', cardId: null, note: '茶餐廳午餐 + 凍檸茶', recurringRuleId: null, recurringCycle: null },
        { id: uid('tx'), type: 'expense', nature: 'variable', amount: 44, categoryId: 'exp_food', date: clampToToday(today), paymentMethod: 'card', cardId: 'card_hsbc_red', note: '手沖咖啡', recurringRuleId: null, recurringCycle: null },
        { id: uid('tx'), type: 'expense', nature: 'variable', amount: 486, categoryId: 'exp_daily', date: clampToToday(addDays(today, -1)), paymentMethod: 'card', cardId: 'card_hsbc_red', note: 'HKTVmall 超市日用品', recurringRuleId: null, recurringCycle: null },
        { id: uid('tx'), type: 'expense', nature: 'variable', amount: 640, categoryId: 'exp_food', date: clampToToday(addDays(today, -2)), paymentMethod: 'card', cardId: 'card_citi_cb', note: '朋友週末日本料理聚餐', recurringRuleId: null, recurringCycle: null },
        { id: uid('tx'), type: 'expense', nature: 'variable', amount: 1280, categoryId: 'exp_shopping', date: clampToToday(addDays(today, -4)), paymentMethod: 'card', cardId: 'card_hsbc_red', note: '冬季外套', recurringRuleId: null, recurringCycle: null },
        { id: uid('tx'), type: 'expense', nature: 'variable', amount: 240, categoryId: 'exp_fun', date: clampToToday(addDays(today, -5)), paymentMethod: 'cash', cardId: null, note: '戲飛兩張', recurringRuleId: null, recurringCycle: null },
        { id: uid('tx'), type: 'income', nature: 'variable', amount: 2400, categoryId: 'inc_invest', date: clampToToday(addDays(today, -2)), paymentMethod: 'fps', cardId: null, note: '高息 ETF 季度派息', recurringRuleId: null, recurringCycle: null },

        { id: uid('tx'), type: 'expense', nature: 'variable', amount: 3980, categoryId: 'exp_food', date: dInCycle(c1, 15), paymentMethod: 'card', cardId: 'card_citi_cb', note: '日常餐飲匯總', recurringRuleId: null, recurringCycle: null },
        { id: uid('tx'), type: 'expense', nature: 'variable', amount: 960, categoryId: 'exp_transport', date: dInCycle(c1, 12), paymentMethod: 'octopus', cardId: null, note: '港鐵及巴士通勤', recurringRuleId: null, recurringCycle: null },
        { id: uid('tx'), type: 'expense', nature: 'variable', amount: 1850, categoryId: 'exp_shopping', date: dInCycle(c1, 18), paymentMethod: 'card', cardId: 'card_hsbc_red', note: '家居家電網購', recurringRuleId: null, recurringCycle: null },
        { id: uid('tx'), type: 'expense', nature: 'variable', amount: 720, categoryId: 'exp_daily', date: dInCycle(c1, 9), paymentMethod: 'cash', cardId: null, note: '超市及街市', recurringRuleId: null, recurringCycle: null },
        { id: uid('tx'), type: 'income', nature: 'variable', amount: 3500, categoryId: 'inc_side', date: dInCycle(c1, 19), paymentMethod: 'fps', cardId: null, note: '週末顧問專案', recurringRuleId: null, recurringCycle: null },

        { id: uid('tx'), type: 'expense', nature: 'variable', amount: 3750, categoryId: 'exp_food', date: dInCycle(c2, 16), paymentMethod: 'card', cardId: 'card_citi_cb', note: '日常餐飲及聚餐', recurringRuleId: null, recurringCycle: null },
        { id: uid('tx'), type: 'expense', nature: 'variable', amount: 910, categoryId: 'exp_transport', date: dInCycle(c2, 11), paymentMethod: 'octopus', cardId: null, note: '通勤交通', recurringRuleId: null, recurringCycle: null },
        { id: uid('tx'), type: 'expense', nature: 'variable', amount: 3600, categoryId: 'exp_travel', date: dInCycle(c2, 20), paymentMethod: 'card', cardId: 'card_sc_simply', note: '短途台北週末遊', recurringRuleId: null, recurringCycle: null },

        { id: uid('tx'), type: 'expense', nature: 'variable', amount: 3520, categoryId: 'exp_food', date: dInCycle(c3, 14), paymentMethod: 'card', cardId: 'card_citi_cb', note: '餐飲開支', recurringRuleId: null, recurringCycle: null },
        { id: uid('tx'), type: 'expense', nature: 'variable', amount: 880, categoryId: 'exp_transport', date: dInCycle(c3, 10), paymentMethod: 'octopus', cardId: null, note: '交通開支', recurringRuleId: null, recurringCycle: null },
        { id: uid('tx'), type: 'expense', nature: 'variable', amount: 1380, categoryId: 'exp_daily', date: dInCycle(c3, 19), paymentMethod: 'card', cardId: 'card_hsbc_red', note: '日常補給', recurringRuleId: null, recurringCycle: null },
        { id: uid('tx'), type: 'income', nature: 'variable', amount: 6000, categoryId: 'inc_bonus', date: dInCycle(c3, 25), paymentMethod: 'fps', cardId: null, note: '季度表現獎金', recurringRuleId: null, recurringCycle: null }
      ]
    };
  }

  function normalizeState(st) {
    const base = defaultCatalog();
    st.version = 2;
    if (!st.uiPrefs) st.uiPrefs = defaultUiPrefs();
    if (!st.uiPrefs.hiddenMetrics) st.uiPrefs.hiddenMetrics = {};
    if (!Array.isArray(st.incomeCategories) || !st.incomeCategories.length) st.incomeCategories = base.incomeCategories;
    if (!Array.isArray(st.investmentCategories) || !st.investmentCategories.length) st.investmentCategories = base.investmentCategories;
    if (!Array.isArray(st.expenseCategories) || !st.expenseCategories.length) st.expenseCategories = base.expenseCategories;
    if (!Array.isArray(st.creditCards)) st.creditCards = [];
    if (!Array.isArray(st.transactions)) st.transactions = [];
    if (!Array.isArray(st.recurringRules)) st.recurringRules = [];
    if (!Array.isArray(st.amortizations)) st.amortizations = [];
    if (!Array.isArray(st.octopusTopups)) st.octopusTopups = [];
    if (!st.budget) {
      st.budget = {
        mode: 'percent',
        percentOfDisposable: 65,
        monthlyAmount: 0,
        deductAmortizedFromBase: false,
        excludeFixed: true,
        excludeAmortized: true
      };
    }
    const multiFamilyIcons = new Set(['👨‍👩‍👧', '👨‍👩‍👦', '👨‍👩‍👧‍👦', '👨‍👩‍👦‍👦', '👪', '👩‍👩‍👦', '👨‍👨‍👦', '👨👩👧', '👨👩👦', '👨👩👧👦']);
    for (const c of st.expenseCategories) {
      if (c && (multiFamilyIcons.has(c.icon) || (c.id === 'exp_family' && typeof c.icon === 'string' && (c.icon.includes('\u200d') || c.icon.includes('👨') || c.icon.includes('👩'))))) {
        c.icon = '🧑';
      }
    }
    if (!st.cycleStartDay) st.cycleStartDay = 1;
    for (const r of st.recurringRules) {
      if (!r.endMode) {
        if (r.repeatCount) r.endMode = 'count';
        else if (r.endDate || r.endCycle) r.endMode = 'date';
        else r.endMode = 'forever';
      }
    }
    return st;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.transactions)) {
          const norm = normalizeState(parsed);
          saveStateObj(norm);
          return norm;
        }
      }
      ['yap_sou_la_demo_v3', 'yap_sou_la_demo_v2', 'yap_sou_la_preview_v3'].forEach((k) => {
        localStorage.removeItem(k);
      });
    } catch (e) {}
    const clean = createEmptyState();
    saveStateObj(clean);
    return clean;
  }

  function saveStateObj(obj) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
      return true;
    } catch (e) {
      console.error('saveStateObj failed:', e);
      return false;
    }
  }

  let state = loadState();
  function saveState() { saveStateObj(state); }

  const initCycle = getCycleForDate(getTodayDateStr(), state.cycleStartDay);
  const ui = {
    tab: 'ledger', // ledger | dashboard | savings | settings | tutorial
    lastNonTutorialTab: 'ledger',
    ledgerMode: 'list', // 'list' | 'calendar'
    selectedCycle: initCycle,
    selectedDate: getTodayDateStr(),
    ledgerFilter: 'all',
    dashMode: 'month',
    dashCycle: initCycle,
    dashHalfYear: parseYM(initCycle).y,
    dashHalfPart: parseYM(initCycle).m <= 6 ? 1 : 2,
    dashYear: parseYM(initCycle).y,
    dashType: 'expense',
    dashSelectedCat: null,
    savingsMode: 'ytd', // 'ytd' | 'all' | 'year'
    savingsYear: parseYM(initCycle).y,
    savingsRange: 6,
    tutorialFilter: 'all' // all | overview | add | budget | calendar | install
  };

  // ---------- Privacy / Hide Helpers ----------
  function isMetricHidden(metricKey) {
    return Boolean(state.uiPrefs?.hideAmounts || (metricKey && state.uiPrefs?.hiddenMetrics?.[metricKey]));
  }

  function formatMetricMoney(val, metricKey, showSign = false) {
    if (isMetricHidden(metricKey)) return `${CURRENCY} ••••`;
    return formatMoney(val, showSign);
  }

  function toggleMasterHideAmounts() {
    state.uiPrefs.hideAmounts = !state.uiPrefs.hideAmounts;
    if (!state.uiPrefs.hideAmounts) {
      // Clear any individual masks when user explicitly clicks "顯示金額"
      state.uiPrefs.hiddenMetrics = {};
    }
    saveState();
    renderAll();
  }

  function toggleSingleMetricHide(metricKey) {
    if (state.uiPrefs.hideAmounts) {
      // Unmask master and only keep others masked
      state.uiPrefs.hideAmounts = false;
      const allKeys = ['income', 'investment', 'expense', 'savings'];
      state.uiPrefs.hiddenMetrics = {};
      allKeys.forEach((k) => { if (k !== metricKey) state.uiPrefs.hiddenMetrics[k] = true; });
    } else {
      state.uiPrefs.hiddenMetrics[metricKey] = !state.uiPrefs.hiddenMetrics[metricKey];
    }
    saveState();
    renderAll();
  }

  // ---------- Lookups ----------
  function getCategoryList(type) {
    if (type === 'income') return state.incomeCategories;
    if (type === 'investment') return state.investmentCategories;
    return state.expenseCategories;
  }

  function getCategory(type, id) {
    const list = getCategoryList(type);
    return list.find((c) => c.id === id) || {
      id: id || 'unknown',
      name: '已刪除項目',
      icon: type === 'income' ? '💰' : type === 'investment' ? '📈' : '📦',
      color: '#64748B'
    };
  }

  function getCard(id) { return state.creditCards.find((c) => c.id === id) || null; }

  function getPaymentLabel(entry) {
    if (entry.type === 'income') return entry.paymentMethod === 'cash' ? '現金' : '銀行入帳';
    if (entry.paymentMethod === 'card') {
      const card = getCard(entry.cardId);
      return card ? `${card.name}${card.last4 ? ` · ${card.last4}` : ''}` : '信用卡';
    }
    if (entry.paymentMethod === 'octopus') return '八達通';
    if (entry.paymentMethod === 'fps') return '轉數快/銀行';
    return '現金';
  }

  // ---------- Recurring Schedule Helper (Forever / Count / End Date) ----------
  function getRuleScheduleInfo(rule) {
    const startCycle = rule.startCycle || getTodayCycleYM();
    const endMode = rule.endMode || (rule.repeatCount ? 'count' : (rule.endDate || rule.endCycle) ? 'date' : 'forever');

    if (endMode === 'count') {
      const totalPeriods = Math.max(1, Math.round(Number(rule.repeatCount) || 12));
      const effectiveEndCycle = addMonths(startCycle, totalPeriods - 1);
      return {
        endMode: 'count',
        totalPeriods,
        effectiveEndCycle,
        effectiveEndDate: null,
        summaryText: `共 ${totalPeriods} 期（至 ${effectiveEndCycle} 週期止）`
      };
    }

    if (endMode === 'date') {
      const fallbackEndDate = rule.endCycle ? getCycleBounds(rule.endCycle, state.cycleStartDay).end : null;
      const effectiveEndDate = rule.endDate || fallbackEndDate;
      if (!effectiveEndDate) {
        return { endMode: 'forever', totalPeriods: null, effectiveEndCycle: null, effectiveEndDate: null, summaryText: '一直持續（無期限）' };
      }
      const rawEndCycle = getCycleForDate(effectiveEndDate, state.cycleStartDay);
      // Count actual valid firing cycles <= effectiveEndDate
      let count = 0;
      let lastValidCycle = null;
      if (monthDiff(startCycle, rawEndCycle) >= 0) {
        let cur = startCycle;
        let guard = 0;
        while (monthDiff(cur, rawEndCycle) >= 0 && guard < 240) {
          guard++;
          const dt = getDateInCycleForDay(cur, rule.dayOfMonth, state.cycleStartDay);
          if (dt <= effectiveEndDate) {
            count++;
            lastValidCycle = cur;
          }
          cur = addMonths(cur, 1);
        }
      }
      return {
        endMode: 'date',
        totalPeriods: count > 0 ? count : null,
        effectiveEndCycle: lastValidCycle || startCycle,
        effectiveEndDate,
        summaryText: `至 ${effectiveEndDate} 止${count > 0 ? `（共 ${count} 期）` : ''}`
      };
    }

    return {
      endMode: 'forever',
      totalPeriods: null,
      effectiveEndCycle: null,
      effectiveEndDate: null,
      summaryText: '一直持續（無期限）'
    };
  }

  function doesRuleFireInCycle(rule, cycleYM) {
    if (!rule.active || !rule.startCycle) return false;
    if (monthDiff(rule.startCycle, cycleYM) < 0) return false;
    const info = getRuleScheduleInfo(rule);
    if (info.effectiveEndCycle && monthDiff(cycleYM, info.effectiveEndCycle) < 0) return false;
    const dt = getDateInCycleForDay(cycleYM, rule.dayOfMonth, state.cycleStartDay);
    if (info.effectiveEndDate && dt > info.effectiveEndDate) return false;
    return true;
  }

  // ---------- Recurring & Amortization Engine (Cycle-aware) ----------
  function materializeRecurringUpTo(maxCycle) {
    let changed = false;
    for (const rule of state.recurringRules) {
      if (!rule.active || !rule.startCycle) continue;
      const info = getRuleScheduleInfo(rule);
      const limitCycle = info.effectiveEndCycle && monthDiff(info.effectiveEndCycle, maxCycle) > 0
        ? info.effectiveEndCycle
        : maxCycle;
      if (monthDiff(rule.startCycle, limitCycle) < 0) continue;

      let cursor = rule.startCycle;
      let guard = 0;
      while (monthDiff(cursor, limitCycle) >= 0 && guard < 180) {
        guard++;
        const skipped = Array.isArray(rule.skippedCycles) && rule.skippedCycles.includes(cursor);
        const exists = state.transactions.some(
          (t) => t.recurringRuleId === rule.id && t.recurringCycle === cursor
        );
        const dt = getDateInCycleForDay(cursor, rule.dayOfMonth, state.cycleStartDay);
        const withinEndDate = !info.effectiveEndDate || dt <= info.effectiveEndDate;
        if (!skipped && !exists && withinEndDate) {
          state.transactions.push({
            id: uid('tx'),
            type: rule.type,
            nature: 'fixed',
            amount: round2(rule.amount),
            categoryId: rule.categoryId,
            date: dt,
            paymentMethod: rule.paymentMethod || (rule.type === 'expense' ? 'cash' : 'fps'),
            cardId: rule.paymentMethod === 'card' ? rule.cardId : null,
            note: rule.note || '',
            recurringRuleId: rule.id,
            recurringCycle: cursor
          });
          changed = true;
        }
        cursor = addMonths(cursor, 1);
      }
    }
    if (changed) saveState();
  }

  function syncRuleMaterializedTransactions(rule) {
    // Remove auto-generated entries that are now outside the updated start/end schedule
    state.transactions = state.transactions.filter((t) => {
      if (t.recurringRuleId !== rule.id || !t.recurringCycle) return true;
      return doesRuleFireInCycle(rule, t.recurringCycle);
    });
    materializeRecurringUpTo(getTodayCycleYM());
  }

  function getAmortizationEntriesForCycle(cycleYM) {
    const out = [];
    const bounds = getCycleBounds(cycleYM, state.cycleStartDay);
    for (const amo of state.amortizations) {
      if (!amo.active) continue;
      const diff = monthDiff(amo.startCycle, cycleYM);
      if (diff >= 0 && diff < amo.months) {
        const base = Math.floor((amo.totalAmount / amo.months) * 100) / 100;
        const amt = diff === amo.months - 1 ? round2(amo.totalAmount - base * (amo.months - 1)) : base;
        out.push({
          id: `amo_${amo.id}_${cycleYM}`,
          isAmortizedVirtual: true,
          amortizationId: amo.id,
          type: amo.type || 'expense',
          nature: 'amortized',
          amount: amt,
          categoryId: amo.categoryId,
          date: bounds.start,
          paymentMethod: amo.paymentMethod || 'fps',
          cardId: amo.paymentMethod === 'card' ? amo.cardId : null,
          note: amo.title + (amo.note ? ` · ${amo.note}` : ''),
          installmentIndex: diff + 1,
          installmentTotal: amo.months,
          totalAmount: amo.totalAmount
        });
      }
    }
    return out;
  }

  function getProjectedFutureRecurringForCycle(cycleYM) {
    const todayCycle = getTodayCycleYM();
    if (monthDiff(todayCycle, cycleYM) <= 0) return [];
    const out = [];
    for (const r of state.recurringRules) {
      if (!doesRuleFireInCycle(r, cycleYM)) continue;
      if (Array.isArray(r.skippedCycles) && r.skippedCycles.includes(cycleYM)) continue;
      if (state.transactions.some((t) => t.recurringRuleId === r.id && t.recurringCycle === cycleYM)) continue;
      const dt = getDateInCycleForDay(cycleYM, r.dayOfMonth, state.cycleStartDay);
      out.push({
        id: `proj_${r.id}_${cycleYM}`,
        isProjectedRecurring: true,
        recurringRuleId: r.id,
        recurringCycle: cycleYM,
        type: r.type,
        nature: 'fixed',
        amount: round2(r.amount),
        categoryId: r.categoryId,
        date: dt,
        paymentMethod: r.paymentMethod || 'fps',
        cardId: r.paymentMethod === 'card' ? r.cardId : null,
        note: `${r.note || '固定項目'}（預計）`
      });
    }
    return out;
  }

  function getCycleOctopusStats(cycleYM) {
    const bounds = getCycleBounds(cycleYM, state.cycleStartDay);
    const topups = (state.octopusTopups || [])
      .filter((o) => o.date && o.date >= bounds.start && o.date <= bounds.end)
      .sort((a, b) => b.date.localeCompare(a.date));
    const topupTotal = round2(topups.reduce((s, o) => s + Number(o.amount || 0), 0));

    const cycleTxs = state.transactions.filter(
      (t) => t.type === 'expense' && t.paymentMethod === 'octopus' && t.date && t.date >= bounds.start && t.date <= bounds.end
    );
    const nonTransportSpent = round2(
      cycleTxs.filter((t) => t.categoryId !== 'exp_transport').reduce((s, t) => s + t.amount, 0)
    );
    const manualTransportSpent = round2(
      cycleTxs.filter((t) => t.categoryId === 'exp_transport').reduce((s, t) => s + t.amount, 0)
    );
    const residualTransport = topupTotal > 0
      ? round2(Math.max(0, topupTotal - nonTransportSpent - manualTransportSpent))
      : 0;
    const overNonTransport = topupTotal > 0 && (nonTransportSpent + manualTransportSpent) > topupTotal
      ? round2(nonTransportSpent + manualTransportSpent - topupTotal)
      : 0;

    return {
      topups,
      topupTotal,
      nonTransportSpent,
      manualTransportSpent,
      residualTransport,
      overNonTransport
    };
  }

  function getCycleEntries(cycleYM) {
    const todayCycle = getTodayCycleYM();
    if (monthDiff(cycleYM, todayCycle) >= 0) {
      materializeRecurringUpTo(todayCycle);
    }
    const bounds = getCycleBounds(cycleYM, state.cycleStartDay);
    const txs = state.transactions.filter((t) => t.date && t.date >= bounds.start && t.date <= bounds.end);
    const amos = getAmortizationEntriesForCycle(cycleYM);
    const projs = getProjectedFutureRecurringForCycle(cycleYM);
    const oct = getCycleOctopusStats(cycleYM);
    const octAuto = [];
    if (oct.residualTransport > 0 && oct.topups.length > 0) {
      const deductParts = [];
      if (oct.nonTransportSpent > 0) deductParts.push(`已記食買 ${formatMoney(oct.nonTransportSpent)}`);
      if (oct.manualTransportSpent > 0) deductParts.push(`手動交通 ${formatMoney(oct.manualTransportSpent)}`);
      octAuto.push({
        id: `oct_auto_${cycleYM}`,
        isOctopusAuto: true,
        type: 'expense',
        nature: 'variable',
        amount: oct.residualTransport,
        categoryId: 'exp_transport',
        date: oct.topups[0].date,
        paymentMethod: 'octopus',
        cardId: null,
        note: `八達通自動倒推（增值 ${formatMoney(oct.topupTotal)}${deductParts.length ? ` − ${deductParts.join(' − ')}` : ''}）`
      });
    }
    return [...txs, ...amos, ...projs, ...octAuto].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.amount - a.amount;
    });
  }

  function getCycleTotals(cycleYM) {
    const entries = getCycleEntries(cycleYM);
    let income = 0, investment = 0, expense = 0, fixedExpense = 0, amortizedExpense = 0;
    for (const e of entries) {
      if (e.type === 'income') income += e.amount;
      else if (e.type === 'investment') investment += e.amount;
      else {
        expense += e.amount;
        if (e.nature === 'fixed') fixedExpense += e.amount;
        if (e.nature === 'amortized') amortizedExpense += e.amount;
      }
    }
    income = round2(income);
    investment = round2(investment);
    expense = round2(expense);
    fixedExpense = round2(fixedExpense);
    amortizedExpense = round2(amortizedExpense);
    const savings = round2(income - investment - expense);
    return { cycleYM, entries, income, investment, expense, fixedExpense, amortizedExpense, savings };
  }

  // Plain-Cantonese helpers for Budget scope
  function getEffectiveBudgetExclusions(b) {
    if (b.mode === 'percent') {
      return {
        excludeFixed: true, // Always excluded in % mode because already deducted from disposable base
        excludeAmortized: b.deductAmortizedFromBase ? true : Boolean(b.excludeAmortized)
      };
    }
    return {
      excludeFixed: Boolean(b.excludeFixed),
      excludeAmortized: Boolean(b.excludeAmortized)
    };
  }

  function getPlainBudgetScopeShort(b) {
    const eff = getEffectiveBudgetExclusions(b);
    const incFixed = !eff.excludeFixed;
    const incAmort = !eff.excludeAmortized;
    if (!incFixed && !incAmort) return '只計日常洗費';
    if (incFixed && !incAmort) return '日常＋固定開支';
    if (!incFixed && incAmort) return '日常＋年度攤分';
    return '計晒全部支出';
  }

  function getPlainBudgetScopeSentence(mode, includeFixed, includeAmortized, deductAmortFromBase = false) {
    if (mode === 'percent') {
      if (deductAmortFromBase || !includeAmortized) {
        return '✅ 白話總結：每月固定開支（供樓／交租）已自動先扣起唔會重複計；呢筆 Budget 專注管你日常食、買、玩、搭車。';
      }
      return '✅ 白話總結：每月固定開支已先扣起；呢筆 Budget 會一齊計「日常洗費 ＋ 保險／交稅年度攤分」。';
    }
    if (!includeFixed && !includeAmortized) {
      return '✅ 白話總結：呢筆固定上限專注管你「日常食、買、玩、搭車」；供樓交租同保險交稅唔會扣走呢筆零用額度。';
    }
    if (includeFixed && !includeAmortized) {
      return '✅ 白話總結：呢筆固定上限會一齊扣「日常洗費 ＋ 供樓交租月費」，但唔計年繳保險／交稅攤分。';
    }
    if (!includeFixed && includeAmortized) {
      return '✅ 白話總結：呢筆固定上限會一齊扣「日常洗費 ＋ 保險交稅攤分」，但唔計供樓交租月費。';
    }
    return '✅ 白話總結：呢筆固定上限會管晒「所有支出」（日常洗費 ＋ 供樓交租 ＋ 保險交稅攤分全部一齊扣）。';
  }

  function getCycleBudgetStats(cycleYM) {
    const totals = getCycleTotals(cycleYM);
    const b = state.budget;
    const eff = getEffectiveBudgetExclusions(b);

    const disposableBase = Math.max(
      0,
      round2(totals.income - totals.investment - totals.fixedExpense - (b.deductAmortizedFromBase ? totals.amortizedExpense : 0))
    );

    const limit = b.mode === 'percent'
      ? round2(disposableBase * ((Number(b.percentOfDisposable) || 0) / 100))
      : round2(b.monthlyAmount || 0);

    let spent = 0;
    for (const e of totals.entries) {
      if (e.type !== 'expense') continue;
      if (e.nature === 'fixed' && eff.excludeFixed) continue;
      if (e.nature === 'amortized' && eff.excludeAmortized) continue;
      spent += e.amount;
    }
    spent = round2(spent);
    const remaining = round2(limit - spent);
    const pct = limit > 0 ? round2((spent / limit) * 100) : (spent > 0 ? 100 : 0);
    const status = pct >= 100 ? 'over' : pct >= 75 ? 'warn' : 'safe';
    const scopeLabel = getPlainBudgetScopeShort(b);

    const bounds = getCycleBounds(cycleYM, state.cycleStartDay);
    const today = getTodayDateStr();
    let daysLeft = null, dailyAllowance = null;
    if (today >= bounds.start && today <= bounds.end) {
      daysLeft = Math.max(1, diffDaysInclusive(today, bounds.end));
      dailyAllowance = remaining > 0 ? Math.floor(remaining / daysLeft) : 0;
    }

    return {
      mode: b.mode,
      percent: b.percentOfDisposable,
      disposableBase,
      limit,
      spent,
      remaining,
      pct,
      status,
      scopeLabel,
      daysLeft,
      dailyAllowance,
      bounds,
      totals
    };
  }

  function getEarliestCycle() {
    let minC = getTodayCycleYM();
    for (const t of state.transactions) {
      if (t.date) {
        const c = getCycleForDate(t.date, state.cycleStartDay);
        if (c < minC) minC = c;
      }
    }
    for (const o of (state.octopusTopups || [])) {
      if (o.date) {
        const c = getCycleForDate(o.date, state.cycleStartDay);
        if (c < minC) minC = c;
      }
    }
    for (const r of state.recurringRules) if (r.active && r.startCycle && r.startCycle < minC) minC = r.startCycle;
    for (const a of state.amortizations) if (a.active && a.startCycle && a.startCycle < minC) minC = a.startCycle;
    return minC;
  }

  function getSavingsTimeline(upToCycle = getTodayCycleYM()) {
    materializeRecurringUpTo(upToCycle);
    let cursor = getEarliestCycle();
    if (cursor > upToCycle) cursor = upToCycle;
    let cumulativeSavings = round2(state.initialSavings || 0);
    let cumulativeInvestment = 0;
    const cycles = [];
    let guard = 0;
    while (monthDiff(cursor, upToCycle) >= 0 && guard < 180) {
      guard++;
      const t = getCycleTotals(cursor);
      cumulativeSavings = round2(cumulativeSavings + t.savings);
      cumulativeInvestment = round2(cumulativeInvestment + t.investment);
      cycles.push({
        cycleYM: cursor,
        range: formatCycleRange(cursor),
        income: t.income,
        investment: t.investment,
        expense: t.expense,
        savings: t.savings,
        cumulativeSavings,
        cumulativeInvestment
      });
      cursor = addMonths(cursor, 1);
    }
    return {
      initialSavings: round2(state.initialSavings || 0),
      totalSavings: cumulativeSavings,
      totalInvestment: cumulativeInvestment,
      totalWealth: round2(cumulativeSavings + cumulativeInvestment),
      cycles
    };
  }

  // ---------- Toast ----------
  function showToast(msg, variant = '') {
    const host = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${variant}`;
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3000);
  }

  function notifyBudgetAfterExpense(dateStr) {
    const cyc = getCycleForDate(dateStr, state.cycleStartDay);
    if (cyc !== getTodayCycleYM()) { showToast('已入數儲存'); return; }
    const b = getCycleBudgetStats(cyc);
    if (b.limit <= 0) { showToast('已入數儲存'); return; }
    if (b.remaining < 0) showToast(`⚠️ 已超出本期 Budget ${formatMoney(Math.abs(b.remaining))}（已用 ${Math.round(b.pct)}%）`, 'over');
    else if (b.pct >= 80) showToast(`提醒：本期 Budget 已用 ${Math.round(b.pct)}%，餘下 ${formatMoney(b.remaining)}`, 'warn');
    else showToast(`入數成功！本期餘下 Budget ${formatMoney(b.remaining)}`);
  }

  // ---------- Sheet System ----------
  const sheetBackdrop = document.getElementById('sheet-backdrop');
  const sheetPanel = document.getElementById('sheet-panel');

  function openSheet(html, onBind) {
    sheetPanel.innerHTML = `<div class="sheet-handle"></div>${html}`;
    sheetBackdrop.classList.add('open');
    sheetBackdrop.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    const closeBtn = sheetPanel.querySelector('[data-close-sheet]');
    if (closeBtn) closeBtn.addEventListener('click', closeSheet);
    if (onBind) onBind(sheetPanel);
  }

  function closeSheet() {
    sheetBackdrop.classList.remove('open');
    sheetBackdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    sheetPanel.innerHTML = '';
  }

  sheetBackdrop.addEventListener('click', (e) => { if (e.target === sheetBackdrop) closeSheet(); });

  // ---------- Header ----------
  function renderHeader() {
    const titleEl = document.getElementById('header-title');
    const subEl = document.getElementById('header-subtitle');
    const actEl = document.getElementById('header-actions');

    const map = {
      ledger: ['入數啦', `每月 ${state.cycleStartDay} 日為週期 Day 1`],
      dashboard: ['收支與投資圖表', '按出糧週期分析'],
      savings: ['投資與儲蓄', '儲蓄 = 收入 − 投資 − 支出'],
      settings: ['設定與管理', '週期・Budget・項目・信用卡'],
      tutorial: ['新手圖文教學', '1 分鐘極速上手「入數啦」']
    };
    const [t, s] = map[ui.tab] || map.ledger;
    titleEl.textContent = t;
    subEl.textContent = s;

    const isTut = ui.tab === 'tutorial';
    let extraBtn = '';
    if (ui.tab === 'ledger') {
      extraBtn = `<button class="icon-btn" id="hdr-cycle-btn" type="button">🗓️ ${state.cycleStartDay}日</button>`;
    } else if (ui.tab === 'savings') {
      extraBtn = `<button class="icon-btn" id="hdr-init-btn" type="button">🏦 期初</button>`;
    }

    actEl.innerHTML = `
      ${extraBtn}
      <button class="icon-btn guide-tag ${isTut ? 'active' : ''}" id="hdr-tut-btn" type="button">
        ${isTut ? '✕ 返回' : '📖 教學'}
      </button>
    `;

    document.getElementById('hdr-tut-btn').addEventListener('click', () => {
      if (ui.tab === 'tutorial') {
        switchTab(ui.lastNonTutorialTab || 'ledger');
      } else {
        switchTab('tutorial');
      }
    });

    const cycBtn = document.getElementById('hdr-cycle-btn');
    if (cycBtn) cycBtn.addEventListener('click', openCycleSheet);
    const initBtn = document.getElementById('hdr-init-btn');
    if (initBtn) initBtn.addEventListener('click', openInitialSavingsSheet);
  }

  // ---------- Transaction Row Renderer ----------
  function getFixedBadgeLabel(item) {
    if (item.recurringRuleId && item.recurringCycle) {
      const rule = state.recurringRules.find((r) => r.id === item.recurringRuleId);
      if (rule) {
        const info = getRuleScheduleInfo(rule);
        if (info.totalPeriods) {
          const idx = monthDiff(rule.startCycle, item.recurringCycle) + 1;
          if (idx >= 1 && idx <= info.totalPeriods) {
            return `固定 ${idx}/${info.totalPeriods}`;
          }
        }
      }
    }
    return '固定';
  }

  function renderTxRowHtml(item) {
    const cat = getCategory(item.type, item.categoryId);
    const pmLabel = getPaymentLabel(item);
    const typeTag = item.type === 'investment' ? `<span class="tag tag-invest">投資</span>` : '';
    const natureTag = item.isOctopusAuto
      ? `<span class="tag tag-amort">自動倒推</span>`
      : item.nature === 'fixed'
        ? `<span class="tag tag-fixed">${esc(getFixedBadgeLabel(item))}</span>`
        : item.nature === 'amortized'
          ? `<span class="tag tag-amort">攤分 ${item.installmentIndex}/${item.installmentTotal}</span>`
          : '';
    const pmTag = item.type !== 'income'
      ? `<span class="tag tag-card">${item.paymentMethod === 'card' ? '💳 ' : ''}${esc(pmLabel)}</span>`
      : '';
    const amtClass = item.type === 'income' ? 'val-income' : item.type === 'investment' ? 'val-invest' : 'val-expense';
    const prefix = item.type === 'income' ? '+' : '-';

    return `
      <button class="tx-row" type="button" data-tx-id="${esc(item.id)}" data-amo-id="${esc(item.amortizationId || '')}" data-proj-rule="${esc(item.isProjectedRecurring ? item.recurringRuleId : '')}" data-oct-auto="${item.isOctopusAuto ? '1' : ''}">
        <div class="cat-badge" style="background:${cat.color}18">${cat.icon}</div>
        <div class="tx-main">
          <div class="tx-top">
            <span class="tx-name">${esc(cat.name)}</span>
            ${typeTag}${natureTag}
          </div>
          <div class="tx-meta">
            ${pmTag}
            ${item.note ? `<span>${esc(item.note)}</span>` : ''}
          </div>
        </div>
        <div class="tx-amount num ${amtClass}">${prefix}${formatMoney(item.amount)}</div>
      </button>`;
  }

  function bindTxRowClicks(rootEl) {
    rootEl.querySelectorAll('.tx-row').forEach((row) => {
      row.addEventListener('click', () => {
        if (row.dataset.octAuto) {
          openOctopusSheet();
          return;
        }
        if (row.dataset.amoId) {
          const amo = state.amortizations.find((a) => a.id === row.dataset.amoId);
          if (amo) openAmortizationEditSheet(amo);
          return;
        }
        if (row.dataset.projRule) {
          const rule = state.recurringRules.find((r) => r.id === row.dataset.projRule);
          if (rule) openRecurringEditSheet(rule);
          return;
        }
        const tx = state.transactions.find((t) => t.id === row.dataset.txId);
        if (tx) openAddOrEditSheet({ editTx: tx });
      });
    });
  }

  // ---------- Calendar Builder for Active Cycle ----------
  function buildCalendarHtml(cycleYM, entries) {
    const bounds = getCycleBounds(cycleYM, state.cycleStartDay);
    const today = getTodayDateStr();
    if (ui.selectedDate < bounds.start || ui.selectedDate > bounds.end) {
      ui.selectedDate = (today >= bounds.start && today <= bounds.end) ? today : bounds.start;
    }

    const byDate = new Map();
    for (const e of entries) {
      if (!byDate.has(e.date)) byDate.set(e.date, { inc: 0, inv: 0, exp: 0, items: [] });
      const b = byDate.get(e.date);
      if (e.type === 'income') b.inc += e.amount;
      else if (e.type === 'investment') b.inv += e.amount;
      else b.exp += e.amount;
      b.items.push(e);
    }

    const startObj = parseDateStr(bounds.start);
    const gridStart = addDays(bounds.start, -startObj.getDay());
    const endObj = parseDateStr(bounds.end);
    const gridEnd = addDays(bounds.end, 6 - endObj.getDay());

    const cells = [];
    let cur = gridStart;
    let guard = 0;
    while (cur <= gridEnd && guard < 49) {
      guard++;
      const inCycle = cur >= bounds.start && cur <= bounds.end;
      const isToday = cur === today;
      const isSel = cur === ui.selectedDate;
      const isPayday = cur === bounds.start;
      const dayNum = Number(cur.slice(8, 10));
      const monthNum = Number(cur.slice(5, 7));
      const label = (dayNum === 1 || cur === bounds.start) ? `${monthNum}/${dayNum}` : `${dayNum}`;
      const stat = byDate.get(cur);

      const dots = stat ? `
        <div class="cal-dots">
          ${stat.inc > 0 ? `<span class="cal-dot" style="background:var(--income)"></span>` : ''}
          ${stat.inv > 0 ? `<span class="cal-dot" style="background:var(--invest)"></span>` : ''}
          ${stat.exp > 0 ? `<span class="cal-dot" style="background:var(--expense)"></span>` : ''}
        </div>` : `<div class="cal-dots"></div>`;

      let amtTxt = '';
      if (stat && stat.exp > 0) amtTxt = `-${formatCompactMoney(stat.exp)}`;
      else if (stat && stat.inv > 0) amtTxt = `投${formatCompactMoney(stat.inv)}`;
      else if (stat && stat.inc > 0) amtTxt = `+${formatCompactMoney(stat.inc)}`;

      cells.push(`
        <button type="button" class="cal-cell ${!inCycle ? 'outside' : ''} ${isToday ? 'today' : ''} ${isSel ? 'selected' : ''}" data-cal-date="${cur}">
          <span class="cal-day-num num">${label}</span>
          ${isPayday ? `<span class="cal-pay-tag">Day1</span>` : ''}
          ${dots}
          ${amtTxt ? `<span class="cal-amt num">${amtTxt}</span>` : ''}
        </button>`);
      cur = addDays(cur, 1);
    }

    const selDayStat = byDate.get(ui.selectedDate) || { inc: 0, inv: 0, exp: 0, items: [] };
    const selObj = parseDateStr(ui.selectedDate);
    const wd = ['日','一','二','三','四','五','六'][selObj.getDay()];

    return `
      <div class="card">
        <div class="cal-toolbar">
          <div class="card-title">週期日曆（點選日期直接修改）</div>
          <label class="cal-jump-wrap">
            <span>跳至</span>
            <input type="date" id="cal-jump-date" class="cal-jump-input num" value="${ui.selectedDate}" />
          </label>
        </div>
        <div class="cal-weekdays">
          <span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span>
        </div>
        <div class="cal-grid">${cells.join('')}</div>
        <div class="chart-legend" style="margin:10px 0 0;justify-content:center">
          <span class="legend-item"><span class="legend-dot" style="background:var(--income);border-radius:50%"></span>收入</span>
          <span class="legend-item"><span class="legend-dot" style="background:var(--invest);border-radius:50%"></span>投資</span>
          <span class="legend-item"><span class="legend-dot" style="background:var(--expense);border-radius:50%"></span>支出</span>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title num">${ui.selectedDate}（週${wd}）</h2>
            <div class="card-hint num">
              收 ${formatMoney(selDayStat.inc)} · 投 ${formatMoney(selDayStat.inv)} · 支 ${formatMoney(selDayStat.exp)}
            </div>
          </div>
          <button type="button" class="btn btn-sm btn-primary" id="cal-add-day">＋ 新增當日</button>
        </div>
        ${selDayStat.items.length === 0
          ? `<div class="card-hint" style="text-align:center;padding:16px 6px">這天沒有紀錄，可按右上角「＋ 新增當日」補記</div>`
          : `<div class="tx-list" style="box-shadow:none">${selDayStat.items.map(renderTxRowHtml).join('')}</div>`}
      </div>
    `;
  }

  // ---------- TAB 1: LEDGER ----------
  function renderLedger() {
    const container = document.getElementById('view-ledger');
    const cycleYM = ui.selectedCycle;
    const todayCycle = getTodayCycleYM();
    const { entries, income, investment, expense, savings } = getCycleTotals(cycleYM);
    const b = getCycleBudgetStats(cycleYM);
    const oct = getCycleOctopusStats(cycleYM);
    const barW = Math.min(100, Math.max(0, b.pct));
    const hideAll = Boolean(state.uiPrefs.hideAmounts);
    const collapsed = Boolean(state.uiPrefs.collapseLedgerDash);

    // Budget is ALWAYS visible & excluded from Dashboard hide/collapse
    let budgetBanner = '';
    if (b.limit > 0 && b.status === 'over') {
      budgetBanner = `<div class="budget-alert-banner over">⚠️ 本期消費已超出 Budget ${formatMoney(Math.abs(b.remaining))}（已用 ${Math.round(b.pct)}%）</div>`;
    } else if (b.limit > 0 && b.status === 'warn') {
      budgetBanner = `<div class="budget-alert-banner warn">🔔 已用本期 Budget ${Math.round(b.pct)}%，請留意日常洗費</div>`;
    }

    const formulaLine = b.mode === 'percent' && !hideAll && !collapsed
      ? `<div class="budget-formula-line num">扣起投資及固定開支後可動用 <strong>${formatMoney(b.disposableBase)}</strong> × <strong>${b.percent}%</strong> = 今期消費 Budget <strong>${formatMoney(b.limit)}</strong></div>`
      : '';

    const onboardHtml = !state.uiPrefs.dismissedTutorialTip ? `
      <div class="onboard-banner">
        <div class="onboard-banner-text">
          <strong>👋 初次試用「入數啦」？</strong>
          <span>附真實畫面截圖教學，1 分鐘學識週期、Budget 與自動入帳</span>
        </div>
        <div class="onboard-banner-actions">
          <button type="button" class="onboard-cta" id="l-open-tut">睇教學</button>
          <button type="button" class="onboard-dismiss" id="l-dismiss-tut" aria-label="關閉提示">✕</button>
        </div>
      </div>` : '';

    // Section A: 4-pillar Dashboard (Hide / Collapse controls ONLY affect this section)
    const dashboardSectionHtml = collapsed ? `
      <div class="collapsed-dash-bar">
        <div class="dash-ctrl-title">
          <span>📊 本期收支・投資・儲蓄</span>
          <span style="font-size:11px;font-weight:500;color:var(--text-tertiary)">已收起（點展開查看明細數字）</span>
        </div>
        <div class="dash-ctrl-btns">
          <button type="button" class="mini-ctrl-btn" id="l-toggle-mask">${hideAll ? '🙈 顯示' : '👁️ 隱藏'}</button>
          <button type="button" class="mini-ctrl-btn" id="l-toggle-collapse">▼ 展開</button>
        </div>
      </div>` : `
      <div class="card" style="padding-bottom:13px">
        <div class="dash-ctrl-bar">
          <div class="dash-ctrl-title">
            <span>本期收支・投資・儲蓄</span>
            <span style="font-size:11px;font-weight:500;color:var(--text-tertiary)">（點格仔可單獨隱藏，唔影響下方 Budget）</span>
          </div>
          <div class="dash-ctrl-btns">
            <button type="button" class="mini-ctrl-btn ${hideAll ? 'active' : ''}" id="l-toggle-mask">${hideAll ? '🙈 顯示數字' : '👁️ 隱藏數字'}</button>
            <button type="button" class="mini-ctrl-btn" id="l-toggle-collapse">▲ 收起</button>
          </div>
        </div>

        <div class="summary-quad" style="padding-bottom:0;border-bottom:none;margin-bottom:0">
          <button type="button" class="summary-cell" data-mask-metric="income">
            <div class="summary-label"><span>本期收入</span><span>${isMetricHidden('income') ? '🙈' : ''}</span></div>
            <div class="summary-val num ${isMetricHidden('income') ? 'val-masked' : 'val-income'}">${formatMetricMoney(income, 'income')}</div>
          </button>
          <button type="button" class="summary-cell" data-mask-metric="investment">
            <div class="summary-label"><span>本期投資（ETF/年金）</span><span>${isMetricHidden('investment') ? '🙈' : ''}</span></div>
            <div class="summary-val num ${isMetricHidden('investment') ? 'val-masked' : 'val-invest'}">${formatMetricMoney(investment, 'investment')}</div>
          </button>
          <button type="button" class="summary-cell" data-mask-metric="expense">
            <div class="summary-label"><span>本期支出</span><span>${isMetricHidden('expense') ? '🙈' : ''}</span></div>
            <div class="summary-val num ${isMetricHidden('expense') ? 'val-masked' : 'val-expense'}">${formatMetricMoney(expense, 'expense')}</div>
          </button>
          <button type="button" class="summary-cell" data-mask-metric="savings">
            <div class="summary-label"><span>餘下儲蓄（收−投−支）</span><span>${isMetricHidden('savings') ? '🙈' : ''}</span></div>
            <div class="summary-val num ${isMetricHidden('savings') ? 'val-masked' : (savings >= 0 ? 'val-primary' : 'val-expense')}">${formatMetricMoney(savings, 'savings', true)}</div>
          </button>
        </div>
      </div>`;

    // Section B: Remaining Consumption Budget (ALWAYS OPEN & VISIBLE)
    const budgetCardHtml = `
      <div class="card">
        <div class="budget-head">
          <div>
            <div class="budget-rem-label">
              <span>${b.remaining >= 0 ? '餘下消費 Budget' : '超出消費 Budget'}</span>
              <span class="scope-pill">${b.mode === 'percent' ? `可動用 ${b.percent}%` : '固定上限'} · ${esc(b.scopeLabel)}</span>
            </div>
            <div class="budget-rem-val num ${b.status === 'over' ? 'val-expense' : b.status === 'warn' ? 'val-warning' : 'val-primary'}">
              ${formatMoney(Math.abs(b.remaining))}
            </div>
          </div>
          <button class="budget-edit-btn" id="inline-budget-btn" type="button">設定 Budget</button>
        </div>

        ${formulaLine}

        <div class="progress-track">
          <div class="progress-fill ${b.status}" style="width:${barW}%"></div>
        </div>

        <div class="budget-foot num">
          <span>已用 ${formatMoney(b.spent)} / ${formatMoney(b.limit)}（${Math.round(b.pct)}%）</span>
          ${b.daysLeft !== null
            ? `<span>剩 ${b.daysLeft} 天 · 日均可用 ${formatMoney(b.dailyAllowance)}</span>`
            : `<span>非當期週期</span>`}
        </div>
        ${budgetBanner}
      </div>`;

    let bodyHtml = '';
    if (ui.ledgerMode === 'calendar') {
      bodyHtml = buildCalendarHtml(cycleYM, entries);
    } else {
      const filtered = entries.filter((e) => {
        if (ui.ledgerFilter === 'expense') return e.type === 'expense';
        if (ui.ledgerFilter === 'investment') return e.type === 'investment';
        if (ui.ledgerFilter === 'income') return e.type === 'income';
        if (ui.ledgerFilter === 'fixed') return e.nature === 'fixed';
        if (ui.ledgerFilter === 'amortized') return e.nature === 'amortized';
        if (ui.ledgerFilter === 'card') return e.type === 'expense' && e.paymentMethod === 'card';
        return true;
      });

      const filters = [
        { id: 'all', label: `全部 (${entries.length})` },
        { id: 'expense', label: '支出' },
        { id: 'investment', label: '投資' },
        { id: 'income', label: '收入' },
        { id: 'fixed', label: '固定' },
        { id: 'amortized', label: '攤分' },
        { id: 'card', label: '信用卡' }
      ];

      const groups = new Map();
      for (const item of filtered) {
        if (!groups.has(item.date)) groups.set(item.date, []);
        groups.get(item.date).push(item);
      }

      let listHtml = '';
      if (!filtered.length) {
        listHtml = `
          <div class="empty-state">
            <div class="empty-icon">📒</div>
            <div class="empty-title">此條件暫無紀錄</div>
            <div>按下方 <strong>＋</strong> 快速入數，或切換「日曆」點選日期補記</div>
            ${state.transactions.length === 0 ? `<div style="margin-top:12px"><button type="button" class="btn btn-sm btn-secondary" id="l-paste-import-btn">🔐 貼上私人匯入碼還原紀錄</button></div>` : ''}
          </div>`;
      } else {
        for (const [dateStr, items] of groups.entries()) {
          const dInc = round2(items.filter((i) => i.type === 'income').reduce((s, i) => s + i.amount, 0));
          const dInv = round2(items.filter((i) => i.type === 'investment').reduce((s, i) => s + i.amount, 0));
          const dExp = round2(items.filter((i) => i.type === 'expense').reduce((s, i) => s + i.amount, 0));
          const dObj = parseDateStr(dateStr);
          const wd = ['日','一','二','三','四','五','六'][dObj.getDay()];
          const [, mm, dd] = dateStr.split('-');
          const sumParts = [];
          if (dInc > 0) sumParts.push(`收 ${formatMoney(dInc)}`);
          if (dInv > 0) sumParts.push(`投 ${formatMoney(dInv)}`);
          if (dExp > 0) sumParts.push(`支 ${formatMoney(dExp)}`);

          listHtml += `
            <div class="day-group">
              <div class="day-header">
                <span>${Number(mm)}月${Number(dd)}日（週${wd}）</span>
                <span class="num">${sumParts.join(' · ')}</span>
              </div>
              <div class="tx-list">${items.map(renderTxRowHtml).join('')}</div>
            </div>`;
        }
      }

      const octBtnText = oct.topupTotal > 0
        ? `🟡 八達通增值 ${formatMoney(oct.topupTotal)} → 交通 ${formatMoney(oct.residualTransport)}`
        : '🟡 八達通自動增值（倒推交通費）';

      bodyHtml = `
        <div class="chip-row">
          <button class="chip" id="l-octopus-btn" type="button" style="border-color:rgba(196,118,10,0.35);background:var(--warning-soft);color:var(--warning)">${esc(octBtnText)}</button>
          ${filters.map((f) => `<button class="chip ${ui.ledgerFilter === f.id ? 'active' : ''}" data-filter="${f.id}" type="button">${esc(f.label)}</button>`).join('')}
        </div>
        ${listHtml}
      `;
    }

    container.innerHTML = `
      ${onboardHtml}

      <div class="period-bar">
        <div class="period-nav">
          <button type="button" id="l-prev" aria-label="上個週期">‹</button>
          <div class="period-label-wrap">
            <div class="period-label num">${formatCycleTitle(cycleYM)}</div>
            <div class="period-range num">${formatCycleRange(cycleYM)}</div>
          </div>
          <button type="button" id="l-next" aria-label="下個週期">›</button>
        </div>
        ${cycleYM !== todayCycle
          ? `<button class="today-chip" id="l-today" type="button">返回本期</button>`
          : `<span class="card-hint">出糧日 ${state.cycleStartDay} 號</span>`}
      </div>

      ${dashboardSectionHtml}
      ${budgetCardHtml}

      <div class="segmented" style="margin-bottom:11px">
        <button type="button" class="${ui.ledgerMode === 'list' ? 'active' : ''}" data-lmode="list">📋 明細清單</button>
        <button type="button" class="${ui.ledgerMode === 'calendar' ? 'active' : ''}" data-lmode="calendar">📅 日曆跳轉編輯</button>
      </div>

      ${bodyHtml}
    `;

    const openTutBtn = document.getElementById('l-open-tut');
    if (openTutBtn) openTutBtn.addEventListener('click', () => switchTab('tutorial'));
    const disTutBtn = document.getElementById('l-dismiss-tut');
    if (disTutBtn) disTutBtn.addEventListener('click', () => {
      state.uiPrefs.dismissedTutorialTip = true;
      saveState();
      renderLedger();
    });

    document.getElementById('l-prev').addEventListener('click', () => { ui.selectedCycle = addMonths(ui.selectedCycle, -1); renderLedger(); });
    document.getElementById('l-next').addEventListener('click', () => { ui.selectedCycle = addMonths(ui.selectedCycle, 1); renderLedger(); });
    const tb = document.getElementById('l-today');
    if (tb) tb.addEventListener('click', () => { ui.selectedCycle = getTodayCycleYM(); ui.selectedDate = getTodayDateStr(); renderLedger(); });

    document.getElementById('l-toggle-mask').addEventListener('click', toggleMasterHideAmounts);
    document.getElementById('l-toggle-collapse').addEventListener('click', () => {
      state.uiPrefs.collapseLedgerDash = !state.uiPrefs.collapseLedgerDash;
      saveState();
      renderLedger();
    });

    container.querySelectorAll('[data-mask-metric]').forEach((cell) => {
      cell.addEventListener('click', () => toggleSingleMetricHide(cell.dataset.maskMetric));
    });

    const bBtn = document.getElementById('inline-budget-btn');
    if (bBtn) bBtn.addEventListener('click', openBudgetSheet);

    const octBtn = document.getElementById('l-octopus-btn');
    if (octBtn) octBtn.addEventListener('click', openOctopusSheet);

    const pasteImpBtn = document.getElementById('l-paste-import-btn');
    if (pasteImpBtn) pasteImpBtn.addEventListener('click', openPasteImportSheet);

    container.querySelectorAll('[data-lmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.ledgerMode = btn.dataset.lmode;
        renderLedger();
      });
    });

    container.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => { ui.ledgerFilter = btn.dataset.filter; renderLedger(); });
    });

    container.querySelectorAll('[data-cal-date]').forEach((cell) => {
      cell.addEventListener('click', () => {
        const dt = cell.dataset.calDate;
        ui.selectedDate = dt;
        const targetCycle = getCycleForDate(dt, state.cycleStartDay);
        if (targetCycle !== ui.selectedCycle) ui.selectedCycle = targetCycle;
        renderLedger();
      });
    });

    const jumpInput = document.getElementById('cal-jump-date');
    if (jumpInput) {
      jumpInput.addEventListener('change', (e) => {
        const dt = e.target.value;
        if (!dt) return;
        ui.selectedDate = dt;
        ui.selectedCycle = getCycleForDate(dt, state.cycleStartDay);
        renderLedger();
      });
    }

    const addDayBtn = document.getElementById('cal-add-day');
    if (addDayBtn) {
      addDayBtn.addEventListener('click', () => openAddOrEditSheet({ initialDate: ui.selectedDate }));
    }

    bindTxRowClicks(container);
  }

  // ---------- TAB 2: DASHBOARD (EXACT GEOMETRIC PIE CHART) ----------
  function getDashCyclesAndLabel() {
    if (ui.dashMode === 'month') {
      return {
        cycles: [ui.dashCycle],
        label: formatCycleTitle(ui.dashCycle),
        sub: formatCycleRange(ui.dashCycle)
      };
    }
    if (ui.dashMode === 'half') {
      const startM = ui.dashHalfPart === 1 ? 1 : 7;
      const cycles = Array.from({ length: 6 }, (_, i) => formatYM(ui.dashHalfYear, startM + i));
      return {
        cycles,
        label: `${ui.dashHalfYear} ${ui.dashHalfPart === 1 ? '上半年 (1-6期)' : '下半年 (7-12期)'}`,
        sub: '6 個出糧週期匯總'
      };
    }
    const cycles = Array.from({ length: 12 }, (_, i) => formatYM(ui.dashYear, i + 1));
    return { cycles, label: `${ui.dashYear} 全年`, sub: '12 個出糧週期匯總' };
  }

  function buildDonutSVG(items, total, selectedCatId) {
    const cx = 120, cy = 120, rOut = 96, rIn = 64, rSel = 103;
    if (!items.length || total <= 0) {
      return `<svg class="pie-svg" viewBox="0 0 240 240"><circle cx="${cx}" cy="${cy}" r="80" fill="none" stroke="var(--surface-muted)" stroke-width="32" /></svg>`;
    }
    if (items.length === 1) {
      const it = items[0];
      const sel = selectedCatId === it.cat.id;
      return `<svg class="pie-svg" viewBox="0 0 240 240"><circle class="pie-slice" data-slice-cat="${esc(it.cat.id)}" cx="${cx}" cy="${cy}" r="${sel ? 82 : 80}" fill="none" stroke="${it.cat.color}" stroke-width="${sel ? 38 : 32}" /></svg>`;
    }
    const polar = (r, rad) => [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
    let angle = -Math.PI / 2;
    const paths = items.map((it) => {
      const sweep = (it.amount / total) * Math.PI * 2;
      const a0 = angle;
      const a1 = angle + sweep;
      angle = a1;
      if (sweep <= 0.0005) return '';
      const sel = selectedCatId === it.cat.id;
      const dim = selectedCatId && !sel;
      const R = sel ? rSel : rOut;
      const clampedA1 = sweep >= Math.PI * 2 - 0.001 ? a0 + Math.PI * 2 - 0.001 : a1;
      const large = (clampedA1 - a0) > Math.PI ? 1 : 0;
      const [x1, y1] = polar(R, a0);
      const [x2, y2] = polar(R, clampedA1);
      const [x3, y3] = polar(rIn, clampedA1);
      const [x4, y4] = polar(rIn, a0);
      const d = `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${R} ${R} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} L ${x3.toFixed(2)} ${y3.toFixed(2)} A ${rIn} ${rIn} 0 ${large} 0 ${x4.toFixed(2)} ${y4.toFixed(2)} Z`;
      return `<path class="pie-slice ${dim ? 'dimmed' : ''}" data-slice-cat="${esc(it.cat.id)}" d="${d}" fill="${it.cat.color}" stroke="#FFFFFF" stroke-width="${sweep > 0.04 ? 1.5 : 0.4}" stroke-linejoin="round" />`;
    }).join('');
    return `<svg class="pie-svg" viewBox="0 0 240 240">${paths}</svg>`;
  }

  function renderDashboard() {
    const container = document.getElementById('view-dashboard');
    const { cycles, label, sub } = getDashCyclesAndLabel();
    let totalInc = 0, totalInv = 0, totalExp = 0;
    const all = [];
    for (const c of cycles) {
      const t = getCycleTotals(c);
      totalInc += t.income; totalInv += t.investment; totalExp += t.expense;
      all.push(...t.entries);
    }
    totalInc = round2(totalInc); totalInv = round2(totalInv); totalExp = round2(totalExp);
    const netSav = round2(totalInc - totalInv - totalExp);

    const typed = all.filter((e) => e.type === ui.dashType);
    const typedTotal = round2(typed.reduce((s, e) => s + e.amount, 0));
    const catMap = new Map();
    for (const e of typed) {
      if (!catMap.has(e.categoryId)) catMap.set(e.categoryId, { cat: getCategory(ui.dashType, e.categoryId), amount: 0, entries: [] });
      const b = catMap.get(e.categoryId);
      b.amount = round2(b.amount + e.amount);
      b.entries.push(e);
    }
    const ranked = Array.from(catMap.values()).sort((a, b) => b.amount - a.amount);

    if (ui.dashSelectedCat && !ranked.some((r) => r.cat.id === ui.dashSelectedCat)) ui.dashSelectedCat = null;
    const active = ranked.find((r) => r.cat.id === ui.dashSelectedCat) || null;
    const typeNameMap = { expense: '總支出', investment: '總投資', income: '總收入' };
    const cLabel = active ? `${active.cat.icon} ${active.cat.name}` : typeNameMap[ui.dashType];
    const cVal = active ? active.amount : typedTotal;
    const cPct = active && typedTotal > 0 ? `${round2((active.amount / typedTotal) * 100)}%` : `${ranked.length} 個項目`;

    const hideAll = Boolean(state.uiPrefs.hideAmounts);
    const collapsed = Boolean(state.uiPrefs.collapseChartDash);

    let pmCard = '';
    if (ui.dashType === 'expense' && typedTotal > 0) {
      const pmMap = new Map();
      for (const e of typed) {
        const key = e.paymentMethod === 'card' ? `card:${e.cardId || 'x'}` : (e.paymentMethod || 'cash');
        if (!pmMap.has(key)) {
          let color = '#1E3A5F';
          if (e.paymentMethod === 'card') color = getCard(e.cardId)?.color || '#1D6FA5';
          else if (e.paymentMethod === 'cash') color = '#0F8A5F';
          else if (e.paymentMethod === 'octopus') color = '#C4760A';
          pmMap.set(key, { name: getPaymentLabel(e), isCard: e.paymentMethod === 'card', color, amount: 0, count: 0 });
        }
        const b = pmMap.get(key); b.amount = round2(b.amount + e.amount); b.count++;
      }
      const pmList = Array.from(pmMap.values()).sort((a, b) => b.amount - a.amount);
      pmCard = `
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">支出方式／信用卡統計</h2>
            <span class="card-hint">按卡別與現金</span>
          </div>
          ${pmList.map((pm) => {
            const pct = round2((pm.amount / typedTotal) * 100);
            return `
              <div class="rank-item">
                <div class="rank-btn" style="cursor:default">
                  <div class="cat-badge" style="background:${pm.color}18;font-size:16px">${pm.isCard ? '💳' : '💵'}</div>
                  <div class="rank-info">
                    <div class="rank-head">
                      <span class="rank-name">${esc(pm.name)} <span class="rank-count">${pm.count} 筆</span></span>
                      <span class="num" style="font-weight:700">${hideAll ? `${CURRENCY} ••••` : formatMoney(pm.amount)} <span class="card-hint">(${pct}%)</span></span>
                    </div>
                    <div class="rank-bar-track"><div class="rank-bar-fill" style="width:${pct}%;background:${pm.color}"></div></div>
                  </div>
                </div>
              </div>`;
          }).join('')}
        </div>`;
    }

    const kpiSection = collapsed ? `
      <div class="collapsed-dash-bar">
        <div class="dash-ctrl-title"><span>📊 期內收支・投資・儲蓄總覽（已收起）</span></div>
        <div class="dash-ctrl-btns">
          <button type="button" class="mini-ctrl-btn" id="d-toggle-mask">${hideAll ? '🙈 顯示' : '👁️ 隱藏'}</button>
          <button type="button" class="mini-ctrl-btn" id="d-toggle-collapse">▼ 展開</button>
        </div>
      </div>` : `
      <div class="dash-ctrl-bar" style="margin-bottom:7px;padding:0 2px">
        <div class="dash-ctrl-title">
          <span>期內收支總覽</span>
          <span style="font-size:11px;font-weight:500;color:var(--text-tertiary)">（點格仔可單獨隱藏）</span>
        </div>
        <div class="dash-ctrl-btns">
          <button type="button" class="mini-ctrl-btn ${hideAll ? 'active' : ''}" id="d-toggle-mask">${hideAll ? '🙈 顯示數字' : '👁️ 隱藏數字'}</button>
          <button type="button" class="mini-ctrl-btn" id="d-toggle-collapse">▲ 收起</button>
        </div>
      </div>
      <div class="kpi-grid-4">
        <button type="button" class="kpi-tile" data-mask-metric="income">
          <div class="kpi-label"><span>總收入</span><span>${isMetricHidden('income') ? '🙈' : ''}</span></div>
          <div class="kpi-val num ${isMetricHidden('income') ? 'val-masked' : 'val-income'}">${formatMetricMoney(totalInc, 'income')}</div>
        </button>
        <button type="button" class="kpi-tile" data-mask-metric="investment">
          <div class="kpi-label"><span>總投資</span><span>${isMetricHidden('investment') ? '🙈' : ''}</span></div>
          <div class="kpi-val num ${isMetricHidden('investment') ? 'val-masked' : 'val-invest'}">${formatMetricMoney(totalInv, 'investment')}</div>
        </button>
        <button type="button" class="kpi-tile" data-mask-metric="expense">
          <div class="kpi-label"><span>總支出</span><span>${isMetricHidden('expense') ? '🙈' : ''}</span></div>
          <div class="kpi-val num ${isMetricHidden('expense') ? 'val-masked' : 'val-expense'}">${formatMetricMoney(totalExp, 'expense')}</div>
        </button>
        <button type="button" class="kpi-tile" data-mask-metric="savings">
          <div class="kpi-label"><span>餘下淨儲蓄</span><span>${isMetricHidden('savings') ? '🙈' : ''}</span></div>
          <div class="kpi-val num ${isMetricHidden('savings') ? 'val-masked' : (netSav >= 0 ? 'val-primary' : 'val-expense')}">${formatMetricMoney(netSav, 'savings', true)}</div>
        </button>
      </div>`;

    container.innerHTML = `
      <div class="segmented">
        <button type="button" class="${ui.dashMode === 'month' ? 'active' : ''}" data-dm="month">每週期</button>
        <button type="button" class="${ui.dashMode === 'half' ? 'active' : ''}" data-dm="half">每半年</button>
        <button type="button" class="${ui.dashMode === 'year' ? 'active' : ''}" data-dm="year">每年</button>
      </div>

      <div class="period-bar">
        <div class="period-nav">
          <button type="button" id="d-prev">‹</button>
          <div class="period-label-wrap">
            <div class="period-label num">${esc(label)}</div>
            <div class="period-range num">${esc(sub)}</div>
          </div>
          <button type="button" id="d-next">›</button>
        </div>
        <span class="card-hint">${cycles.length} 期</span>
      </div>

      ${kpiSection}

      <div class="card">
        <div class="segmented" style="margin-bottom:10px">
          <button type="button" class="${ui.dashType === 'expense' ? 'active' : ''}" data-dt="expense">支出佔比</button>
          <button type="button" class="${ui.dashType === 'investment' ? 'active' : ''}" data-dt="investment">投資佔比</button>
          <button type="button" class="${ui.dashType === 'income' ? 'active' : ''}" data-dt="income">收入佔比</button>
        </div>

        <div class="pie-stage">
          <div class="pie-wrap">
            ${buildDonutSVG(ranked, typedTotal, ui.dashSelectedCat)}
            <div class="pie-center">
              <div class="pie-center-label">${esc(cLabel)}</div>
              <div class="pie-center-val num">${isMetricHidden(ui.dashType) ? `${CURRENCY} ••••` : formatMoney(cVal)}</div>
              <div class="pie-center-pct num">${esc(cPct)}</div>
            </div>
          </div>
          ${ranked.length ? `<div class="card-hint" style="margin-top:4px">點擊扇區或下方項目展開細項</div>` : ''}
        </div>

        ${!ranked.length
          ? `<div class="empty-state" style="border:none;padding:18px 8px">此時段未有紀錄</div>`
          : `<div>${ranked.map((r) => {
              const pct = typedTotal > 0 ? round2((r.amount / typedTotal) * 100) : 0;
              const open = ui.dashSelectedCat === r.cat.id;
              return `
                <div class="rank-item">
                  <button class="rank-btn" type="button" data-rc="${esc(r.cat.id)}">
                    <div class="cat-badge" style="background:${r.cat.color}18">${r.cat.icon}</div>
                    <div class="rank-info">
                      <div class="rank-head">
                        <span class="rank-name">${esc(r.cat.name)} <span class="rank-count">${r.entries.length} 筆</span></span>
                        <span class="num" style="font-weight:700">${isMetricHidden(ui.dashType) ? `${CURRENCY} ••••` : formatMoney(r.amount)} <span class="card-hint">(${pct}%)</span></span>
                      </div>
                      <div class="rank-bar-track"><div class="rank-bar-fill" style="width:${pct}%;background:${r.cat.color}"></div></div>
                    </div>
                  </button>
                  ${open ? `
                    <div class="rank-sublist">
                      ${r.entries.slice(0, 12).map((e) => `
                        <div class="rank-subrow">
                          <span>${e.date} · ${esc(e.note || getPaymentLabel(e))}${e.nature === 'amortized' ? ` (${e.installmentIndex}/${e.installmentTotal})` : ''}</span>
                          <strong class="num">${formatMoney(e.amount)}</strong>
                        </div>`).join('')}
                    </div>` : ''}
                </div>`;
            }).join('')}</div>`}
      </div>
      ${pmCard}
    `;

    container.querySelectorAll('[data-dm]').forEach((b) => b.addEventListener('click', () => { ui.dashMode = b.dataset.dm; ui.dashSelectedCat = null; renderDashboard(); }));
    container.querySelectorAll('[data-dt]').forEach((b) => b.addEventListener('click', () => { ui.dashType = b.dataset.dt; ui.dashSelectedCat = null; renderDashboard(); }));
    document.getElementById('d-prev').addEventListener('click', () => {
      if (ui.dashMode === 'month') ui.dashCycle = addMonths(ui.dashCycle, -1);
      else if (ui.dashMode === 'half') { if (ui.dashHalfPart === 1) { ui.dashHalfYear--; ui.dashHalfPart = 2; } else ui.dashHalfPart = 1; }
      else ui.dashYear--;
      ui.dashSelectedCat = null; renderDashboard();
    });
    document.getElementById('d-next').addEventListener('click', () => {
      if (ui.dashMode === 'month') ui.dashCycle = addMonths(ui.dashCycle, 1);
      else if (ui.dashMode === 'half') { if (ui.dashHalfPart === 2) { ui.dashHalfYear++; ui.dashHalfPart = 1; } else ui.dashHalfPart = 2; }
      else ui.dashYear++;
      ui.dashSelectedCat = null; renderDashboard();
    });

    document.getElementById('d-toggle-mask').addEventListener('click', toggleMasterHideAmounts);
    document.getElementById('d-toggle-collapse').addEventListener('click', () => {
      state.uiPrefs.collapseChartDash = !state.uiPrefs.collapseChartDash;
      saveState();
      renderDashboard();
    });
    container.querySelectorAll('[data-mask-metric]').forEach((tile) => {
      tile.addEventListener('click', () => toggleSingleMetricHide(tile.dataset.maskMetric));
    });

    const toggle = (id) => { ui.dashSelectedCat = ui.dashSelectedCat === id ? null : id; renderDashboard(); };
    container.querySelectorAll('[data-slice-cat]').forEach((el) => el.addEventListener('click', () => toggle(el.dataset.sliceCat)));
    container.querySelectorAll('[data-rc]').forEach((el) => el.addEventListener('click', () => toggle(el.dataset.rc)));
  }

  // ---------- TAB 3: SAVINGS & WEALTH ----------
  function buildSavingsComboSVG(slice, masked) {
    if (!slice.length) return '';
    const W = 440, H = 190, padL = 12, padR = 12, padT = 22, padB = 26;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const barMaxAbs = Math.max(1000, ...slice.map((s) => Math.abs(s.savings)));
    const zeroY = padT + plotH * 0.72;
    const maxPosH = zeroY - padT - 12, maxNegH = padT + plotH - zeroY - 4;
    const cVals = slice.map((s) => s.cumulativeSavings);
    const minC = Math.min(...cVals), maxC = Math.max(...cVals), spanC = Math.max(1000, maxC - minC);
    const step = plotW / slice.length, bw = Math.min(28, step * 0.44);

    let bars = '', labels = '';
    const pts = [];
    slice.forEach((it, idx) => {
      const cx = padL + step * idx + step / 2;
      if (it.savings >= 0) {
        const h = Math.max(3, (it.savings / barMaxAbs) * maxPosH);
        bars += `<rect x="${cx - bw / 2}" y="${zeroY - h}" width="${bw}" height="${h}" rx="4" fill="var(--income)" opacity="0.28" />`;
      } else {
        const h = Math.max(3, (Math.abs(it.savings) / barMaxAbs) * maxNegH);
        bars += `<rect x="${cx - bw / 2}" y="${zeroY}" width="${bw}" height="${h}" rx="4" fill="var(--expense)" opacity="0.32" />`;
      }
      const ly = padT + 8 + (1 - (it.cumulativeSavings - minC) / spanC) * (plotH - 26);
      pts.push({ x: cx, y: ly, it });
      labels += `<text x="${cx}" y="${H - 7}" text-anchor="middle" font-size="11" fill="var(--text-secondary)">${Number(it.cycleYM.split('-')[1])}月</text>`;
    });

    const poly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const dots = pts.map((p, idx) => `
      <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.2" fill="var(--surface)" stroke="var(--primary)" stroke-width="2.5" />
      ${(!masked && (idx === 0 || idx === pts.length - 1)) ? `<text x="${p.x.toFixed(1)}" y="${Math.max(12, p.y - 9).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--primary)">${Math.round(p.it.cumulativeSavings / 1000)}k</text>` : ''}
    `).join('');

    return `
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">
        <line x1="${padL}" y1="${zeroY}" x2="${W - padR}" y2="${zeroY}" stroke="var(--border-strong)" stroke-dasharray="3 3" stroke-width="1" />
        ${bars}
        ${pts.length > 1 ? `<polyline fill="none" stroke="var(--primary)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="${poly}" />` : ''}
        ${dots}
        ${labels}
      </svg>`;
  }

  function renderSavings() {
    const container = document.getElementById('view-savings');
    const todayC = getTodayCycleYM();
    const { y: curYear, m: curMonth } = parseYM(todayC);
    const fullTl = getSavingsTimeline(todayC);
    const hideAll = Boolean(state.uiPrefs.hideAmounts);
    const maskSav = isMetricHidden('savings');
    const maskInv = isMetricHidden('investment');

    let viewTitle = '';
    let viewSub = '';
    let heroSavings = 0;
    let heroInvestment = 0;
    let heroWealth = 0;
    let displayCycles = [];
    let chartSlice = [];
    let tableCumColTitle = '累積儲蓄';
    let showInitBtn = false;
    let showRangeBtns = false;

    if (ui.savingsMode === 'ytd') {
      // 今年 YTD：1 月至本月週期（從 0 起計今年累積）
      let runSav = 0, runInv = 0;
      for (let m = 1; m <= curMonth; m++) {
        const c = formatYM(curYear, m);
        const t = getCycleTotals(c);
        runSav = round2(runSav + t.savings);
        runInv = round2(runInv + t.investment);
        displayCycles.push({
          cycleYM: c,
          income: t.income,
          investment: t.investment,
          expense: t.expense,
          savings: t.savings,
          cumulativeSavings: runSav,
          cumulativeInvestment: runInv
        });
      }
      heroSavings = runSav;
      heroInvestment = runInv;
      heroWealth = round2(runSav + runInv);
      chartSlice = displayCycles;
      viewTitle = `${curYear} 年 YTD 累積儲蓄（1–${curMonth} 月週期）`;
      viewSub = '只計算今年至今的純淨儲蓄（不含往年結餘）';
      tableCumColTitle = 'YTD 累積';
    } else if (ui.savingsMode === 'year') {
      // 按年份：選定年份全年 12 個週期
      const yr = ui.savingsYear || curYear;
      let runSav = 0, runInv = 0;
      for (let m = 1; m <= 12; m++) {
        const c = formatYM(yr, m);
        const t = getCycleTotals(c);
        runSav = round2(runSav + t.savings);
        runInv = round2(runInv + t.investment);
        displayCycles.push({
          cycleYM: c,
          income: t.income,
          investment: t.investment,
          expense: t.expense,
          savings: t.savings,
          cumulativeSavings: runSav,
          cumulativeInvestment: runInv
        });
      }
      heroSavings = runSav;
      heroInvestment = runInv;
      heroWealth = round2(runSav + runInv);
      chartSlice = displayCycles;
      viewTitle = `${yr} 全年累積儲蓄（1–12 月週期）`;
      viewSub = `${yr} 年內所有週期（收入 − 投資 − 支出）合計`;
      tableCumColTitle = `${yr} 累積`;
    } else {
      // 總累積：期初結餘 + 歷年至今全部週期
      displayCycles = fullTl.cycles;
      heroSavings = fullTl.totalSavings;
      heroInvestment = fullTl.totalInvestment;
      heroWealth = fullTl.totalWealth;
      for (let i = ui.savingsRange - 1; i >= 0; i--) {
        const c = addMonths(todayC, -i);
        const found = displayCycles.find((x) => x.cycleYM === c);
        chartSlice.push(found || { cycleYM: c, income: 0, investment: 0, expense: 0, savings: 0, cumulativeSavings: fullTl.initialSavings });
      }
      viewTitle = `總累積儲蓄（截至 ${formatCycleTitle(todayC)}）`;
      viewSub = maskSav
        ? '期初及累積金額已隱藏'
        : `期初 ${formatMoney(fullTl.initialSavings)} + 記帳餘下 ${formatMoney(round2(fullTl.totalSavings - fullTl.initialSavings), true)}`;
      tableCumColTitle = '總累積';
      showInitBtn = true;
      showRangeBtns = true;
    }

    const sumIncome = round2(displayCycles.reduce((s, c) => s + c.income, 0));
    const sumExpense = round2(displayCycles.reduce((s, c) => s + c.expense, 0));
    const sumInvest = round2(displayCycles.reduce((s, c) => s + c.investment, 0));
    const sumSav = round2(displayCycles.reduce((s, c) => s + c.savings, 0));
    const periodSavRate = sumIncome > 0 ? round2((sumSav / sumIncome) * 100) : 0;
    const periodInvRate = sumIncome > 0 ? round2((sumInvest / sumIncome) * 100) : 0;
    const curCycleObj = fullTl.cycles[fullTl.cycles.length - 1] || { income: 0, investment: 0, expense: 0, savings: 0 };

    const yearNavHtml = ui.savingsMode === 'year' ? `
      <div class="period-bar">
        <div class="period-nav">
          <button type="button" id="sav-prev-yr" aria-label="上一年">‹</button>
          <div class="period-label-wrap">
            <div class="period-label num">${ui.savingsYear} 年</div>
            <div class="period-range num">1 月至 12 月週期</div>
          </div>
          <button type="button" id="sav-next-yr" aria-label="下一年">›</button>
        </div>
        ${ui.savingsYear !== curYear ? `<button class="today-chip" id="sav-cur-yr" type="button">返回今年</button>` : `<span class="card-hint">全年檢視</span>`}
      </div>` : '';

    container.innerHTML = `
      <div class="segmented" style="margin-bottom:11px">
        <button type="button" class="${ui.savingsMode === 'ytd' ? 'active' : ''}" data-smode="ytd">今年 YTD</button>
        <button type="button" class="${ui.savingsMode === 'all' ? 'active' : ''}" data-smode="all">總累積</button>
        <button type="button" class="${ui.savingsMode === 'year' ? 'active' : ''}" data-smode="year">按年份</button>
      </div>

      ${yearNavHtml}

      <div class="savings-hero">
        <div class="savings-hero-top">
          <span style="font-size:12.5px;font-weight:700;opacity:0.92">${esc(viewTitle)}</span>
          <div style="display:flex;gap:6px;align-items:center">
            <span class="savings-formula">儲蓄 = 收入 − 投資 − 支出</span>
            <button class="savings-init-btn" id="sav-toggle-mask" type="button">${hideAll ? '🙈 顯示' : '👁️ 隱藏'}</button>
          </div>
        </div>
        <div class="savings-total-val num">${maskSav ? `${CURRENCY} ••••` : formatMoney(heroSavings, ui.savingsMode !== 'all')}</div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;font-size:12px;opacity:0.88">
          <span class="num">${esc(viewSub)}</span>
          ${showInitBtn ? `<button class="savings-init-btn" id="sav-edit-init" type="button">設定期初</button>` : ''}
        </div>
        <div class="savings-hero-split num">
          <div>
            <span style="opacity:0.8">${ui.savingsMode === 'ytd' ? '今年 YTD 累積投資' : ui.savingsMode === 'year' ? `${ui.savingsYear} 累積投資` : '歷年累積投資投入'}</span>
            <strong>${maskInv ? `${CURRENCY} ••••` : formatMoney(heroInvestment)}</strong>
          </div>
          <div>
            <span style="opacity:0.8">${ui.savingsMode === 'ytd' ? '今年 YTD 儲蓄 + 投資' : ui.savingsMode === 'year' ? `${ui.savingsYear} 儲蓄 + 投資` : '總財富累積（儲蓄 + 投資）'}</span>
            <strong>${(maskSav || maskInv) ? `${CURRENCY} ••••` : formatMoney(heroWealth)}</strong>
          </div>
        </div>
      </div>

      <div class="kpi-grid-4">
        ${ui.savingsMode === 'year' ? `
          <button type="button" class="kpi-tile" data-mask-metric="income">
            <div class="kpi-label"><span>${ui.savingsYear} 總收入</span><span>${isMetricHidden('income') ? '🙈' : ''}</span></div>
            <div class="kpi-val num ${isMetricHidden('income') ? 'val-masked' : 'val-income'}">${formatMetricMoney(sumIncome, 'income')}</div>
          </button>
          <button type="button" class="kpi-tile" data-mask-metric="expense">
            <div class="kpi-label"><span>${ui.savingsYear} 總支出</span><span>${isMetricHidden('expense') ? '🙈' : ''}</span></div>
            <div class="kpi-val num ${isMetricHidden('expense') ? 'val-masked' : 'val-expense'}">${formatMetricMoney(sumExpense, 'expense')}</div>
          </button>
        ` : `
          <button type="button" class="kpi-tile" data-mask-metric="savings">
            <div class="kpi-label"><span>本期餘下儲蓄</span><span>${maskSav ? '🙈' : ''}</span></div>
            <div class="kpi-val num ${maskSav ? 'val-masked' : (curCycleObj.savings >= 0 ? 'val-income' : 'val-expense')}">${formatMetricMoney(curCycleObj.savings, 'savings', true)}</div>
          </button>
          <button type="button" class="kpi-tile" data-mask-metric="investment">
            <div class="kpi-label"><span>本期投資投入</span><span>${maskInv ? '🙈' : ''}</span></div>
            <div class="kpi-val num ${maskInv ? 'val-masked' : 'val-invest'}">${formatMetricMoney(curCycleObj.investment, 'investment')}</div>
          </button>
        `}
        <div class="kpi-tile">
          <div class="kpi-label"><span>${ui.savingsMode === 'ytd' ? '今年 YTD 儲蓄率' : ui.savingsMode === 'year' ? `${ui.savingsYear} 儲蓄率` : '歷年平均儲蓄率'}</span></div>
          <div class="kpi-val num ${periodSavRate >= 0 ? 'val-primary' : 'val-expense'}">${periodSavRate}%</div>
        </div>
        <div class="kpi-tile">
          <div class="kpi-label"><span>${ui.savingsMode === 'ytd' ? '今年 YTD 投資率' : ui.savingsMode === 'year' ? `${ui.savingsYear} 投資率` : '歷年平均投資率'}</span></div>
          <div class="kpi-val num val-invest">${periodInvRate}%</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">${ui.savingsMode === 'ytd' ? `${curYear} YTD 儲蓄走勢` : ui.savingsMode === 'year' ? `${ui.savingsYear} 全年儲蓄走勢` : '每期餘下 & 總累積走勢'}</h2>
          ${showRangeBtns ? `
            <div class="pill-grid">
              <button class="btn btn-sm ${ui.savingsRange === 6 ? 'btn-primary' : 'btn-secondary'}" data-sr="6" type="button">近 6 期</button>
              <button class="btn btn-sm ${ui.savingsRange === 12 ? 'btn-primary' : 'btn-secondary'}" data-sr="12" type="button">近 12 期</button>
            </div>` : `<span class="card-hint">${chartSlice.length} 個週期</span>`}
        </div>
        <div class="chart-legend">
          <span class="legend-item"><span class="legend-dot" style="background:var(--primary)"></span>${esc(tableCumColTitle)}折線</span>
          <span class="legend-item"><span class="legend-dot" style="background:var(--income);opacity:0.45"></span>當期餘下儲蓄</span>
          <span class="legend-item"><span class="legend-dot" style="background:var(--expense);opacity:0.45"></span>當期透支</span>
        </div>
        ${buildSavingsComboSVG(chartSlice, maskSav)}
      </div>

      <div class="card">
        <div class="card-header">
          <h2 class="card-title">逐期收支・投資・儲蓄明細</h2>
          <span class="card-hint">${CURRENCY}</span>
        </div>
        <div class="table-scroll">
          <table class="data-table num">
            <thead>
              <tr>
                <th>週期</th>
                <th>收入</th>
                <th>投資</th>
                <th>支出</th>
                <th>餘下儲蓄</th>
                <th>${esc(tableCumColTitle)}</th>
              </tr>
            </thead>
            <tbody>
              ${[...displayCycles].reverse().map((m) => `
                <tr>
                  <td><strong>${m.cycleYM}</strong></td>
                  <td class="val-income">${hideAll ? '••••' : formatMoney(m.income)}</td>
                  <td class="val-invest">${hideAll ? '••••' : formatMoney(m.investment)}</td>
                  <td class="val-expense">${hideAll ? '••••' : formatMoney(m.expense)}</td>
                  <td class="${m.savings >= 0 ? 'val-primary' : 'val-expense'}" style="font-weight:700">${hideAll ? '••••' : formatMoney(m.savings, true)}</td>
                  <td style="font-weight:700">${hideAll ? '••••' : formatMoney(m.cumulativeSavings)}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-smode]').forEach((b) => b.addEventListener('click', () => {
      ui.savingsMode = b.dataset.smode;
      renderSavings();
    }));

    const prevYr = document.getElementById('sav-prev-yr');
    if (prevYr) prevYr.addEventListener('click', () => { ui.savingsYear -= 1; renderSavings(); });
    const nextYr = document.getElementById('sav-next-yr');
    if (nextYr) nextYr.addEventListener('click', () => { ui.savingsYear += 1; renderSavings(); });
    const curYrBtn = document.getElementById('sav-cur-yr');
    if (curYrBtn) curYrBtn.addEventListener('click', () => { ui.savingsYear = curYear; renderSavings(); });

    document.getElementById('sav-toggle-mask').addEventListener('click', toggleMasterHideAmounts);
    const initBtn = document.getElementById('sav-edit-init');
    if (initBtn) initBtn.addEventListener('click', openInitialSavingsSheet);
    container.querySelectorAll('[data-mask-metric]').forEach((tile) => {
      tile.addEventListener('click', () => toggleSingleMetricHide(tile.dataset.maskMetric));
    });
    container.querySelectorAll('[data-sr]').forEach((b) => b.addEventListener('click', () => { ui.savingsRange = Number(b.dataset.sr); renderSavings(); }));
  }

  // ---------- TAB 4: SETTINGS ----------
  function renderSettings() {
    const container = document.getElementById('view-settings');
    const todayC = getTodayCycleYM();
    const curBudget = getCycleBudgetStats(todayC);
    const oct = getCycleOctopusStats(todayC);
    const isPercent = state.budget.mode === 'percent';
    const eff = getEffectiveBudgetExclusions(state.budget);
    const incFixed = !eff.excludeFixed;
    const incAmort = !eff.excludeAmortized;

    container.innerHTML = `
      <div class="card" style="background:linear-gradient(135deg, #1E3A5F 0%, #2B5282 100%);color:#FFFFFF">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
          <div>
            <div style="font-weight:800;font-size:15px">📖 新手圖文教學（附實機截圖）</div>
            <div style="font-size:12px;opacity:0.88;margin-top:2px">1 分鐘睇明週期、八達通自動增值、Budget 與安裝</div>
          </div>
          <button type="button" class="onboard-cta" id="st-open-tut">打開教學</button>
        </div>
      </div>

      <div class="settings-group-title">記帳週期、消費 Budget 與八達通</div>
      <div class="card">
        <div class="settings-row">
          <div class="settings-row-main">
            <div class="settings-row-title">出糧日週期（Day 1）</div>
            <div class="settings-row-sub num">每月 ${state.cycleStartDay} 日開始 · 本期 ${formatCycleRange(todayC)}</div>
          </div>
          <button class="btn btn-sm btn-secondary" id="st-cycle-btn" type="button">更改出糧日</button>
        </div>
        <div class="settings-row">
          <div class="settings-row-main">
            <div class="settings-row-title">消費 Budget 上限設定</div>
            <div class="settings-row-sub num">${isPercent ? `扣起投資及固定開支後 × ${state.budget.percentOfDisposable}% = ${formatMoney(curBudget.limit)}` : `自訂固定上限 ${formatMoney(state.budget.monthlyAmount)}`}</div>
          </div>
          <button class="btn btn-sm btn-secondary" id="st-budget-btn" type="button">修改</button>
        </div>
        <div class="settings-row">
          <div class="settings-row-main">
            <div class="settings-row-title">🟡 八達通自動增值（倒推交通費）</div>
            <div class="settings-row-sub num">${oct.topupTotal > 0 ? `本期增值 ${formatMoney(oct.topupTotal)} − 已記食買 ${formatMoney(oct.nonTransportSpent)} = 交通 ${formatMoney(oct.residualTransport)}` : '記低自動增值，食飯照記，餘額自動計交通，零重複計數'}</div>
          </div>
          <button class="btn btn-sm btn-secondary" id="st-octopus-btn" type="button">管理</button>
        </div>

        ${!isPercent ? `
          <div class="settings-row">
            <div class="settings-row-main">
              <div class="settings-row-title">
                <span>計埋「每月固定開支」？</span>
                <span class="tag ${incFixed ? 'tag-amort' : 'tag-fixed'}">${incFixed ? '一齊扣 Budget' : '唔計（只睇日常洗費）'}</span>
              </div>
              <div class="settings-row-sub">例如供樓、交租、家用、電話月費（只於自訂固定金額模式適用）</div>
            </div>
            <label class="switch"><input type="checkbox" id="st-inc-fixed" ${incFixed ? 'checked' : ''} /><span class="slider"></span></label>
          </div>` : ''}

        ${!(isPercent && state.budget.deductAmortizedFromBase) ? `
          <div class="settings-row">
            <div class="settings-row-main">
              <div class="settings-row-title">
                <span>計埋「年度攤分大數」？</span>
                <span class="tag ${incAmort ? 'tag-amort' : 'tag-fixed'}">${incAmort ? '一齊扣 Budget' : '唔計（大額年費另計）'}</span>
              </div>
              <div class="settings-row-sub">例如年繳保險、交稅等按月除開嘅年費（預設關閉，唔影響每月零用額）</div>
            </div>
            <label class="switch"><input type="checkbox" id="st-inc-amort" ${incAmort ? 'checked' : ''} /><span class="slider"></span></label>
          </div>` : ''}

        <div class="plain-summary-box" style="margin-bottom:2px">${getPlainBudgetScopeSentence(state.budget.mode, incFixed, incAmort, state.budget.deductAmortizedFromBase)}</div>
      </div>

      <div class="settings-group-title">每期固定自動入帳（支援期數／結束日期）</div>
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">固定規則 (${state.recurringRules.length})</h2>
          <button class="btn btn-sm btn-primary" id="st-add-rec" type="button">＋ 新增固定</button>
        </div>
        ${state.recurringRules.length === 0
          ? `<div class="card-hint" style="padding:8px 0">尚未設定固定入帳規則（如月薪、月供 ETF、租金、分期合約）</div>`
          : state.recurringRules.map((r) => {
            const cat = getCategory(r.type, r.categoryId);
            const valCls = r.type === 'income' ? 'val-income' : r.type === 'investment' ? 'val-invest' : 'val-expense';
            const info = getRuleScheduleInfo(r);
            const elapsed = Math.max(0, monthDiff(r.startCycle, todayC) + 1);
            const progressTag = info.totalPeriods
              ? `<span class="tag tag-fixed">進度 ${Math.min(info.totalPeriods, elapsed)}/${info.totalPeriods} 期</span>`
              : `<span class="tag tag-card">♾️ 持續</span>`;
            return `
              <div class="rule-card-item">
                <div class="rule-top">
                  <div>
                    <div class="settings-row-title">
                      <span>${cat.icon} ${esc(cat.name)}</span>
                      <span class="num ${valCls}">${r.type === 'income' ? '+' : '-'}${formatMoney(r.amount)}</span>
                      ${progressTag}
                    </div>
                    <div class="settings-row-sub num">
                      每月 ${r.dayOfMonth} 日入帳 · 由 ${r.startCycle} 起 · <strong>${esc(info.summaryText)}</strong>${r.note ? `<br/>備註：${esc(r.note)}` : ''}
                    </div>
                  </div>
                  <label class="switch"><input type="checkbox" data-trec="${esc(r.id)}" ${r.active ? 'checked' : ''} /><span class="slider"></span></label>
                </div>
                <div class="rule-actions">
                  <button class="btn btn-sm btn-secondary" data-erec="${esc(r.id)}" type="button">編輯期限／金額</button>
                  <button class="btn btn-sm btn-danger" data-drec="${esc(r.id)}" type="button">刪除</button>
                </div>
              </div>`;
          }).join('')}
      </div>

      <div class="settings-group-title">攤分計畫（年金 / 保險 / 稅項總額均攤）</div>
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">所有攤分計畫 (${state.amortizations.length})</h2>
          <button class="btn btn-sm btn-primary" id="st-add-amo" type="button">＋ 新增攤分</button>
        </div>
        ${state.amortizations.length === 0
          ? `<div class="card-hint" style="padding:8px 0">尚未建立攤分計畫（支援年度年金、年繳保險、薪俸稅均攤）</div>`
          : state.amortizations.map((a) => {
            const cat = getCategory(a.type || 'expense', a.categoryId);
            const perM = round2(a.totalAmount / a.months);
            const endC = addMonths(a.startCycle, a.months - 1);
            const elapsed = Math.min(a.months, Math.max(0, monthDiff(a.startCycle, todayC) + 1));
            const pct = Math.round((elapsed / a.months) * 100);
            return `
              <div class="rule-card-item">
                <div class="rule-top">
                  <div>
                    <div class="settings-row-title">${cat.icon} ${esc(a.title)} ${a.type === 'investment' ? '<span class="tag tag-invest">投資</span>' : '<span class="tag tag-amort">支出</span>'}</div>
                    <div class="settings-row-sub num">總額 ${formatMoney(a.totalAmount)} ÷ ${a.months} 期 = <strong>${formatMoney(perM)}/期</strong> · ${a.startCycle} 至 ${endC}（${elapsed}/${a.months}）</div>
                  </div>
                </div>
                <div class="progress-track" style="height:6px;margin:7px 0 6px"><div class="progress-fill safe" style="width:${pct}%"></div></div>
                <div class="rule-actions">
                  <button class="btn btn-sm btn-secondary" data-edit-amo="${esc(a.id)}" type="button">編輯</button>
                  <button class="btn btn-sm btn-danger" data-del-amo="${esc(a.id)}" type="button">刪除</button>
                </div>
              </div>`;
          }).join('')}
      </div>

      <div class="settings-group-title">自訂信用卡</div>
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">我的信用卡 (${state.creditCards.length})</h2>
          <button class="btn btn-sm btn-primary" id="st-add-card" type="button">＋ 新增卡</button>
        </div>
        ${state.creditCards.length === 0
          ? `<div class="card-hint" style="padding:6px 0">尚未新增信用卡（可按右上角「＋ 新增卡」加入常用信用卡）</div>`
          : state.creditCards.map((c) => `
          <div class="settings-row">
            <div style="display:flex;align-items:center;gap:10px;min-width:0">
              <span class="cat-badge" style="width:34px;height:34px;font-size:15px;background:${c.color}18">💳</span>
              <div>
                <div class="settings-row-title">${esc(c.name)}</div>
                <div class="settings-row-sub num">${c.last4 ? `尾數 ${esc(c.last4)}` : '未設尾數'}</div>
              </div>
            </div>
            <div style="display:flex;gap:6px">
              <button class="btn btn-sm btn-secondary" data-ecard="${esc(c.id)}" type="button">編輯</button>
              <button class="btn btn-sm btn-danger" data-dcard="${esc(c.id)}" type="button">刪除</button>
            </div>
          </div>`).join('')}
      </div>

      <div class="settings-group-title">自訂收入・投資・支出項目</div>
      <div class="card">
        <div class="card-header"><h2 class="card-title">收入項目</h2><button class="btn btn-sm btn-primary" id="st-add-ic" type="button">＋ 新增</button></div>
        <div class="pill-grid">${state.incomeCategories.map((c) => `<button class="select-pill" data-ecat="income:${esc(c.id)}" type="button">${c.icon} ${esc(c.name)}</button>`).join('')}</div>
      </div>
      <div class="card">
        <div class="card-header"><h2 class="card-title">投資項目（ETF / 年金 / 撥備）</h2><button class="btn btn-sm btn-primary" id="st-add-vc" type="button">＋ 新增</button></div>
        <div class="pill-grid">${state.investmentCategories.map((c) => `<button class="select-pill" data-ecat="investment:${esc(c.id)}" type="button">${c.icon} ${esc(c.name)}</button>`).join('')}</div>
      </div>
      <div class="card">
        <div class="card-header"><h2 class="card-title">支出項目</h2><button class="btn btn-sm btn-primary" id="st-add-ec" type="button">＋ 新增</button></div>
        <div class="pill-grid">${state.expenseCategories.map((c) => `<button class="select-pill" data-ecat="expense:${esc(c.id)}" type="button">${c.icon} ${esc(c.name)}</button>`).join('')}</div>
      </div>

      <div class="settings-group-title">資料備份與管理（100% 儲存在本機手機）</div>
      <div class="card">
        <div class="settings-row">
          <div class="settings-row-main"><div class="settings-row-title">匯出 CSV 帳單</div><div class="settings-row-sub">可用 Excel / Apple Numbers 開啟</div></div>
          <button class="btn btn-sm btn-secondary" id="st-csv" type="button">匯出 CSV</button>
        </div>
        <div class="settings-row">
          <div class="settings-row-main"><div class="settings-row-title">JSON 完整備份 / 還原</div><div class="settings-row-sub">換機前備份所有分類、週期、規則與紀錄</div></div>
          <div style="display:flex;gap:6px">
            <button class="btn btn-sm btn-secondary" id="st-json" type="button">備份</button>
            <button class="btn btn-sm btn-secondary" id="st-import" type="button">還原</button>
          </div>
        </div>
        <div class="settings-row">
          <div class="settings-row-main"><div class="settings-row-title">🔐 貼上私人匯入碼</div><div class="settings-row-sub">貼上專屬匯入碼（YAP1:...）即時將資料導入本機，無需上載伺服器</div></div>
          <button class="btn btn-sm btn-secondary" id="st-paste-import" type="button">貼上匯入</button>
        </div>
        <div class="settings-row">
          <div class="settings-row-main"><div class="settings-row-title">App 版本（${APP_VERSION}）</div><div class="settings-row-sub">檢查並立即更新至最新版介面（唔會影響任何記帳資料）</div></div>
          <button class="btn btn-sm btn-secondary" id="st-force-update" type="button">🔄 立即更新</button>
        </div>
        <div class="settings-row">
          <div class="settings-row-main"><div class="settings-row-title">清空試玩資料 / 重載示範</div><div class="settings-row-sub">準備好正式記帳時，按「清空」即可由零開始</div></div>
          <div style="display:flex;gap:6px">
            <button class="btn btn-sm btn-danger" id="st-clear" type="button">清空重來</button>
            <button class="btn btn-sm btn-secondary" id="st-demo" type="button">重載示範</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('st-open-tut').addEventListener('click', () => switchTab('tutorial'));
    document.getElementById('st-cycle-btn').addEventListener('click', openCycleSheet);
    document.getElementById('st-budget-btn').addEventListener('click', openBudgetSheet);
    document.getElementById('st-octopus-btn').addEventListener('click', openOctopusSheet);

    const incFixedEl = document.getElementById('st-inc-fixed');
    if (incFixedEl) {
      incFixedEl.addEventListener('change', (e) => {
        state.budget.excludeFixed = !e.target.checked;
        saveState();
        showToast(e.target.checked ? '已將每月固定開支計入 Budget' : '已設為唔計固定開支（只管日常洗費）');
        renderSettings();
      });
    }
    const incAmortEl = document.getElementById('st-inc-amort');
    if (incAmortEl) {
      incAmortEl.addEventListener('change', (e) => {
        state.budget.excludeAmortized = !e.target.checked;
        saveState();
        showToast(e.target.checked ? '已將年度攤分開支計入 Budget' : '已設為唔計年度攤分開支');
        renderSettings();
      });
    }

    document.getElementById('st-add-amo').addEventListener('click', () => openAddOrEditSheet({ initialType: 'expense', initialNature: 'amortized' }));
    document.getElementById('st-add-rec').addEventListener('click', () => openAddOrEditSheet({ initialType: 'investment', initialNature: 'fixed' }));

    container.querySelectorAll('[data-edit-amo]').forEach((b) => b.addEventListener('click', () => { const a = state.amortizations.find((x) => x.id === b.dataset.editAmo); if (a) openAmortizationEditSheet(a); }));
    container.querySelectorAll('[data-del-amo]').forEach((b) => b.addEventListener('click', () => { if (!confirm('確定刪除此攤分計畫？')) return; state.amortizations = state.amortizations.filter((x) => x.id !== b.dataset.delAmo); saveState(); showToast('已刪除攤分計畫'); renderAll(); }));
    container.querySelectorAll('[data-trec]').forEach((c) => c.addEventListener('change', () => { const r = state.recurringRules.find((x) => x.id === c.dataset.trec); if (r) { r.active = c.checked; saveState(); showToast(r.active ? '已啟用固定規則' : '已暫停固定規則'); } }));
    container.querySelectorAll('[data-erec]').forEach((b) => b.addEventListener('click', () => { const r = state.recurringRules.find((x) => x.id === b.dataset.erec); if (r) openRecurringEditSheet(r); }));
    container.querySelectorAll('[data-drec]').forEach((b) => b.addEventListener('click', () => { if (!confirm('確定刪除此固定規則？')) return; state.recurringRules = state.recurringRules.filter((x) => x.id !== b.dataset.drec); saveState(); showToast('已刪除固定規則'); renderAll(); }));

    document.getElementById('st-add-card').addEventListener('click', () => openCardSheet(null));
    container.querySelectorAll('[data-ecard]').forEach((b) => b.addEventListener('click', () => { const c = state.creditCards.find((x) => x.id === b.dataset.ecard); if (c) openCardSheet(c); }));
    container.querySelectorAll('[data-dcard]').forEach((b) => b.addEventListener('click', () => { if (!confirm('確定刪除此信用卡？')) return; state.creditCards = state.creditCards.filter((x) => x.id !== b.dataset.dcard); saveState(); showToast('已刪除信用卡'); renderSettings(); }));

    document.getElementById('st-add-ic').addEventListener('click', () => openCategorySheet('income', null));
    document.getElementById('st-add-vc').addEventListener('click', () => openCategorySheet('investment', null));
    document.getElementById('st-add-ec').addEventListener('click', () => openCategorySheet('expense', null));
    container.querySelectorAll('[data-ecat]').forEach((b) => b.addEventListener('click', () => {
      const [tp, id] = b.dataset.ecat.split(':');
      const cat = getCategoryList(tp).find((x) => x.id === id);
      if (cat) openCategorySheet(tp, cat);
    }));

    document.getElementById('st-csv').addEventListener('click', exportCSV);
    document.getElementById('st-json').addEventListener('click', exportJSON);
    document.getElementById('st-import').addEventListener('click', () => document.getElementById('import-file-input').click());
    document.getElementById('st-paste-import').addEventListener('click', openPasteImportSheet);
    document.getElementById('st-force-update').addEventListener('click', async () => {
      showToast('正在檢查並下載最新版本...');
      try {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.update().catch(() => {})));
        }
      } catch {}
      window.location.reload();
    });
    document.getElementById('st-clear').addEventListener('click', () => {
      if (!confirm('確定清空所有試玩資料，由零開始記帳？')) return;
      state = createEmptyState(); saveState();
      ui.selectedCycle = getTodayCycleYM(); ui.dashCycle = ui.selectedCycle;
      showToast('已清空資料，可開始正式記帳！'); renderAll();
    });
    document.getElementById('st-demo').addEventListener('click', () => {
      if (!confirm('重新載入示範資料會覆蓋現有紀錄，確定？')) return;
      state = createDemoState(); saveState();
      ui.selectedCycle = getTodayCycleYM(); ui.dashCycle = ui.selectedCycle;
      showToast('已重載通用示範資料'); renderAll();
    });
  }

  // ---------- TAB 5: TUTORIAL WITH REAL SCREEN CAPS ----------
  function renderTutorial() {
    const container = document.getElementById('view-tutorial');
    const steps = [
      {
        key: 'overview',
        badge: 'STEP 1 · 主頁與私隱隱藏',
        title: '出糧日做 Day 1 ＋ 一鍵隱藏銀碼',
        img: TUTORIAL_IMAGES.step1,
        alt: '入數啦主頁收支投資儲蓄看板與隱藏選項截圖',
        points: [
          '<strong>自訂出糧週期</strong>：點右上角 <strong>「🗓️ 28日」</strong> 設定你每月的出糧日作為 Day 1（例：28 號出糧 → 自動計 28 號至下月 27 號為一期）。',
          '<strong>先投資、後儲蓄</strong>：主頁四格清楚列出「收入、投資（ETF／年金／撥備）、支出」，扣晒之後 <strong>餘下先計入真正儲蓄</strong>。',
          '<strong>私隱 Hide 唔影響 Budget</strong>：搭車怕人睇到銀碼？點 <strong>「👁️ 隱藏數字」</strong> 或 <strong>「▲ 收起」</strong> 即可收埋收支／儲蓄看板，而下方 <strong>「餘下消費 Budget」會長開顯示</strong>，隨時查仲有幾多零用錢！'
        ],
        ctaLabel: '👉 去主頁試下隱藏／改出糧日',
        action: () => { switchTab('ledger'); }
      },
      {
        key: 'add',
        badge: 'STEP 2 · 極速入數・自動重複・八達通倒推',
        title: '3 秒記帳 ＋ 固定期數 ＋ 八達通自動增值倒推交通',
        img: TUTORIAL_IMAGES.step2,
        alt: '快速記帳面板與固定重複期數及結束日期設定截圖',
        points: [
          '<strong>內置計算機 ＋ 信用卡選擇</strong>：點底部中央 <strong>「＋」</strong> 即可記支出、投資或收入，並揀現金、八達通、轉數快或指定邊張信用卡。',
          '<strong>固定自動入帳 & 年度攤分</strong>：月薪、月供 ETF、租約可設 <strong>「♾️ 一直持續」</strong>、<strong>「🔢 指定期數」</strong> 或 <strong>「📅 結束日期」</strong>；年繳保險／交稅可揀「攤分」自動按月除開。',
          '<strong>🟡 八達通自動增值（免逐程記車錢）</strong>：點主頁「🟡 八達通自動增值」入返增值額（如 $500），平時食飯買嘢照用「八達通」記帳，系統自動將 <code>增值總額 − 已記食買 = 交通費</code>，絕不重複計算！'
        ],
        ctaLabel: '👉 打開「＋」試下新增固定／攤分',
        action: () => { openAddOrEditSheet({ initialType: 'investment', initialNature: 'fixed' }); }
      },
      {
        key: 'budget',
        badge: 'STEP 3 · 白話消費 Budget',
        title: '一眼睇明仲有幾多日常零用錢',
        img: TUTORIAL_IMAGES.step3,
        alt: '淺白易明版消費 Budget 設定面板截圖',
        points: [
          '<strong>按收入比例自動計 (%)</strong>：自動用 <code>收入 − 投資 − 固定開支</code> 乘以你設定的百分比（如 65%）做今期消費 Budget；每月固定開支已自動先扣起，唔會重複計算，亦支援自訂固定金額 ($)。',
          '<strong>超淺白總結</strong>：預設 <strong>專注管日常食、買、玩、搭車</strong>（供樓交租、保險交稅唔會扣走你嘅零用額），底部「白話總結」即時講明計法。',
          '<strong>日均可用提示</strong>：自動按今期剩餘日數計算「每日仲可以用幾多」，接近或超支即時變色提醒。'
        ],
        ctaLabel: '👉 試下設定消費 Budget',
        action: () => { openBudgetSheet(); }
      },
      {
        key: 'calendar',
        badge: 'STEP 4 · 週期日曆跳轉修改',
        title: '邊日漏記？點日曆直接跳去嗰日改',
        img: TUTORIAL_IMAGES.step4,
        alt: '週期日曆點選日期直接修改與補記截圖',
        points: [
          '<strong>每日收支圓點標示</strong>：在明細頁切換至 <strong>「📅 日曆跳轉編輯」</strong>，出糧首日標示 <code>Day1</code>，綠／藍／紅點代表當日有收入、投資或支出。',
          '<strong>一鍵跳轉補記／修改</strong>：直接點選日曆上任何一日（或用右上「跳至」揀歷史日期），下方即列出當日帳目，點擊即改金額或按 <strong>「＋ 新增當日」</strong> 補記。'
        ],
        ctaLabel: '👉 跳去週期日曆試下',
        action: () => { ui.ledgerMode = 'calendar'; switchTab('ledger'); }
      },
      {
        key: 'calendar',
        badge: 'STEP 5 · 多週期圓餅圖 & 儲蓄走勢',
        title: '每期／半年／全年圓餅圖 ＋ YTD／總累積／按年儲蓄',
        img: TUTORIAL_IMAGES.step5,
        alt: '收支與投資圓餅圖及信用卡簽帳統計截圖',
        points: [
          '<strong>互動圓餅圖</strong>：在「圖表」頁切換 <strong>每週期／每半年／每年</strong>，分別檢視支出、投資、收入項目佔比；點扇區即展開細項清單。',
          '<strong>各張信用卡簽帳統計</strong>：自動統計現金、八達通同每張信用卡簽咗幾多錢、佔幾多 %。',
          '<strong>多視角儲蓄追蹤</strong>：「儲蓄」頁支援自由切換 <strong>今年 YTD</strong>、<strong>總累積（連期初）</strong> 或 <strong>按年份</strong> 檢視儲蓄及投資走勢。'
        ],
        ctaLabel: '👉 去「圖表」頁睇圓餅圖',
        action: () => { switchTab('dashboard'); }
      }
    ];

    const filterTabs = [
      { id: 'all', label: '全部教學' },
      { id: 'overview', label: '1. 週期與隱藏' },
      { id: 'add', label: '2. 記帳與重複' },
      { id: 'budget', label: '3. 白話 Budget' },
      { id: 'calendar', label: '4. 日曆與圖表' },
      { id: 'install', label: '5. iPhone 安裝' }
    ];

    const visibleSteps = ui.tutorialFilter === 'all'
      ? steps
      : steps.filter((s) => s.key === ui.tutorialFilter);

    const showInstall = ui.tutorialFilter === 'all' || ui.tutorialFilter === 'install';

    container.innerHTML = `
      <div class="tut-hero">
        <h2>歡迎使用「入數啦」👋</h2>
        <p>專為香港人設計嘅淺色專業風記帳 App：結合「出糧日週期 ＋ 投資獨立計算 ＋ 淺白消費 Budget」。跟住下面 5 張實機畫面，1 分鐘就完全上手！</p>
      </div>

      <div class="chip-row">
        ${filterTabs.map((f) => `<button type="button" class="chip ${ui.tutorialFilter === f.id ? 'active' : ''}" data-tut-f="${f.id}">${esc(f.label)}</button>`).join('')}
      </div>

      ${visibleSteps.map((s, idx) => `
        <div class="tut-step-card">
          <div class="tut-step-badge">${esc(s.badge)}</div>
          <h3 class="tut-step-title">${esc(s.title)}</h3>
          <div class="tut-screencap-frame">
            <div class="tut-phone-notch"></div>
            <img class="tut-screencap-img" src="${s.img}" alt="${esc(s.alt)}" loading="lazy" />
          </div>
          <ul class="tut-points">
            ${s.points.map((pt) => `<li>${pt}</li>`).join('')}
          </ul>
          <button type="button" class="btn btn-secondary btn-block btn-sm" data-tut-act="${idx}">${esc(s.ctaLabel)}</button>
        </div>
      `).join('')}

      ${showInstall ? `
        <div class="tut-step-card">
          <div class="tut-step-badge">STEP 6 · iPhone 安裝與私隱保障</div>
          <h3 class="tut-step-title">加到 iPhone 主畫面 ＋ 清空示範開始真記帳</h3>
          <ul class="tut-points">
            <li><strong>變身全螢幕原生 iOS App</strong>：用 iPhone <strong>Safari</strong> 打開本網址 → 點底部中間 <strong>「分享 ⬆️」</strong> → 揀 <strong>「加入主畫面」</strong> → 按右上角「新增」，桌面就會出現深藍色「入數啦」App 圖示，離線都用得！</li>
            <li><strong>100% 私隱儲存在自己手機</strong>：所有你輸入嘅帳目只會保存在你部手機本機（唔會上傳伺服器，其他人打開同一網址都絕對睇唔到你嘅資料）。</li>
            <li><strong>換機備份小貼士</strong>：加入主畫面後請統一由桌面圖示打開；換新 iPhone 前去「設定 → JSON 備份」即可完整搬機。</li>
          </ul>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <button type="button" class="btn btn-primary btn-sm" id="tut-start-add">✏️ 試記第一筆</button>
            <button type="button" class="btn btn-danger btn-sm" id="tut-clear-demo">🧹 清空示範開始自用</button>
          </div>
        </div>
      ` : ''}
    `;

    container.querySelectorAll('[data-tut-f]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.tutorialFilter = btn.dataset.tutF;
        renderTutorial();
      });
    });

    container.querySelectorAll('[data-tut-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = visibleSteps[Number(btn.dataset.tutAct)];
        if (item && item.action) item.action();
      });
    });

    const startBtn = document.getElementById('tut-start-add');
    if (startBtn) startBtn.addEventListener('click', () => { switchTab('ledger'); openAddOrEditSheet(); });

    const clearBtn = document.getElementById('tut-clear-demo');
    if (clearBtn) clearBtn.addEventListener('click', () => {
      if (!confirm('確定清空目前嘅示範資料，由零開始記你自己嘅帳目？')) return;
      state = createEmptyState();
      state.uiPrefs.dismissedTutorialTip = true;
      saveState();
      ui.selectedCycle = getTodayCycleYM();
      ui.dashCycle = ui.selectedCycle;
      switchTab('ledger');
      showToast('已清空示範資料，歡迎開始記帳！');
    });
  }

  // ---------- SHEETS ----------
  function openCycleSheet() {
    let dayVal = state.cycleStartDay;
    const draw = () => {
      const previewC = getCycleForDate(getTodayDateStr(), dayVal);
      const previewB = getCycleBounds(previewC, dayVal);
      openSheet(`
        <div class="sheet-header">
          <h2 class="sheet-title">設定記帳週期（出糧日為 Day 1）</h2>
          <button class="sheet-close" type="button" data-close-sheet>✕</button>
        </div>
        <p class="card-hint" style="margin-top:0">設定你的出糧日期，系統會以出糧日作為每個財務週期的 Day 1，並自動對齊日曆、Budget 與儲蓄統計。</p>
        <div class="form-group">
          <label class="form-label">每月出糧日（1–31 日）</label>
          <input class="input num" id="cy-day" type="number" min="1" max="31" value="${dayVal}" />
        </div>
        <div class="pill-grid" style="margin-bottom:12px">
          ${[1, 7, 15, 25, 28, 30].map((d) => `<button type="button" class="btn btn-sm ${dayVal === d ? 'btn-primary' : 'btn-secondary'}" data-cyp="${d}">每月 ${d} 日</button>`).join('')}
        </div>
        <div class="budget-formula-line num" id="cy-prev">
          套用後，今日所屬週期為：<strong>${previewC} 週期（${previewB.start} 至 ${previewB.end}）</strong>
        </div>
        <button class="btn btn-primary btn-block" id="cy-save" type="button">儲存週期設定</button>
      `, (panel) => {
        const inp = panel.querySelector('#cy-day');
        const sync = () => {
          dayVal = Math.min(31, Math.max(1, Number(inp.value) || 1));
          const c = getCycleForDate(getTodayDateStr(), dayVal);
          const b = getCycleBounds(c, dayVal);
          panel.querySelector('#cy-prev').innerHTML = `套用後，今日所屬週期為：<strong>${c} 週期（${b.start} 至 ${b.end}）</strong>`;
        };
        inp.addEventListener('input', sync);
        panel.querySelectorAll('[data-cyp]').forEach((b) => b.addEventListener('click', () => { dayVal = Number(b.dataset.cyp); draw(); }));
        panel.querySelector('#cy-save').addEventListener('click', () => {
          state.cycleStartDay = dayVal;
          saveState();
          ui.selectedCycle = getTodayCycleYM();
          ui.dashCycle = ui.selectedCycle;
          closeSheet();
          showToast(`已設定每月 ${dayVal} 日為週期 Day 1`);
          renderAll();
        });
      });
    };
    draw();
  }

  function openBudgetSheet() {
    let mode = state.budget.mode;
    let pct = state.budget.percentOfDisposable;
    let fixedAmt = state.budget.monthlyAmount;
    let deductAmort = state.budget.deductAmortizedFromBase;
    let includeFixed = !state.budget.excludeFixed;
    let includeAmortized = !state.budget.excludeAmortized;
    const curTotals = getCycleTotals(ui.selectedCycle);

    const draw = () => {
      const base = Math.max(0, round2(curTotals.income - curTotals.investment - curTotals.fixedExpense - (deductAmort ? curTotals.amortizedExpense : 0)));
      const calcLimit = round2(base * (pct / 100));
      const targetSave = round2(base - calcLimit);
      const showFixedToggle = mode === 'fixed';
      const showAmortToggle = mode === 'fixed' || !deductAmort;
      const effIncFixed = mode === 'percent' ? false : includeFixed;
      const effIncAmort = (mode === 'percent' && deductAmort) ? false : includeAmortized;

      openSheet(`
        <div class="sheet-header">
          <h2 class="sheet-title">設定今期消費 Budget</h2>
          <button class="sheet-close" type="button" data-close-sheet>✕</button>
        </div>

        <div class="segmented">
          <button type="button" class="${mode === 'percent' ? 'active' : ''}" data-bmode="percent">按收入比例自動計 (%)</button>
          <button type="button" class="${mode === 'fixed' ? 'active' : ''}" data-bmode="fixed">自訂固定金額 ($)</button>
        </div>

        ${mode === 'percent' ? `
          <div class="form-group">
            <label class="form-label">扣起「投資」同「每月固定開支」後，拎幾多 % 做消費 Budget？</label>
            <input class="input num" id="b-pct" type="number" min="0" max="100" step="1" value="${pct}" />
          </div>
          <div class="pill-grid" style="margin-bottom:10px">
            ${[40, 50, 60, 65, 70, 80].map((p) => `<button type="button" class="btn btn-sm ${pct === p ? 'btn-primary' : 'btn-secondary'}" data-bp="${p}">${p}%</button>`).join('')}
          </div>
          <div class="budget-formula-line num" id="b-live-prev">
            本期收入 ${formatMoney(curTotals.income)} − 投資 ${formatMoney(curTotals.investment)} − 固定開支 ${formatMoney(curTotals.fixedExpense)}${deductAmort ? ` − 年度攤分 ${formatMoney(curTotals.amortizedExpense)}` : ''}<br/>
            = 淨低可動用 <strong>${formatMoney(base)}</strong> × <strong>${pct}%</strong> = 今期消費 Budget <strong>${formatMoney(calcLimit)}</strong><br/>
            （其餘 ${100 - pct}% 即 <strong>${formatMoney(targetSave)}</strong> 自動留作儲蓄）
          </div>
          <div class="settings-row" style="border-top:none;padding-top:2px">
            <div class="settings-row-main">
              <div class="settings-row-title">計 % 之前，先留起「保險／交稅攤分」嘅錢</div>
              <div class="settings-row-sub">先扣起每期攤分大數（本期 ${formatMoney(curTotals.amortizedExpense)}），淨低先按 % 分做零用</div>
            </div>
            <label class="switch"><input type="checkbox" id="b-da" ${deductAmort ? 'checked' : ''} /><span class="slider"></span></label>
          </div>
        ` : `
          <div class="form-group">
            <label class="form-label">每週期固定消費上限（${CURRENCY}）</label>
            <input class="input num" id="b-amt" type="number" min="0" step="100" value="${fixedAmt}" />
          </div>
        `}

        <div style="margin-top:8px;padding-top:10px;border-top:1px solid var(--border)">
          <div style="font-size:13px;font-weight:800;color:var(--primary);margin-bottom:4px">呢個 Budget 用嚟管邊啲開支？</div>
          <div class="card-hint" style="margin-bottom:8px;line-height:1.45">
            🍜 <strong>日常洗費</strong>（食飯、搭車、買嘢、娛樂）<strong>一定會計入 Budget</strong>。
            ${mode === 'percent'
              ? '<br/>📌 由於「按收入比例 (%)」已先扣起每月固定開支，系統會自動唔重複計固定開支。'
              : '<br/>至於以下兩項固定大數，你可以自選計唔計入去：'}
          </div>

          ${showFixedToggle ? `
            <div class="settings-row">
              <div class="settings-row-main">
                <div class="settings-row-title">
                  <span>計埋「每月固定開支」？</span>
                  <span class="tag ${includeFixed ? 'tag-amort' : 'tag-fixed'}">${includeFixed ? '一齊扣 Budget' : '唔計（推薦）'}</span>
                </div>
                <div class="settings-row-sub">例如供樓、交租、家用、電話月費。關閉時 Budget 只專注管你日常食買玩。</div>
              </div>
              <label class="switch"><input type="checkbox" id="b-inc-fixed" ${includeFixed ? 'checked' : ''} /><span class="slider"></span></label>
            </div>
          ` : ''}

          ${showAmortToggle ? `
            <div class="settings-row">
              <div class="settings-row-main">
                <div class="settings-row-title">
                  <span>計埋「年度攤分大數」？</span>
                  <span class="tag ${includeAmortized ? 'tag-amort' : 'tag-fixed'}">${includeAmortized ? '一齊扣 Budget' : '唔計（推薦）'}</span>
                </div>
                <div class="settings-row-sub">例如年繳保險、交稅等按月除開嘅年費。關閉時唔會霸佔你每月日常零用額。</div>
              </div>
              <label class="switch"><input type="checkbox" id="b-inc-amort" ${includeAmortized ? 'checked' : ''} /><span class="slider"></span></label>
            </div>
          ` : ''}

          <div class="plain-summary-box" id="b-plain-sum">${getPlainBudgetScopeSentence(mode, effIncFixed, effIncAmort, deductAmort)}</div>
        </div>

        <button class="btn btn-primary btn-block" id="b-save" type="button">儲存 Budget 設定</button>
      `, (panel) => {
        panel.querySelectorAll('[data-bmode]').forEach((b) => b.addEventListener('click', () => { mode = b.dataset.bmode; draw(); }));
        const pctEl = panel.querySelector('#b-pct');
        if (pctEl) {
          pctEl.addEventListener('input', (e) => {
            pct = Math.min(100, Math.max(0, Number(e.target.value) || 0));
            const bBase = Math.max(0, round2(curTotals.income - curTotals.investment - curTotals.fixedExpense - (deductAmort ? curTotals.amortizedExpense : 0)));
            const lim = round2(bBase * (pct / 100));
            panel.querySelector('#b-live-prev').innerHTML = `本期收入 ${formatMoney(curTotals.income)} − 投資 ${formatMoney(curTotals.investment)} − 固定開支 ${formatMoney(curTotals.fixedExpense)}${deductAmort ? ` − 年度攤分 ${formatMoney(curTotals.amortizedExpense)}` : ''}<br/>= 淨低可動用 <strong>${formatMoney(bBase)}</strong> × <strong>${pct}%</strong> = 今期消費 Budget <strong>${formatMoney(lim)}</strong><br/>（其餘 ${100 - pct}% 即 <strong>${formatMoney(round2(bBase - lim))}</strong> 自動留作儲蓄）`;
          });
        }
        panel.querySelectorAll('[data-bp]').forEach((b) => b.addEventListener('click', () => { pct = Number(b.dataset.bp); draw(); }));
        const daEl = panel.querySelector('#b-da');
        if (daEl) daEl.addEventListener('change', (e) => { deductAmort = e.target.checked; draw(); });
        const amtEl = panel.querySelector('#b-amt');
        if (amtEl) amtEl.addEventListener('input', (e) => { fixedAmt = Math.max(0, round2(Number(e.target.value) || 0)); });

        const incFixedEl = panel.querySelector('#b-inc-fixed');
        if (incFixedEl) incFixedEl.addEventListener('change', (e) => { includeFixed = e.target.checked; draw(); });
        const incAmortEl = panel.querySelector('#b-inc-amort');
        if (incAmortEl) incAmortEl.addEventListener('change', (e) => { includeAmortized = e.target.checked; draw(); });

        panel.querySelector('#b-save').addEventListener('click', () => {
          state.budget = {
            mode,
            percentOfDisposable: pct,
            monthlyAmount: fixedAmt,
            deductAmortizedFromBase: deductAmort,
            excludeFixed: mode === 'percent' ? true : !includeFixed,
            excludeAmortized: (mode === 'percent' && deductAmort) ? true : !includeAmortized
          };
          saveState();
          closeSheet();
          showToast(mode === 'percent' ? `已設定 Budget 為可動用金額 ${pct}%` : `已設定固定 Budget ${formatMoney(fixedAmt)}`);
          renderAll();
        });
      });
    };
    draw();
  }

  function openOctopusSheet() {
    const initCycle = ui.selectedCycle;
    const initBounds = getCycleBounds(initCycle, state.cycleStartDay);
    const today = getTodayDateStr();
    let draftAmt = 500;
    let draftDate = (today >= initBounds.start && today <= initBounds.end) ? today : initBounds.start;
    let draftCardId = state.creditCards[0]?.id || '';
    let draftNote = '八達通自動增值';

    const draw = () => {
      const cycleYM = ui.selectedCycle;
      const oct = getCycleOctopusStats(cycleYM);
      openSheet(`
        <div class="sheet-header">
          <h2 class="sheet-title">🟡 八達通自動增值（倒推交通費）</h2>
          <button class="sheet-close" type="button" data-close-sheet>✕</button>
        </div>

        <div class="budget-formula-line num" style="margin-bottom:12px">
          <div style="font-size:11px;font-weight:700;color:var(--primary);margin-bottom:6px">
            ${esc(cycleYM)} 週期（${esc(formatCycleRange(cycleYM))}）自動對數
          </div>
          <div style="display:flex;justify-content:space-between;margin-bottom:3px">
            <span>本期自動增值總額（${oct.topups.length} 次）</span>
            <strong>${formatMoney(oct.topupTotal)}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;margin-bottom:3px;color:var(--text-secondary)">
            <span>− 已記八達通「食飯／購物等」支出</span>
            <span>−${formatMoney(oct.nonTransportSpent)}</span>
          </div>
          ${oct.manualTransportSpent > 0 ? `
            <div style="display:flex;justify-content:space-between;margin-bottom:3px;color:var(--text-secondary)">
              <span>− 已手動記八達通「交通」</span>
              <span>−${formatMoney(oct.manualTransportSpent)}</span>
            </div>
          ` : ''}
          <div style="display:flex;justify-content:space-between;padding-top:6px;margin-top:4px;border-top:1px dashed var(--border-strong);font-size:13px">
            <strong>＝ 自動倒推本期「🚇 交通費」</strong>
            <strong style="color:var(--primary)">${formatMoney(oct.residualTransport)}</strong>
          </div>
          ${oct.overNonTransport > 0 ? `
            <div class="plain-warn-box" style="margin-top:8px">
              ⚠️ 本期已記八達通消費比自動增值總額多出 ${formatMoney(oct.overNonTransport)}（可能用咗原本餘額）；自動倒推交通費會以 HK$0 計算，唔會變負數。
            </div>
          ` : ''}
        </div>

        <div class="card" style="padding:12px;margin-bottom:12px;background:var(--surface-soft);border-style:dashed">
          <div style="font-size:13px;font-weight:800;color:var(--primary);margin-bottom:8px">＋ 記錄一次自動增值</div>
          <div class="pill-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:10px">
            ${[250, 500, 1000].map((v) => `<button type="button" class="btn btn-sm ${Number(draftAmt) === v ? 'btn-primary' : 'btn-secondary'}" data-oct-amt="${v}">$${v}</button>`).join('')}
          </div>
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">增值金額（${CURRENCY}）</label>
              <input class="input num" id="oct-amt" type="number" min="1" step="50" value="${draftAmt}" />
            </div>
            <div class="form-group">
              <label class="form-label">增值日期</label>
              <input class="input num" id="oct-date" type="date" value="${esc(draftDate)}" />
            </div>
          </div>
          ${state.creditCards.length > 0 ? `
            <div class="form-group">
              <label class="form-label">掛鉤信用卡（可選，方便日後查卡數）</label>
              <select class="select" id="oct-card">
                <option value="">不指定 / 銀行戶口</option>
                ${state.creditCards.map((c) => `<option value="${esc(c.id)}" ${draftCardId === c.id ? 'selected' : ''}>💳 ${esc(c.name)}</option>`).join('')}
              </select>
            </div>
          ` : ''}
          <div class="form-group" style="margin-bottom:10px">
            <label class="form-label">備註</label>
            <input class="input" id="oct-note" type="text" value="${esc(draftNote)}" placeholder="例：自動增值 AAVS" />
          </div>
          <button type="button" class="btn btn-primary btn-block btn-sm" id="oct-add-btn">＋ 加入增值紀錄</button>
        </div>

        <div style="margin-bottom:12px">
          <div style="font-size:12px;font-weight:800;color:var(--text-secondary);margin-bottom:6px">
            本期（${esc(cycleYM)}）自動增值紀錄
          </div>
          ${oct.topups.length === 0 ? `
            <div class="card-hint" style="padding:10px 0">本期未有八達通自動增值紀錄。收到銀行／八達通自動增值通知時入返一筆就搞掂！</div>
          ` : oct.topups.map((o) => {
            const linkedCard = o.cardId ? state.creditCards.find((c) => c.id === o.cardId) : null;
            return `
              <div class="settings-row">
                <div class="settings-row-main">
                  <div class="settings-row-title">
                    <span>🟡 ${formatMoney(o.amount)}</span>
                    ${linkedCard ? `<span class="tag tag-card">💳 ${esc(linkedCard.name)}</span>` : ''}
                  </div>
                  <div class="settings-row-sub num">${esc(o.date)}${o.note ? ` · ${esc(o.note)}` : ''}</div>
                </div>
                <button type="button" class="btn btn-sm btn-danger" data-del-oct="${esc(o.id)}">刪除</button>
              </div>`;
          }).join('')}
        </div>

        <div class="plain-summary-box" style="margin-top:0">
          💡 <strong>點解咁計最準又唔會重複？</strong><br/>
          1. 每次自動增值（如 $500）只記喺呢度，<strong>唔好</strong>當一般支出入帳。<br/>
          2. 平時搭港鐵、巴士 <strong>完全唔使逐程記</strong>！<br/>
          3. 淨係用八達通<strong>食飯、買嘢</strong>時，照常按「＋」記帳並揀付款方式「<strong>八達通</strong>」——系統會自動由增值總額扣走食買部分，淨低差額自動變成今期「🚇 交通費」！
        </div>
      `, (panel) => {
        panel.querySelectorAll('[data-oct-amt]').forEach((b) => b.addEventListener('click', () => {
          draftAmt = Number(b.dataset.octAmt);
          draw();
        }));
        const amtEl = panel.querySelector('#oct-amt');
        if (amtEl) amtEl.addEventListener('input', (e) => { draftAmt = Number(e.target.value) || 0; });
        const dateEl = panel.querySelector('#oct-date');
        if (dateEl) dateEl.addEventListener('change', (e) => { draftDate = e.target.value; });
        const cardEl = panel.querySelector('#oct-card');
        if (cardEl) cardEl.addEventListener('change', (e) => { draftCardId = e.target.value; });
        const noteEl = panel.querySelector('#oct-note');
        if (noteEl) noteEl.addEventListener('input', (e) => { draftNote = e.target.value; });

        panel.querySelector('#oct-add-btn').addEventListener('click', () => {
          const amt = round2(Number(panel.querySelector('#oct-amt').value) || 0);
          if (amt <= 0) { showToast('請輸入大於 0 的增值金額', 'warn'); return; }
          const dt = panel.querySelector('#oct-date').value || draftDate;
          const note = (panel.querySelector('#oct-note').value || '').trim() || '八達通自動增值';
          const cardId = panel.querySelector('#oct-card') ? (panel.querySelector('#oct-card').value || null) : null;
          if (!Array.isArray(state.octopusTopups)) state.octopusTopups = [];
          state.octopusTopups.push({
            id: uid('oct'),
            date: dt,
            amount: amt,
            cardId,
            note
          });
          saveState();
          ui.selectedCycle = getCycleForDate(dt, state.cycleStartDay);
          renderAll();
          showToast(`已記八達通自動增值 ${formatMoney(amt)}，已自動更新交通費`);
          draw();
        });

        panel.querySelectorAll('[data-del-oct]').forEach((btn) => {
          btn.addEventListener('click', () => {
            state.octopusTopups = (state.octopusTopups || []).filter((o) => o.id !== btn.dataset.delOct);
            saveState();
            renderAll();
            showToast('已刪除該筆自動增值');
            draw();
          });
        });
      });
    };
    draw();
  }

  function buildRecurringPreviewHtml(startCycle, dayOfMonth, endMode, repeatCount, endDate) {
    const tempRule = { startCycle, dayOfMonth, endMode, repeatCount, endDate, active: true };
    const info = getRuleScheduleInfo(tempRule);
    if (info.endMode === 'count') {
      return `📌 自動入帳 <strong>${info.totalPeriods} 期</strong>：由 <strong>${startCycle}</strong> 週期起，至 <strong>${info.effectiveEndCycle}</strong> 週期後自動停止`;
    }
    if (info.endMode === 'date') {
      return `📌 由 <strong>${startCycle}</strong> 週期起，直至 <strong>${info.effectiveEndDate}</strong> 後自動停止${info.totalPeriods ? `（合共 <strong>${info.totalPeriods} 期</strong>）` : ''}`;
    }
    return `📌 由 <strong>${startCycle}</strong> 週期起每期自動入帳（無期限，可隨時於「設定」暫停或修改）`;
  }

  function openAddOrEditSheet(opts = {}) {
    const editTx = opts.editTx || null;
    const defaultDate = opts.initialDate || (ui.selectedCycle === getTodayCycleYM() ? getTodayDateStr() : getCycleBounds(ui.selectedCycle, state.cycleStartDay).start);
    const defaultCycle = getCycleForDate(defaultDate, state.cycleStartDay);
    const defaultEndDate = getCycleBounds(addMonths(defaultCycle, 11), state.cycleStartDay).end;

    const draft = {
      type: editTx ? editTx.type : (opts.initialType || 'expense'),
      nature: editTx ? editTx.nature : (opts.initialNature || 'variable'),
      amountExpr: editTx ? String(editTx.amount) : '',
      categoryId: editTx ? editTx.categoryId : null,
      paymentMethod: editTx ? (editTx.paymentMethod || 'cash') : (opts.initialType === 'investment' ? 'fps' : 'cash'),
      cardId: editTx ? editTx.cardId : (state.creditCards[0]?.id || null),
      date: editTx ? editTx.date : defaultDate,
      note: editTx ? (editTx.note || '') : '',
      autoRepeat: !editTx,
      dayOfMonth: editTx ? Number(editTx.date.slice(8, 10)) : Number(defaultDate.slice(8, 10)),
      recEndMode: opts.initialRecEndMode || 'forever', // 'forever' | 'count' | 'date'
      recRepeatCount: 12,
      recEndDate: defaultEndDate,
      amortMonths: 12,
      amortStartCycle: defaultCycle,
      amortTitle: '',
      showPad: !editTx && !opts.hidePad
    };

    const ensureCategory = () => {
      const list = getCategoryList(draft.type);
      if (!list.some((c) => c.id === draft.categoryId)) draft.categoryId = list[0]?.id || null;
    };

    function draw() {
      ensureCategory();
      const cats = getCategoryList(draft.type);
      const val = safeEvalExpr(draft.amountExpr);
      const mCnt = Math.max(2, Number(draft.amortMonths) || 12);
      const perM = round2(val / mCnt);
      const endC = addMonths(draft.amortStartCycle, mCnt - 1);
      const allowAmort = (draft.type === 'expense' || draft.type === 'investment') && !editTx;
      const typeLabel = draft.type === 'income' ? '收入' : draft.type === 'investment' ? '投資' : '支出';
      const recStartCycle = getCycleForDate(draft.date || getTodayDateStr(), state.cycleStartDay);

      openSheet(`
        <div class="sheet-header">
          <h2 class="sheet-title">${editTx ? '編輯紀錄' : '入數啦 · 快速記帳'}</h2>
          <button class="sheet-close" type="button" data-close-sheet>✕</button>
        </div>

        <div class="segmented">
          <button type="button" class="${draft.type === 'expense' ? 'active' : ''}" data-st="expense">支出</button>
          <button type="button" class="${draft.type === 'investment' ? 'active' : ''}" data-st="investment">投資</button>
          <button type="button" class="${draft.type === 'income' ? 'active' : ''}" data-st="income">收入</button>
        </div>

        <div class="amount-box">
          <span class="amount-prefix">${CURRENCY}</span>
          <div style="flex:1;min-width:0">
            <input class="amount-input num" id="f-amt" type="text" inputmode="decimal" placeholder="0" value="${esc(draft.amountExpr)}" />
            <div class="calc-expr num" id="f-prev">${/[+-]/.test(draft.amountExpr) ? `= ${formatMoney(val)}` : (draft.nature === 'amortized' ? '輸入年度／總金額' : '')}</div>
          </div>
          <button class="btn btn-sm btn-secondary" id="f-pad" type="button">${draft.showPad ? '隱藏鍵盤' : '計算機'}</button>
        </div>

        ${draft.showPad ? `
          <div class="keypad">
            ${['7','8','9','+','4','5','6','-','1','2','3','⌫','C','0','.','='].map((k) => {
              const cls = (k === '+' || k === '-' || k === '⌫' || k === 'C') ? 'op' : (k === '=' ? 'eq' : '');
              return `<button type="button" class="key-btn ${cls}" data-k="${k}">${k}</button>`;
            }).join('')}
          </div>` : ''}

        <div class="form-group">
          <label class="form-label">性質</label>
          <div class="pill-grid">
            <button type="button" class="select-pill ${draft.nature === 'variable' ? 'active' : ''}" data-nat="variable">浮動${typeLabel}</button>
            <button type="button" class="select-pill ${draft.nature === 'fixed' ? 'active' : ''}" data-nat="fixed">固定${typeLabel}</button>
            ${allowAmort ? `<button type="button" class="select-pill ${draft.nature === 'amortized' ? 'active' : ''}" data-nat="amortized">攤分${typeLabel}（${draft.type === 'investment' ? '年金' : '保險/稅'}）</button>` : ''}
          </div>
        </div>

        ${draft.type !== 'income' ? `
          <div class="form-group">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px">
              <label class="form-label" style="margin:0">付款／扣數方式</label>
              <button type="button" class="card-hint" id="f-qcard" style="color:var(--primary);font-weight:700">＋ 新增信用卡</button>
            </div>
            <div class="pill-grid">
              <button type="button" class="select-pill ${draft.paymentMethod === 'cash' ? 'active' : ''}" data-pm="cash">💵 現金</button>
              <button type="button" class="select-pill ${draft.paymentMethod === 'octopus' ? 'active' : ''}" data-pm="octopus">🟡 八達通</button>
              <button type="button" class="select-pill ${draft.paymentMethod === 'fps' ? 'active' : ''}" data-pm="fps">🏦 轉數快/銀行</button>
              ${state.creditCards.map((c) => `<button type="button" class="select-pill ${draft.paymentMethod === 'card' && draft.cardId === c.id ? 'active' : ''}" data-cp="${esc(c.id)}">💳 ${esc(c.name)}</button>`).join('')}
            </div>
          </div>` : ''}

        <div class="form-group">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px">
            <label class="form-label" style="margin:0">${typeLabel}項目</label>
            <button type="button" class="card-hint" id="f-qcat" style="color:var(--primary);font-weight:700">＋ 自訂項目</button>
          </div>
          <div class="cat-picker-grid ${cats.length > 12 ? 'compact' : ''}">
            ${cats.map((c) => `
              <button type="button" class="cat-pick-btn ${draft.categoryId === c.id ? 'active' : ''}" data-cat="${esc(c.id)}">
                <span class="cat-pick-emoji">${c.icon}</span>
                <span class="cat-pick-name">${esc(c.name)}</span>
              </button>`).join('')}
          </div>
        </div>

        ${draft.nature === 'fixed' && !editTx ? `
          <div class="card" style="padding:12px;background:var(--bg);margin-bottom:11px">
            <div class="settings-row" style="padding:0 0 9px">
              <div class="settings-row-main">
                <div class="settings-row-title" style="font-size:13.5px">每期自動重複入帳 (Recurrent)</div>
                <div class="settings-row-sub">可設一直持續、指定重複期數或結束日期</div>
              </div>
              <label class="switch"><input type="checkbox" id="f-ar" ${draft.autoRepeat ? 'checked' : ''} /><span class="slider"></span></label>
            </div>
            ${draft.autoRepeat ? `
              <div class="form-group" style="margin-bottom:10px">
                <label class="form-label">每月入帳日 (1–31 日)</label>
                <input class="input num" id="f-dom" type="number" min="1" max="31" value="${draft.dayOfMonth}" />
              </div>
              <div class="form-group" style="margin-bottom:8px">
                <label class="form-label">重複期限（End Option）</label>
                <div class="segmented" style="margin-bottom:8px">
                  <button type="button" class="${draft.recEndMode === 'forever' ? 'active' : ''}" data-rem="forever">♾️ 一直持續</button>
                  <button type="button" class="${draft.recEndMode === 'count' ? 'active' : ''}" data-rem="count">🔢 指定期數</button>
                  <button type="button" class="${draft.recEndMode === 'date' ? 'active' : ''}" data-rem="date">📅 結束日期</button>
                </div>

                ${draft.recEndMode === 'count' ? `
                  <div class="form-group" style="margin-bottom:6px">
                    <label class="form-label">總共重複幾多期？</label>
                    <input class="input num" id="f-rcount" type="number" min="1" max="120" value="${draft.recRepeatCount}" />
                  </div>
                  <div class="pill-grid">
                    ${[3, 6, 12, 24, 36].map((n) => `<button type="button" class="btn btn-sm ${Number(draft.recRepeatCount) === n ? 'btn-primary' : 'btn-secondary'}" data-rcp="${n}">${n} 期</button>`).join('')}
                  </div>
                ` : ''}

                ${draft.recEndMode === 'date' ? `
                  <div class="form-group" style="margin-bottom:4px">
                    <label class="form-label">最後有效日期（End Date）</label>
                    <input class="input num" id="f-renddate" type="date" value="${draft.recEndDate}" />
                  </div>
                ` : ''}

                <div class="rec-preview num" id="f-rec-prev">
                  ${buildRecurringPreviewHtml(recStartCycle, draft.dayOfMonth, draft.recEndMode, draft.recRepeatCount, draft.recEndDate)}
                </div>
              </div>
            ` : ''}
          </div>` : ''}

        ${draft.nature === 'amortized' && !editTx ? `
          <div class="card" style="padding:12px;background:var(--bg);margin-bottom:11px">
            <div class="form-group">
              <label class="form-label">攤分名稱</label>
              <input class="input" id="f-atitle" type="text" placeholder="${draft.type === 'investment' ? '例如：年度扣稅年金 (QDAP)' : '例如：年度危疾保險、薪俸稅'}" value="${esc(draft.amortTitle)}" />
            </div>
            <div class="form-row-2">
              <div class="form-group" style="margin:0"><label class="form-label">開始週期</label><input class="input num" id="f-astart" type="month" value="${draft.amortStartCycle}" /></div>
              <div class="form-group" style="margin:0"><label class="form-label">攤分期數</label><input class="input num" id="f-amonths" type="number" min="2" max="60" value="${draft.amortMonths}" /></div>
            </div>
            <div class="pill-grid" style="margin-top:8px">
              ${[3, 6, 12, 24].map((m) => `<button type="button" class="btn btn-sm ${Number(draft.amortMonths) === m ? 'btn-primary' : 'btn-secondary'}" data-pmo="${m}">${m} 期</button>`).join('')}
            </div>
            <div class="amort-preview num" id="f-aprev">
              每期均攤 <strong>${formatMoney(perM)}</strong> × ${mCnt} 期（${draft.amortStartCycle} 至 ${endC}）
            </div>
          </div>` : `
          <div class="form-row-2">
            <div class="form-group"><label class="form-label">${draft.nature === 'fixed' && draft.autoRepeat && !editTx ? '首次起計日期' : '日期'}</label><input class="input num" id="f-date" type="date" value="${draft.date}" /></div>
            <div class="form-group"><label class="form-label">備註（選填）</label><input class="input" id="f-note" type="text" placeholder="如：午餐、月供 VOO..." value="${esc(draft.note)}" /></div>
          </div>`}

        ${draft.nature === 'amortized' && !editTx ? `<div class="form-group"><label class="form-label">備註（選填）</label><input class="input" id="f-note" type="text" value="${esc(draft.note)}" /></div>` : ''}

        <div style="display:flex;gap:8px;margin-top:4px">
          ${editTx ? `<button type="button" class="btn btn-danger" id="f-del">刪除</button>` : ''}
          <button type="button" class="btn btn-primary btn-block" id="f-save">${editTx ? '儲存修改' : (draft.nature === 'amortized' ? '建立攤分計畫' : '確認入數')}</button>
        </div>
      `, (p) => {
        const amtEl = p.querySelector('#f-amt');
        const syncPrev = () => {
          const v = safeEvalExpr(draft.amountExpr);
          const pe = p.querySelector('#f-prev');
          if (pe) pe.textContent = /[+-]/.test(draft.amountExpr) ? `= ${formatMoney(v)}` : (draft.nature === 'amortized' ? '輸入年度／總金額' : '');
          const ap = p.querySelector('#f-aprev');
          if (ap) {
            const mc = Math.max(2, Number(draft.amortMonths) || 12);
            ap.innerHTML = `每期均攤 <strong>${formatMoney(round2(v / mc))}</strong> × ${mc} 期（${draft.amortStartCycle} 至 ${addMonths(draft.amortStartCycle, mc - 1)}）`;
          }
          const rp = p.querySelector('#f-rec-prev');
          if (rp) {
            const sc = getCycleForDate(draft.date || getTodayDateStr(), state.cycleStartDay);
            rp.innerHTML = buildRecurringPreviewHtml(sc, draft.dayOfMonth, draft.recEndMode, draft.recRepeatCount, draft.recEndDate);
          }
        };
        amtEl.addEventListener('input', (e) => { draft.amountExpr = e.target.value; syncPrev(); });
        p.querySelector('#f-pad').addEventListener('click', () => { draft.showPad = !draft.showPad; draw(); });
        p.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
          const k = b.dataset.k;
          if (k === 'C') draft.amountExpr = '';
          else if (k === '⌫') draft.amountExpr = draft.amountExpr.slice(0, -1);
          else if (k === '=') { const v = safeEvalExpr(draft.amountExpr); draft.amountExpr = v > 0 ? String(v) : ''; }
          else draft.amountExpr += k;
          amtEl.value = draft.amountExpr; syncPrev();
        }));
        p.querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', () => {
          draft.type = b.dataset.st;
          if (draft.type === 'income' && draft.nature === 'amortized') draft.nature = 'variable';
          if (draft.type === 'investment' && draft.paymentMethod === 'cash') draft.paymentMethod = 'fps';
          draft.categoryId = null; draw();
        }));
        p.querySelectorAll('[data-nat]').forEach((b) => b.addEventListener('click', () => { draft.nature = b.dataset.nat; draw(); }));
        p.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => { draft.categoryId = b.dataset.cat; draw(); }));
        p.querySelectorAll('[data-pm]').forEach((b) => b.addEventListener('click', () => { draft.paymentMethod = b.dataset.pm; draft.cardId = null; draw(); }));
        p.querySelectorAll('[data-cp]').forEach((b) => b.addEventListener('click', () => { draft.paymentMethod = 'card'; draft.cardId = b.dataset.cp; draw(); }));
        const qc = p.querySelector('#f-qcat'); if (qc) qc.addEventListener('click', () => openCategorySheet(draft.type, null, () => draw()));
        const qcd = p.querySelector('#f-qcard'); if (qcd) qcd.addEventListener('click', () => openCardSheet(null, () => draw()));

        const ar = p.querySelector('#f-ar'); if (ar) ar.addEventListener('change', (e) => { draft.autoRepeat = e.target.checked; draw(); });
        const dm = p.querySelector('#f-dom'); if (dm) dm.addEventListener('input', (e) => { draft.dayOfMonth = Math.min(31, Math.max(1, Number(e.target.value) || 1)); syncPrev(); });
        p.querySelectorAll('[data-rem]').forEach((b) => b.addEventListener('click', () => { draft.recEndMode = b.dataset.rem; draw(); }));
        const rc = p.querySelector('#f-rcount'); if (rc) rc.addEventListener('input', (e) => { draft.recRepeatCount = Math.max(1, Math.round(Number(e.target.value) || 1)); syncPrev(); });
        p.querySelectorAll('[data-rcp]').forEach((b) => b.addEventListener('click', () => { draft.recRepeatCount = Number(b.dataset.rcp); draw(); }));
        const red = p.querySelector('#f-renddate'); if (red) red.addEventListener('change', (e) => { draft.recEndDate = e.target.value; syncPrev(); });

        const at = p.querySelector('#f-atitle'); if (at) at.addEventListener('input', (e) => { draft.amortTitle = e.target.value; });
        const as = p.querySelector('#f-astart'); if (as) as.addEventListener('change', (e) => { draft.amortStartCycle = e.target.value; syncPrev(); });
        const am = p.querySelector('#f-amonths'); if (am) am.addEventListener('input', (e) => { draft.amortMonths = Number(e.target.value) || 12; syncPrev(); });
        p.querySelectorAll('[data-pmo]').forEach((b) => b.addEventListener('click', () => { draft.amortMonths = Number(b.dataset.pmo); draw(); }));
        const dt = p.querySelector('#f-date'); if (dt) dt.addEventListener('change', (e) => { draft.date = e.target.value; syncPrev(); });
        const nt = p.querySelector('#f-note'); if (nt) nt.addEventListener('input', (e) => { draft.note = e.target.value; });

        const del = p.querySelector('#f-del');
        if (del && editTx) {
          del.addEventListener('click', () => {
            if (!confirm('確定刪除此筆紀錄？')) return;
            if (editTx.recurringRuleId && editTx.recurringCycle) {
              const rule = state.recurringRules.find((r) => r.id === editTx.recurringRuleId);
              if (rule) { rule.skippedCycles = rule.skippedCycles || []; if (!rule.skippedCycles.includes(editTx.recurringCycle)) rule.skippedCycles.push(editTx.recurringCycle); }
            }
            state.transactions = state.transactions.filter((t) => t.id !== editTx.id);
            saveState(); closeSheet(); showToast('已刪除紀錄'); renderAll();
          });
        }

        p.querySelector('#f-save').addEventListener('click', () => {
          const amount = safeEvalExpr(draft.amountExpr);
          if (!amount || amount <= 0) { showToast('請輸入大於 0 的金額', 'warn'); return; }
          if (editTx) {
            Object.assign(editTx, {
              type: draft.type, nature: draft.nature, amount, categoryId: draft.categoryId,
              date: draft.date, paymentMethod: draft.type === 'income' ? 'fps' : draft.paymentMethod,
              cardId: draft.type !== 'income' && draft.paymentMethod === 'card' ? draft.cardId : null,
              note: draft.note.trim()
            });
            ui.selectedDate = draft.date;
            ui.selectedCycle = getCycleForDate(draft.date, state.cycleStartDay);
            saveState(); closeSheet(); showToast('已更新紀錄'); renderAll(); return;
          }

          if (draft.nature === 'amortized') {
            const months = Math.min(60, Math.max(2, Math.round(Number(draft.amortMonths) || 12)));
            const cat = getCategory(draft.type, draft.categoryId);
            state.amortizations.push({
              id: uid('amo'), type: draft.type, title: (draft.amortTitle || '').trim() || `${cat.name}攤分`,
              totalAmount: amount, months, startCycle: draft.amortStartCycle || getTodayCycleYM(),
              categoryId: draft.categoryId, paymentMethod: draft.paymentMethod,
              cardId: draft.paymentMethod === 'card' ? draft.cardId : null, note: draft.note.trim(), active: true
            });
            saveState(); closeSheet(); showToast(`已建立攤分：每期 ${formatMoney(round2(amount / months))} × ${months} 期`); renderAll(); return;
          }

          if (draft.nature === 'fixed' && draft.autoRepeat) {
            const startCycle = getCycleForDate(draft.date || getTodayDateStr(), state.cycleStartDay);
            if (draft.recEndMode === 'date' && (!draft.recEndDate || draft.recEndDate < getCycleBounds(startCycle, state.cycleStartDay).start)) {
              showToast('結束日期不能早於開始週期', 'warn');
              return;
            }
            const repeatCount = draft.recEndMode === 'count' ? Math.max(1, Math.round(Number(draft.recRepeatCount) || 12)) : null;
            const endDate = draft.recEndMode === 'date' ? draft.recEndDate : null;
            const newRule = {
              id: uid('rec'),
              type: draft.type,
              amount,
              categoryId: draft.categoryId,
              dayOfMonth: Math.min(31, Math.max(1, Number(draft.dayOfMonth) || 1)),
              startCycle,
              endMode: draft.recEndMode,
              repeatCount,
              endDate,
              endCycle: null,
              paymentMethod: draft.type === 'income' ? 'fps' : draft.paymentMethod,
              cardId: draft.type !== 'income' && draft.paymentMethod === 'card' ? draft.cardId : null,
              note: draft.note.trim(),
              active: true,
              skippedCycles: []
            };
            const info = getRuleScheduleInfo(newRule);
            newRule.endCycle = info.effectiveEndCycle;
            state.recurringRules.push(newRule);
            materializeRecurringUpTo(getTodayCycleYM());
            saveState(); closeSheet();
            if (draft.type === 'expense') notifyBudgetAfterExpense(draft.date);
            else showToast(`已建立固定${typeLabel}（${info.summaryText}）`);
            renderAll(); return;
          }

          const txDate = draft.date || getTodayDateStr();
          state.transactions.push({
            id: uid('tx'), type: draft.type, nature: draft.nature, amount, categoryId: draft.categoryId,
            date: txDate, paymentMethod: draft.type === 'income' ? 'fps' : draft.paymentMethod,
            cardId: draft.type !== 'income' && draft.paymentMethod === 'card' ? draft.cardId : null,
            note: draft.note.trim(), recurringRuleId: null, recurringCycle: null
          });
          ui.selectedDate = txDate;
          ui.selectedCycle = getCycleForDate(txDate, state.cycleStartDay);
          saveState(); closeSheet();
          if (draft.type === 'expense') notifyBudgetAfterExpense(txDate);
          else showToast(`已入數${typeLabel} ${formatMoney(amount)}`);
          renderAll();
        });
      });
    }
    draw();
  }

  function openInitialSavingsSheet() {
    openSheet(`
      <div class="sheet-header">
        <h2 class="sheet-title">設定期初累積儲蓄</h2>
        <button class="sheet-close" type="button" data-close-sheet>✕</button>
      </div>
      <p class="card-hint" style="margin-top:0">設定開始記帳前的現有現金儲蓄結餘，系統會逐期累加（收入 − 投資 − 支出）。</p>
      <div class="form-group"><label class="form-label">期初結餘（${CURRENCY}）</label><input class="input num" id="is-v" type="number" step="100" value="${state.initialSavings}" /></div>
      <button class="btn btn-primary btn-block" id="is-save" type="button">儲存</button>
    `, (p) => {
      p.querySelector('#is-save').addEventListener('click', () => {
        state.initialSavings = round2(Number(p.querySelector('#is-v').value) || 0);
        saveState(); closeSheet(); showToast('已更新期初儲蓄'); renderAll();
      });
    });
  }

  function openAmortizationEditSheet(amo) {
    const cats = getCategoryList(amo.type || 'expense');
    openSheet(`
      <div class="sheet-header">
        <h2 class="sheet-title">編輯攤分計畫（${amo.type === 'investment' ? '投資' : '支出'}）</h2>
        <button class="sheet-close" type="button" data-close-sheet>✕</button>
      </div>
      <div class="form-group"><label class="form-label">名稱</label><input class="input" id="ae-t" type="text" value="${esc(amo.title)}" /></div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">總金額（${CURRENCY}）</label><input class="input num" id="ae-tot" type="number" value="${amo.totalAmount}" /></div>
        <div class="form-group"><label class="form-label">攤分期數</label><input class="input num" id="ae-m" type="number" min="2" max="60" value="${amo.months}" /></div>
      </div>
      <div class="form-row-2">
        <div class="form-group"><label class="form-label">開始週期</label><input class="input num" id="ae-s" type="month" value="${amo.startCycle}" /></div>
        <div class="form-group"><label class="form-label">項目分類</label><select class="input" id="ae-c">${cats.map((c) => `<option value="${esc(c.id)}" ${c.id === amo.categoryId ? 'selected' : ''}>${c.icon} ${esc(c.name)}</option>`).join('')}</select></div>
      </div>
      <div class="form-group"><label class="form-label">備註</label><input class="input" id="ae-n" type="text" value="${esc(amo.note || '')}" /></div>
      <div style="display:flex;gap:8px">
        <button class="btn btn-danger" id="ae-del" type="button">刪除</button>
        <button class="btn btn-primary btn-block" id="ae-save" type="button">儲存修改</button>
      </div>
    `, (p) => {
      p.querySelector('#ae-del').addEventListener('click', () => { if (!confirm('確定刪除此攤分計畫？')) return; state.amortizations = state.amortizations.filter((x) => x.id !== amo.id); saveState(); closeSheet(); showToast('已刪除攤分計畫'); renderAll(); });
      p.querySelector('#ae-save').addEventListener('click', () => {
        amo.title = p.querySelector('#ae-t').value.trim() || amo.title;
        amo.totalAmount = Math.max(1, round2(Number(p.querySelector('#ae-tot').value) || amo.totalAmount));
        amo.months = Math.min(60, Math.max(2, Math.round(Number(p.querySelector('#ae-m').value) || amo.months)));
        amo.startCycle = p.querySelector('#ae-s').value || amo.startCycle;
        amo.categoryId = p.querySelector('#ae-c').value;
        amo.note = p.querySelector('#ae-n').value.trim();
        saveState(); closeSheet(); showToast(`已更新：每期 ${formatMoney(round2(amo.totalAmount / amo.months))}`); renderAll();
      });
    });
  }

  function openRecurringEditSheet(rule) {
    const cats = getCategoryList(rule.type);
    const curInfo = getRuleScheduleInfo(rule);
    const draft = {
      amount: rule.amount,
      dayOfMonth: rule.dayOfMonth,
      startCycle: rule.startCycle || getTodayCycleYM(),
      categoryId: rule.categoryId,
      note: rule.note || '',
      endMode: curInfo.endMode,
      repeatCount: rule.repeatCount || curInfo.totalPeriods || 12,
      endDate: rule.endDate || curInfo.effectiveEndDate || getCycleBounds(addMonths(rule.startCycle || getTodayCycleYM(), 11), state.cycleStartDay).end
    };

    const draw = () => {
      openSheet(`
        <div class="sheet-header">
          <h2 class="sheet-title">編輯固定自動入帳規則</h2>
          <button class="sheet-close" type="button" data-close-sheet>✕</button>
        </div>
        <div class="form-row-2">
          <div class="form-group"><label class="form-label">每期金額（${CURRENCY}）</label><input class="input num" id="re-a" type="number" value="${draft.amount}" /></div>
          <div class="form-group"><label class="form-label">每月入帳日 (1–31)</label><input class="input num" id="re-d" type="number" min="1" max="31" value="${draft.dayOfMonth}" /></div>
        </div>
        <div class="form-row-2">
          <div class="form-group"><label class="form-label">開始週期</label><input class="input num" id="re-sc" type="month" value="${draft.startCycle}" /></div>
          <div class="form-group"><label class="form-label">項目分類</label><select class="input" id="re-c">${cats.map((c) => `<option value="${esc(c.id)}" ${c.id === draft.categoryId ? 'selected' : ''}>${c.icon} ${esc(c.name)}</option>`).join('')}</select></div>
        </div>

        <div class="form-group">
          <label class="form-label">重複期限（End Option）</label>
          <div class="segmented" style="margin-bottom:8px">
            <button type="button" class="${draft.endMode === 'forever' ? 'active' : ''}" data-erem="forever">♾️ 一直持續</button>
            <button type="button" class="${draft.endMode === 'count' ? 'active' : ''}" data-erem="count">🔢 指定期數</button>
            <button type="button" class="${draft.endMode === 'date' ? 'active' : ''}" data-erem="date">📅 結束日期</button>
          </div>

          ${draft.endMode === 'count' ? `
            <div class="form-group" style="margin-bottom:6px">
              <label class="form-label">總共重複幾多期？</label>
              <input class="input num" id="re-cnt" type="number" min="1" max="120" value="${draft.repeatCount}" />
            </div>
            <div class="pill-grid">
              ${[3, 6, 12, 24, 36].map((n) => `<button type="button" class="btn btn-sm ${Number(draft.repeatCount) === n ? 'btn-primary' : 'btn-secondary'}" data-ercp="${n}">${n} 期</button>`).join('')}
            </div>
          ` : ''}

          ${draft.endMode === 'date' ? `
            <div class="form-group" style="margin-bottom:4px">
              <label class="form-label">最後有效日期（End Date）</label>
              <input class="input num" id="re-ed" type="date" value="${draft.endDate}" />
            </div>
          ` : ''}

          <div class="rec-preview num" id="re-prev">
            ${buildRecurringPreviewHtml(draft.startCycle, draft.dayOfMonth, draft.endMode, draft.repeatCount, draft.endDate)}
          </div>
        </div>

        <div class="form-group"><label class="form-label">備註</label><input class="input" id="re-n" type="text" value="${esc(draft.note)}" /></div>
        <div style="display:flex;gap:8px">
          <button class="btn btn-danger" id="re-del" type="button">刪除規則</button>
          <button class="btn btn-primary btn-block" id="re-save" type="button">儲存修改</button>
        </div>
      `, (p) => {
        const syncPrev = () => {
          const rp = p.querySelector('#re-prev');
          if (rp) rp.innerHTML = buildRecurringPreviewHtml(draft.startCycle, draft.dayOfMonth, draft.endMode, draft.repeatCount, draft.endDate);
        };
        p.querySelector('#re-a').addEventListener('input', (e) => { draft.amount = Math.max(1, round2(Number(e.target.value) || 0)); });
        p.querySelector('#re-d').addEventListener('input', (e) => { draft.dayOfMonth = Math.min(31, Math.max(1, Number(e.target.value) || 1)); syncPrev(); });
        p.querySelector('#re-sc').addEventListener('change', (e) => { if (e.target.value) { draft.startCycle = e.target.value; syncPrev(); } });
        p.querySelector('#re-c').addEventListener('change', (e) => { draft.categoryId = e.target.value; });
        p.querySelector('#re-n').addEventListener('input', (e) => { draft.note = e.target.value; });

        p.querySelectorAll('[data-erem]').forEach((b) => b.addEventListener('click', () => { draft.endMode = b.dataset.erem; draw(); }));
        const cntEl = p.querySelector('#re-cnt');
        if (cntEl) cntEl.addEventListener('input', (e) => { draft.repeatCount = Math.max(1, Math.round(Number(e.target.value) || 1)); syncPrev(); });
        p.querySelectorAll('[data-ercp]').forEach((b) => b.addEventListener('click', () => { draft.repeatCount = Number(b.dataset.ercp); draw(); }));
        const edEl = p.querySelector('#re-ed');
        if (edEl) edEl.addEventListener('change', (e) => { draft.endDate = e.target.value; syncPrev(); });

        p.querySelector('#re-del').addEventListener('click', () => {
          if (!confirm('確定刪除此固定規則？')) return;
          state.recurringRules = state.recurringRules.filter((x) => x.id !== rule.id);
          saveState(); closeSheet(); showToast('已刪除固定規則'); renderAll();
        });

        p.querySelector('#re-save').addEventListener('click', () => {
          if (draft.endMode === 'date' && (!draft.endDate || draft.endDate < getCycleBounds(draft.startCycle, state.cycleStartDay).start)) {
            showToast('結束日期不能早於開始週期', 'warn');
            return;
          }
          rule.amount = Math.max(1, round2(Number(draft.amount) || rule.amount));
          rule.dayOfMonth = Math.min(31, Math.max(1, Number(draft.dayOfMonth) || rule.dayOfMonth));
          rule.startCycle = draft.startCycle;
          rule.categoryId = draft.categoryId;
          rule.note = draft.note.trim();
          rule.endMode = draft.endMode;
          rule.repeatCount = draft.endMode === 'count' ? Math.max(1, Math.round(Number(draft.repeatCount) || 12)) : null;
          rule.endDate = draft.endMode === 'date' ? draft.endDate : null;
          const info = getRuleScheduleInfo(rule);
          rule.endCycle = info.effectiveEndCycle;
          syncRuleMaterializedTransactions(rule);
          saveState();
          closeSheet();
          showToast(`已更新固定規則（${info.summaryText}）`);
          renderAll();
        });
      });
    };
    draw();
  }

  function openCategorySheet(type, existing, onDone) {
    let name = existing ? existing.name : '';
    let icon = existing ? existing.icon : EMOJI_PRESETS[0];
    let color = existing ? existing.color : COLOR_PRESETS[0];
    const tpName = type === 'income' ? '收入' : type === 'investment' ? '投資' : '支出';

    const draw = () => {
      openSheet(`
        <div class="sheet-header">
          <h2 class="sheet-title">${existing ? '編輯' : '新增'}${tpName}項目</h2>
          <button class="sheet-close" type="button" data-close-sheet>✕</button>
        </div>
        <div class="form-group"><label class="form-label">項目名稱</label><input class="input" id="cn" type="text" value="${esc(name)}" placeholder="例如：家用、美股ETF、咖啡" /></div>
        <div class="form-group">
          <label class="form-label">圖示</label>
          <div class="emoji-grid">${EMOJI_PRESETS.map((em) => `<button type="button" class="emoji-opt ${icon === em ? 'active' : ''}" data-em="${em}">${em}</button>`).join('')}</div>
        </div>
        <div class="form-group">
          <label class="form-label">顏色</label>
          <div class="color-row">${COLOR_PRESETS.map((col) => `<button type="button" class="color-dot ${color === col ? 'active' : ''}" data-col="${col}" style="background:${col}"></button>`).join('')}</div>
        </div>
        <div style="display:flex;gap:8px">
          ${existing ? `<button type="button" class="btn btn-danger" id="cdel">刪除</button>` : ''}
          <button type="button" class="btn btn-primary btn-block" id="csave">儲存項目</button>
        </div>
      `, (p) => {
        p.querySelector('#cn').addEventListener('input', (e) => { name = e.target.value; });
        p.querySelectorAll('[data-em]').forEach((b) => b.addEventListener('click', () => { icon = b.dataset.em; draw(); }));
        p.querySelectorAll('[data-col]').forEach((b) => b.addEventListener('click', () => { color = b.dataset.col; draw(); }));
        const dl = p.querySelector('#cdel');
        if (dl && existing) dl.addEventListener('click', () => {
          const list = getCategoryList(type);
          if (list.length <= 1) { showToast('最少需保留一個項目', 'warn'); return; }
          if (!confirm(`確定刪除「${existing.name}」？`)) return;
          const next = list.filter((c) => c.id !== existing.id);
          if (type === 'income') state.incomeCategories = next;
          else if (type === 'investment') state.investmentCategories = next;
          else state.expenseCategories = next;
          saveState(); closeSheet(); showToast('已刪除項目'); renderAll(); if (onDone) onDone();
        });
        p.querySelector('#csave').addEventListener('click', () => {
          const clean = name.trim(); if (!clean) { showToast('請輸入項目名稱', 'warn'); return; }
          const list = getCategoryList(type);
          if (existing) { existing.name = clean; existing.icon = icon; existing.color = color; }
          else list.push({ id: uid(type.slice(0, 3)), name: clean, icon, color });
          saveState(); closeSheet(); showToast(existing ? '已更新項目' : `已新增「${clean}」`); renderAll(); if (onDone) onDone();
        });
      });
    };
    draw();
  }

  function openCardSheet(existing, onDone) {
    let name = existing ? existing.name : '';
    let last4 = existing ? (existing.last4 || '') : '';
    let color = existing ? existing.color : '#C94038';
    const draw = () => {
      openSheet(`
        <div class="sheet-header">
          <h2 class="sheet-title">${existing ? '編輯信用卡' : '新增信用卡'}</h2>
          <button class="sheet-close" type="button" data-close-sheet>✕</button>
        </div>
        <div class="form-group"><label class="form-label">信用卡名稱</label><input class="input" id="cdn" type="text" value="${esc(name)}" placeholder="如：HSBC Visa Signature" /></div>
        <div class="form-group"><label class="form-label">尾數 4 位（選填）</label><input class="input num" id="cd4" type="text" maxlength="4" value="${esc(last4)}" placeholder="8821" /></div>
        <div class="form-group"><label class="form-label">卡片顏色</label><div class="color-row">${COLOR_PRESETS.map((col) => `<button type="button" class="color-dot ${color === col ? 'active' : ''}" data-col="${col}" style="background:${col}"></button>`).join('')}</div></div>
        <button type="button" class="btn btn-primary btn-block" id="cdsave">儲存信用卡</button>
      `, (p) => {
        p.querySelector('#cdn').addEventListener('input', (e) => { name = e.target.value; });
        p.querySelector('#cd4').addEventListener('input', (e) => { last4 = e.target.value.replace(/\D/g, '').slice(0, 4); e.target.value = last4; });
        p.querySelectorAll('[data-col]').forEach((b) => b.addEventListener('click', () => { color = b.dataset.col; draw(); }));
        p.querySelector('#cdsave').addEventListener('click', () => {
          const clean = name.trim(); if (!clean) { showToast('請輸入信用卡名稱', 'warn'); return; }
          if (existing) { existing.name = clean; existing.last4 = last4; existing.color = color; }
          else state.creditCards.push({ id: uid('card'), name: clean, last4, color });
          saveState(); closeSheet(); showToast(existing ? '已更新信用卡' : `已新增「${clean}」`); renderAll(); if (onDone) onDone();
        });
      });
    };
    draw();
  }

  // ---------- Backup & Export ----------
  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportJSON() {
    downloadFile(`yap-sou-la-backup-${getTodayDateStr()}.json`, JSON.stringify(state, null, 2), 'application/json');
    showToast('已下載 JSON 備份');
  }

  function exportCSV() {
    const tl = getSavingsTimeline(getTodayCycleYM());
    const rows = [['日期', '週期', '類型', '性質', '項目', '方式/信用卡', '金額(HKD)', '備註']];
    for (const c of tl.cycles) {
      for (const e of getCycleEntries(c.cycleYM)) {
        const cat = getCategory(e.type, e.categoryId);
        const typeTxt = e.type === 'income' ? '收入' : e.type === 'investment' ? '投資' : '支出';
        const natTxt = e.nature === 'fixed' ? getFixedBadgeLabel(e) : e.nature === 'amortized' ? `攤分(${e.installmentIndex}/${e.installmentTotal})` : '浮動';
        rows.push([e.date, c.cycleYM, typeTxt, natTxt, cat.name, getPaymentLabel(e), e.type === 'income' ? e.amount : -e.amount, e.note || '']);
      }
    }
    const csv = '\uFEFF' + rows.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
    downloadFile(`yap-sou-la-${getTodayDateStr()}.csv`, csv, 'text/csv;charset=utf-8;');
    showToast('已匯出 CSV 帳單');
  }

  document.getElementById('import-file-input').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const text = String(reader.result || '').trim();
        const decoded = await decodeTransferCode(text);
        applyImportedState(decoded.stateObj, true);
      } catch (err) {
        showToast(`還原失敗：${err.message || '無效的 JSON 備份檔'}`, 'over');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  // ---------- Private Client-Side Hash & Transfer Code Import (Zero Server Exposure) ----------
  async function copyTextSafe(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.left = '0';
      ta.style.opacity = '0.01';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      ta.remove();
      return Boolean(ok);
    } catch {
      return false;
    }
  }

  function expandCompactPayload(c) {
    const types = ['expense', 'investment', 'income'];
    const natures = ['variable', 'fixed', 'amortized'];
    const pms = ['cash', 'octopus', 'fps', 'card'];
    const ic = Array.isArray(c.ic) ? c.ic : [];
    const vc = Array.isArray(c.vc) ? c.vc : [];
    const ec = Array.isArray(c.ec) ? c.ec : [];
    const cc = Array.isArray(c.cc) ? c.cc : [];
    const allCatIds = [...ic, ...vc, ...ec].map((x) => x.id);
    const cardIds = cc.map((x) => x.id);

    const transactions = (Array.isArray(c.tx) ? c.tx : []).map((row, idx) => ({
      id: `imp_${idx + 1}`,
      date: String(row[0] || ''),
      type: types[row[1]] || 'expense',
      nature: natures[row[2]] || 'variable',
      amount: round2(Number(row[3]) || 0),
      categoryId: allCatIds[row[4]] || 'exp_other',
      paymentMethod: pms[row[5]] || 'cash',
      cardId: row[6] >= 0 ? (cardIds[row[6]] || null) : null,
      note: String(row[7] || ''),
      recurringRuleId: null,
      recurringCycle: null
    }));

    return {
      version: 2,
      cycleStartDay: c.cs || 1,
      initialSavings: Number(c.is || 0),
      budget: c.b || undefined,
      incomeCategories: ic,
      investmentCategories: vc,
      expenseCategories: ec,
      creditCards: cc,
      amortizations: Array.isArray(c.am) ? c.am : [],
      recurringRules: Array.isArray(c.rr) ? c.rr : [],
      octopusTopups: Array.isArray(c.ot) ? c.ot : [],
      transactions
    };
  }

  async function decodeTransferCode(rawInput) {
    let raw = String(rawInput || '').trim();
    if (!raw) throw new Error('輸入內容是空的');

    // Sanitize invisible chars and iOS Smart Punctuation (em-dash / en-dash)
    let cleaned = raw
      .replace(/[\u200B\u200C\uFEFF]/g, '')
      .replace(/\u2014/g, '--')
      .replace(/\u2013/g, '-');

    const hashIdx = cleaned.indexOf('#import=');
    if (hashIdx >= 0) cleaned = cleaned.slice(hashIdx + 8).trim();
    else if (cleaned.startsWith('import=')) cleaned = cleaned.slice(7).trim();
    try { cleaned = decodeURIComponent(cleaned); } catch {}

    let parsed = null;
    let normalizedCode = '';

    // 1. Check raw JSON first
    if (cleaned.trimStart().startsWith('{')) {
      parsed = JSON.parse(cleaned.trim());
    } else {
      // 2. Extract YAP1:... even if surrounded by spaces/newlines/extra text
      const noWs = cleaned.replace(/\s+/g, '');
      const match = noWs.match(/YAP1:[A-Za-z0-9_-]+/);
      if (!match) {
        const preview = cleaned.slice(0, 36);
        throw new Error(`搵唔到 YAP1: 匯入碼或 JSON（目前貼咗 ${cleaned.length} 字元，開頭係「${preview}」）`);
      }
      normalizedCode = match[0];
      const b64url = normalizedCode.slice(5);
      const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64url.length % 4)) % 4);
      let bytes;
      try {
        const binStr = atob(b64);
        bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
      } catch {
        throw new Error(`匯入碼可能未複製完整（共 ${normalizedCode.length} 字元）`);
      }
      if (typeof DecompressionStream === 'undefined') {
        throw new Error('iOS 版本較舊，請改用下方「📁 選擇 JSON 備份檔」匯入');
      }
      try {
        const ds = new DecompressionStream('gzip');
        const stream = new Blob([bytes]).stream().pipeThrough(ds);
        const jsonText = await new Response(stream).text();
        const obj = JSON.parse(jsonText);
        parsed = obj && obj.v === 1 && Array.isArray(obj.tx) ? expandCompactPayload(obj) : obj;
      } catch {
        throw new Error(`匯入碼唔完整或被截斷（共 ${normalizedCode.length} 字元），請改用「📥 下載 JSON 檔」再由本 App「還原」匯入`);
      }
    }

    if (!parsed || !Array.isArray(parsed.transactions)) {
      throw new Error('資料內容缺少帳目清單（transactions）');
    }
    const norm = normalizeState(parsed);
    const dates = norm.transactions.map((t) => t.date).filter(Boolean).sort();
    return {
      stateObj: norm,
      rawCode: normalizedCode,
      txCount: norm.transactions.length,
      amortCount: norm.amortizations.length,
      ruleCount: norm.recurringRules.length,
      dateMin: dates[0] || '',
      dateMax: dates[dates.length - 1] || ''
    };
  }

  function applyImportedState(stateObj, stripHash = false) {
    state = normalizeState(stateObj);
    state.uiPrefs.dismissedTutorialTip = true;
    saveState();
    ui.selectedCycle = getTodayCycleYM();
    ui.dashCycle = ui.selectedCycle;
    ui.savingsYear = parseYM(ui.selectedCycle).y;
    if (stripHash && window.location.hash) {
      try {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch {}
    }
    closeSheet();
    switchTab('ledger');
    showToast(`已成功匯入 ${state.transactions.length} 筆私人紀錄！`);
  }

  function openPrivateImportConfirmSheet(decoded) {
    const existingCount = state.transactions.length;
    openSheet(`
      <div class="sheet-header">
        <h2 class="sheet-title">🔐 私人紀錄一鍵匯入</h2>
        <button class="sheet-close" type="button" data-close-sheet>✕</button>
      </div>

      <div class="plain-summary-box" style="margin-top:0;margin-bottom:12px">
        🔒 <strong>100% 私隱保障</strong>：呢批資料只存在於你條私人網址 <code>#</code> 後方，<strong>完全唔會上傳去 GitHub 或任何伺服器</strong>，只會儲存在你自己部手機本機。
      </div>

      <div class="budget-formula-line num" style="margin-bottom:12px">
        <div style="display:flex;justify-content:space-between;margin-bottom:4px">
          <span>待匯入收支／投資紀錄</span>
          <strong>${decoded.txCount} 筆</strong>
        </div>
        ${decoded.amortCount > 0 ? `
          <div style="display:flex;justify-content:space-between;margin-bottom:4px">
            <span>年度大額攤分項目</span>
            <strong>${decoded.amortCount} 項</strong>
          </div>` : ''}
        ${decoded.dateMin ? `
          <div style="display:flex;justify-content:space-between">
            <span>紀錄日期範圍</span>
            <strong>${esc(decoded.dateMin)} 至 ${esc(decoded.dateMax)}</strong>
          </div>` : ''}
      </div>

      ${existingCount > 0 ? `
        <div class="plain-warn-box" style="margin-bottom:12px">
          ⚠️ 本機目前已有 ${existingCount} 筆紀錄；匯入將會以呢批私人紀錄覆蓋。
        </div>` : ''}

      <button type="button" class="btn btn-primary btn-block" id="pimp-apply" style="margin-bottom:8px">
        ✅ 立即匯入本頁並開始記帳
      </button>

      <div class="card" style="padding:12px;margin-top:12px;margin-bottom:0;background:var(--surface-soft)">
        <div style="font-size:12.5px;font-weight:800;color:var(--primary);margin-bottom:6px">
          📱 準備轉入「iPhone 主畫面 App」？
        </div>
        <div class="card-hint" style="margin-bottom:10px;line-height:1.5">
          因為 iPhone 嘅 Safari 同桌面「主畫面 App」係分開儲存，如果你想用<strong>桌面圖示</strong>記帳，推薦按下面 <strong>「📥 下載 JSON 檔」</strong> 存入 iPhone「檔案」，再打開桌面「入數啦」App → 設定 → 還原，100% 成功：
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button type="button" class="btn btn-primary btn-sm" id="pimp-dl">📥 下載 JSON 檔</button>
          ${decoded.rawCode ? `<button type="button" class="btn btn-secondary btn-sm" id="pimp-copy">📋 複製匯入碼</button>` : ''}
        </div>
        <div id="pimp-code-wrap" style="display:none;margin-top:8px">
          <div class="card-hint" style="margin-bottom:4px">若未能自動複製，可點一下下面框格「全選 → 複製」：</div>
          <textarea class="input" id="pimp-code-box" rows="3" readonly style="font-family:monospace;font-size:11px">${esc(decoded.rawCode || '')}</textarea>
        </div>
      </div>
    `, (panel) => {
      panel.querySelector('#pimp-apply').addEventListener('click', () => {
        applyImportedState(decoded.stateObj, true);
      });
      const copyBtn = panel.querySelector('#pimp-copy');
      if (copyBtn) {
        copyBtn.addEventListener('click', async () => {
          const ok = await copyTextSafe(decoded.rawCode);
          if (ok) {
            showToast('已複製！打開桌面「入數啦」App 按「貼上私人匯入碼」即可');
          } else {
            const wrap = panel.querySelector('#pimp-code-wrap');
            const box = panel.querySelector('#pimp-code-box');
            wrap.style.display = 'block';
            box.focus();
            box.select();
            showToast('請喺下方框格全選複製，或改按「📥 下載 JSON 檔」', 'warn');
          }
        });
      }
      panel.querySelector('#pimp-dl').addEventListener('click', () => {
        downloadFile(`yap-sou-la-my-2026-${getTodayDateStr()}.json`, JSON.stringify(decoded.stateObj, null, 2), 'application/json');
        showToast('已下載 JSON 檔！打開桌面「入數啦」App 選取此檔即可還原');
      });
    });
  }

  function openPasteImportSheet() {
    openSheet(`
      <div class="sheet-header">
        <h2 class="sheet-title">🔐 匯入私人紀錄</h2>
        <button class="sheet-close" type="button" data-close-sheet>✕</button>
      </div>

      <div class="card" style="padding:12px;margin-bottom:12px;background:var(--surface-soft)">
        <div style="font-size:13px;font-weight:800;color:var(--primary);margin-bottom:4px">方法 1（最穩陣・推薦）：揀返下載咗嘅 JSON 檔</div>
        <div class="card-hint" style="margin-bottom:8px;line-height:1.45">喺 Safari 下載咗 <code>yap-sou-la-my-2026.json</code> 後，直接按下面掣喺 iPhone「檔案」揀返佢就 100% 匯入！</div>
        <button type="button" class="btn btn-primary btn-block btn-sm" id="paste-imp-file">📁 從 iPhone「檔案」選擇 JSON 備份檔</button>
      </div>

      <div style="font-size:13px;font-weight:800;color:var(--primary);margin-bottom:4px">方法 2：貼上私人匯入碼（YAP1:...）</div>
      <div class="form-group" style="margin-bottom:8px">
        <textarea class="input" id="paste-imp-text" rows="4" autocorrect="off" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="長按呢度點「貼上」YAP1:... 匯入碼或私人連結" style="font-family:monospace;font-size:12px;resize:vertical"></textarea>
      </div>
      <div id="paste-imp-err" class="plain-warn-box" style="display:none;margin-bottom:8px"></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">
        <button type="button" class="btn btn-secondary btn-sm" id="paste-imp-clip">📋 由剪貼簿貼上</button>
        <button type="button" class="btn btn-primary btn-sm" id="paste-imp-go">✅ 讀取並預覽</button>
      </div>
    `, (panel) => {
      const ta = panel.querySelector('#paste-imp-text');
      const errBox = panel.querySelector('#paste-imp-err');
      const showErr = (msg) => {
        errBox.textContent = `❌ ${msg}`;
        errBox.style.display = 'block';
      };

      panel.querySelector('#paste-imp-file').addEventListener('click', () => {
        document.getElementById('import-file-input').click();
      });

      panel.querySelector('#paste-imp-clip').addEventListener('click', async () => {
        errBox.style.display = 'none';
        try {
          const txt = await navigator.clipboard.readText();
          if (txt) {
            ta.value = txt;
            showToast(`已貼上（${txt.length} 字元），請按「讀取並預覽」`);
          } else {
            showErr('剪貼簿是空的，請長按上面輸入框手動點「貼上」，或改用方法 1 揀 JSON 檔。');
          }
        } catch {
          showErr('iPhone 需手動授權貼上：請長按上面輸入框點「貼上」，或改用方法 1 揀 JSON 檔。');
        }
      });

      panel.querySelector('#paste-imp-go').addEventListener('click', async () => {
        errBox.style.display = 'none';
        const val = ta.value.trim();
        if (!val) { showErr('請先貼上匯入碼，或按上面揀 JSON 備份檔。'); return; }
        try {
          const decoded = await decodeTransferCode(val);
          openPrivateImportConfirmSheet(decoded);
        } catch (err) {
          showErr(err.message || '匯入碼格式錯誤');
        }
      });
    });
  }

  async function checkHashImportOnBoot() {
    const h = window.location.hash || '';
    if (!h.startsWith('#import=')) return;
    try {
      const decoded = await decodeTransferCode(h);
      openPrivateImportConfirmSheet(decoded);
    } catch (err) {
      showToast(`私人連結解碼失敗：${err.message || '連結可能被截斷'}`, 'over');
    }
  }

  // ---------- Nav & Boot ----------
  function switchTab(tab) {
    if (tab !== 'tutorial') ui.lastNonTutorialTab = tab;
    ui.tab = tab;
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    document.querySelectorAll('.tab-view').forEach((v) => v.classList.toggle('active', v.id === `view-${tab}`));
    renderAll();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function renderAll() {
    renderHeader();
    if (ui.tab === 'ledger') renderLedger();
    else if (ui.tab === 'dashboard') renderDashboard();
    else if (ui.tab === 'savings') renderSavings();
    else if (ui.tab === 'tutorial') renderTutorial();
    else renderSettings();
  }

  // Expose helper hooks for automated screenshot capture & testing
  window.__YAP_DEBUG__ = {
    switchTab,
    openAddOrEditSheet,
    openBudgetSheet,
    openOctopusSheet,
    openPasteImportSheet,
    closeSheet,
    setLedgerMode: (m) => { ui.ledgerMode = m; renderLedger(); },
    loadDemoData: () => {
      state = createDemoState();
      saveState();
      ui.selectedCycle = getTodayCycleYM();
      ui.dashCycle = ui.selectedCycle;
      renderAll();
    }
  };

  document.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  document.getElementById('btn-open-add').addEventListener('click', () => openAddOrEditSheet());

  if ('serviceWorker' in navigator) {
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => { reg.update().catch(() => {}); })
        .catch(() => {});
    });
  }

  window.addEventListener('hashchange', checkHashImportOnBoot);

  materializeRecurringUpTo(getTodayCycleYM());
  renderAll();
  checkHashImportOnBoot();
})();
