/* =========================================================
   03 · 账本计算 / 多币种 / 时间序列
   ========================================================= */
let dataRev = 0;
let dataCache = {};

const RECORD_META = {
  deposit:  { label: '存入',     icon: 'arrowDownLeft', tone: 'gain' },
  withdraw: { label: '取出',     icon: 'arrowUpRight',  tone: 'loss' },
  buy:      { label: '买入',     icon: 'arrowDownLeft', tone: 'accent' },
  sell:     { label: '卖出',     icon: 'arrowUpRight',  tone: 'loss' },
  dividend: { label: '分红',     icon: 'coins',         tone: 'gain' },
  interest: { label: '利息',     icon: 'percent',       tone: 'gain' },
  cashProfit: { label: '更新收益', icon: 'trendUp',      tone: 'gain' },
  fee:      { label: '费用',     icon: 'minus',         tone: 'loss' },
  price:    { label: '更新估值', icon: 'refresh',       tone: 'blue' },
  fx:       { label: '换汇',     icon: 'swap',          tone: 'blue' }
};

/* ---------- persistence ---------- */
function recordPricePoints(obj, instrumentId) {
  const map = new Map();
  (obj.records || []).forEach(r => {
    if (r.instrumentId !== instrumentId) return;
    if (r.type !== 'buy' && r.type !== 'sell' && r.type !== 'price') return;
    const price = Number(r.price) || 0;
    if (!(price > 0) || !r.date) return;
    map.set(r.date, price);
  });
  return Array.from(map.entries()).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0).map(([d, p]) => [d, p, 'record']);
}
function rebuildRecordPrices(obj, instrumentId) {
  const target = obj || state;
  if (!target || !target.prices) return;
  let found = null;
  (target.accounts || []).forEach(a => (a.instruments || []).forEach(i => { if (i.id === instrumentId) found = i; }));
  if (!found || found.market) return;
  target.prices[instrumentId] = recordPricePoints(target, instrumentId);
}
function rebuildAllRecordPrices() {
  if (!state) return;
  (state.accounts || []).forEach(a => (a.instruments || []).forEach(i => {
    if (!i.market) rebuildRecordPrices(state, i.id);
  }));
}
function normalizeState(obj) {
  if (!obj || !Array.isArray(obj.accounts) || !Array.isArray(obj.records)) return false;
  obj.settings = obj.settings || {};
  obj.settings.base = CURRENCY_META[obj.settings.base] ? obj.settings.base : 'CNY';
  // 阶段一：统一排除汇兑损益，汇率只用于金额折算。
  obj.settings.considerFx = false;
  obj.settings.tolerance = Number.isFinite(Number(obj.settings.tolerance)) ? Number(obj.settings.tolerance) : 3;
  obj.settings.hideAmounts = !!obj.settings.hideAmounts;
  obj.settings.hideBig = !!obj.settings.hideBig;
  obj.settings.theme = obj.settings.theme === 'dark' ? 'dark' : 'light';
  const goalIn = obj.settings.goal || {};
  obj.settings.goal = {
    amount: Number(goalIn.amount) > 0 ? Number(goalIn.amount) : 10000000,
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(goalIn.date || '')) ? goalIn.date : '2037-12-31',
    saving: Number.isFinite(Number(goalIn.saving)) ? Math.max(0, Number(goalIn.saving)) : 450000,
    savingGrowth: Number.isFinite(Number(goalIn.savingGrowth)) ? Number(goalIn.savingGrowth) : 0.07,
    rate: Number.isFinite(Number(goalIn.rate)) ? Number(goalIn.rate) : 0.0364
  };
  obj.accountTypes = normalizeTypeList(obj.accountTypes, DEFAULT_ACCOUNT_TYPES, 'account');
  obj.instrumentTypes = normalizeTypeList(obj.instrumentTypes, DEFAULT_INSTRUMENT_TYPES, 'instrument');
  const validAccountTypes = new Set(obj.accountTypes.map(t => t.id));
  const validInstrumentTypes = new Set(obj.instrumentTypes.map(t => t.id));
  const seedAccountIds = new Set(SEED_ACCOUNTS.map(a => a.id));
  const seedInstrumentIds = new Set(Object.keys(SEED_INSTRUMENTS).reduce((all, k) => all.concat((SEED_INSTRUMENTS[k] || []).map(i => i.id)), []));
  const accountTypeById = id => obj.accountTypes.find(t => t.id === id);
  const instrumentTypeById = id => obj.instrumentTypes.find(t => t.id === id);
  obj.rates = obj.rates || {};
  Object.keys(CURRENCY_META).forEach(ccy => {
    if (!Number.isFinite(Number(obj.rates[ccy])) || Number(obj.rates[ccy]) <= 0) obj.rates[ccy] = CURRENCY_META[ccy].defaultRate;
  });
  obj.accounts.forEach(a => {
    a.id = a.id || uid('acc');
    a.instruments = Array.isArray(a.instruments) ? a.instruments : [];
    a.currency = CURRENCY_META[a.currency] ? a.currency : 'CNY';
    if (a.demo == null) a.demo = seedAccountIds.has(a.id);
    if (!a.logo) a.logo = matchAccountBrand(a.name) || '';
    a.type = validAccountTypes.has(a.type) ? a.type : (validAccountTypes.has('payment') ? 'payment' : obj.accountTypes[0].id);
    a.typeName = accountTypeById(a.type) ? accountTypeById(a.type).name : a.type;
    a.color = a.color || '#ff9f45';
    a.color2 = a.color2 || a.color || '#d97823';
    a.icon = a.icon || (a.name || '?').slice(0, 1);
    a.instruments.forEach(i => {
      i.id = i.id || uid('inst');
      i.accountId = a.id;
      if (i.demo == null) i.demo = seedInstrumentIds.has(i.id);
      i.currency = CURRENCY_META[i.currency] ? i.currency : a.currency;
      i.cls = validInstrumentTypes.has(i.cls) ? i.cls : (validInstrumentTypes.has('other') ? 'other' : obj.instrumentTypes[0].id);
      const typeMeta = instrumentTypeById(i.cls);
      i.color = i.color || (typeMeta ? typeMeta.color : '#8e9aaf');
      i.color2 = i.color2 || i.color;
      if (!i.market && SEED_MARKET_MAP[i.id]) i.market = JSON.parse(JSON.stringify(SEED_MARKET_MAP[i.id]));
      if (i.market) delete i.market.historyLoading;
    });
  });
  obj.records.forEach(r => {
    r.id = r.id || uid('rec');
    r.date = r.date || todayKey();
    r.type = RECORD_META[r.type] ? r.type : 'deposit';
    r.amount = Number(r.amount) || 0;
    r.qty = Number(r.qty) || 0;
    r.price = Number(r.price) || 0;
    r.fee = Number(r.fee) || 0;
    r.fxRate = Number(r.fxRate) || 0;
  });
  obj.prices = obj.prices || {};
  obj.accPrices = obj.accPrices && typeof obj.accPrices === 'object' ? obj.accPrices : {};
  (obj.accounts || []).forEach(a => (a.instruments || []).forEach(i => { if (!i.market) rebuildRecordPrices(obj, i.id); }));
  obj.fxHistory = obj.fxHistory || {};
  obj.rebalance = obj.rebalance && typeof obj.rebalance === 'object' ? obj.rebalance : {};
  obj.rebalance.schemes = obj.rebalance.schemes && typeof obj.rebalance.schemes === 'object' ? obj.rebalance.schemes : {};
  obj.rebalance.targets = obj.rebalance.targets && typeof obj.rebalance.targets === 'object' ? obj.rebalance.targets : {};
  obj.rebalance.expectedRates = obj.rebalance.expectedRates && typeof obj.rebalance.expectedRates === 'object' ? obj.rebalance.expectedRates : {};
  obj.rebalance.plans = obj.rebalance.plans && typeof obj.rebalance.plans === 'object' ? obj.rebalance.plans : {};
  if (!Array.isArray(obj.schemes) || !obj.schemes.length) obj.schemes = buildSeed().schemes;
  obj.schemes.forEach(s => {
    s.id = s.id || uid('sch');
    s.groups = Array.isArray(s.groups) ? s.groups : [];
    s.groups.forEach((g, gi) => {
      g.id = g.id || uid('grp');
      g.name = g.name || ('分组 ' + (gi + 1));
      g.color = g.color || GROUP_COLORS[gi % GROUP_COLORS.length];
      g.target = Number.isFinite(Number(g.target)) ? Number(g.target) : 0;
      g.includeAccounts = Array.isArray(g.includeAccounts) ? g.includeAccounts : [];
      g.includeCashAccounts = Array.isArray(g.includeCashAccounts) ? g.includeCashAccounts : [];
      g.includeClasses = Array.isArray(g.includeClasses) ? g.includeClasses : [];
      g.includeInstruments = Array.isArray(g.includeInstruments) ? g.includeInstruments : [];
    });
    // 目标方案：一套方案 = 目标% + 该方案自己的调仓明细（标的级目标金额、新建标的）
    s.plans = Array.isArray(s.plans) ? s.plans : [];
    s.plans = s.plans.filter(p => p && typeof p === 'object').map((p, pi) => {
      const src = (p.targets && typeof p.targets === 'object') ? p.targets : {};
      const targets = {};
      s.groups.forEach(g => {
        const v = Number(src[g.id]);
        if (Number.isFinite(v)) targets[g.id] = clamp(v, 0, 100);
      });
      const ops = {};
      if (p.ops && typeof p.ops === 'object') {
        Object.keys(p.ops).forEach(k => {
          const v = Number(p.ops[k]);
          if (Number.isFinite(v) && Math.abs(v) > 0.005) ops[k] = v;
        });
      }
      const amounts = {};
      if (p.amounts && typeof p.amounts === 'object') {
        Object.keys(p.amounts).forEach(k => {
          const v = Number(p.amounts[k]);
          if (Number.isFinite(v)) amounts[k] = v;
        });
      }
      const groupIds = new Set(s.groups.map(g => g.id));
      const fresh = (Array.isArray(p.fresh) ? p.fresh : [])
        .filter(f => f && typeof f === 'object' && groupIds.has(String(f.gid || '')))
        .map(f => ({
          gid: String(f.gid || ''),
          name: String(f.name || '').slice(0, 40),
          amount: Number(f.amount) || 0,
          rate: f.rate == null || f.rate === '' ? null : Number(f.rate)
        }))
        .filter(f => Math.abs(f.amount) > 0.005 || f.name);
      return {
        id: String(p.id || ('plan_' + pi)),
        name: String(p.name || ('方案 ' + (pi + 1))).slice(0, 20),
        targets, amounts, ops, fresh
      };
    });
    if (!s.plans.length) {
      const targets = {};
      s.groups.forEach(g => { targets[g.id] = clamp(Number(g.target) || 0, 0, 100); });
      s.plans = [{ id: 'plan_default', name: '默认方案', targets, ops: {}, fresh: [] }];
    }
    const planIds = new Set(s.plans.map(p => p.id));
    if (!planIds.has(s.activePlan)) s.activePlan = s.plans[0].id;
    // 旧版只有一套调仓明细，迁移到当时生效的方案上
    const legacyPlan = obj.rebalance.plans && obj.rebalance.plans[s.id];
    if (legacyPlan && typeof legacyPlan === 'object') {
      const ap = s.plans.find(p => p.id === s.activePlan) || s.plans[0];
      if (ap && !Object.keys(ap.ops).length && !ap.fresh.length) {
        if (legacyPlan.ops && typeof legacyPlan.ops === 'object') {
          Object.keys(legacyPlan.ops).forEach(k => {
            const v = Number(legacyPlan.ops[k]);
            if (Number.isFinite(v) && Math.abs(v) > 0.005) ap.ops[k] = v;
          });
        }
        const gids = new Set(s.groups.map(g => g.id));
        if (Array.isArray(legacyPlan.fresh)) {
          ap.fresh = legacyPlan.fresh
            .filter(f => f && gids.has(String(f.gid || '')))
            .map(f => ({ gid: String(f.gid), name: String(f.name || '').slice(0, 40), amount: Number(f.amount) || 0, rate: f.rate == null || f.rate === '' ? null : Number(f.rate) }))
            .filter(f => Math.abs(f.amount) > 0.005 || f.name);
        }
      }
    }
    s.groups.forEach(g => {
      const active = s.plans.find(p => p.id === s.activePlan);
      if (active && Number.isFinite(Number(active.targets[g.id]))) g.target = Number(active.targets[g.id]);
    });
  });
  const allInstruments = [];
  obj.accounts.forEach(a => (a.instruments || []).forEach(i => allInstruments.push(i)));
  obj.schemes.forEach(s => {
    (s.groups || []).forEach(g => {
      if (Array.isArray(g.includeClasses) && g.includeClasses.length) {
        const ids = allInstruments.filter(i => g.includeClasses.indexOf(i.cls) >= 0).map(i => i.id);
        g.includeInstruments = uniq((g.includeInstruments || []).concat(ids));
        g.includeClasses = [];
      }
    });
  });
  obj.meta = obj.meta || {};
  return true;
}

function readStoredState(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.version === SCHEMA && normalizeState(parsed)) return parsed;
  } catch (e) {}
  return null;
}
function loadState() {
  const userState = readStoredState(STORE_KEY);
  if (userState && !userState.isDemo) {
    state = userState;
    demoMode = false;
    ensureRates();
    return state;
  }
  // 旧版本把演示数据存在用户键中；迁移到独立的演示账本，不污染真实账本。
  if (userState && userState.isDemo) {
    state = userState;
    demoMode = true;
    try { localStorage.setItem(DEMO_STORE_KEY, JSON.stringify(state)); localStorage.removeItem(STORE_KEY); } catch (e) {}
    ensureRates();
    return state;
  }
  const demoState = readStoredState(DEMO_STORE_KEY);
  if (demoState && demoState.meta && demoState.meta.seedVersion === DEMO_SEED_VERSION) {
    state = demoState;
    demoMode = true;
    ensureRates();
    return state;
  }
  state = buildSeed();
  normalizeState(state);
  demoMode = true;
  saveState(true);
  return state;
}

function persistState(silent) {
  try {
    state.meta = state.meta || {};
    state.meta.lastUpdated = nowISO();
    localStorage.setItem(demoMode ? DEMO_STORE_KEY : STORE_KEY, JSON.stringify(state));
  } catch (e) {
    if (!silent) console.warn('保存失败', e);
  }
}
/* 账本数据变了：落盘并作废全部派生缓存 */
function saveState(silent) {
  persistState(silent);
  invalidate();
}
/* 只改了显示类设置（主题、隐藏金额）：落盘即可，派生数据没有任何变化，不要作废缓存 */
function saveSettings() {
  persistState();
}
function invalidate() {
  dataRev++;
  dataCache = {};
}
function ensureRates() {
  if (!state.rates) state.rates = {};
  Object.keys(CURRENCY_META).forEach(c => {
    if (!Number.isFinite(Number(state.rates[c])) || Number(state.rates[c]) <= 0) state.rates[c] = CURRENCY_META[c].defaultRate;
  });
}

/* ---------- lookup ---------- */
function accounts() { return state.accounts || []; }
function accountById(id) { return accounts().find(a => a.id === id); }
function customSchemes() { return state.schemes || []; }
function builtinSchemes() {
  const acctGroups = accounts().map((a, i) => ({
    id: '__auto_acc_' + a.id,
    name: a.name,
    color: autoGroupColor(i),
    target: 0,
    auto: true,
    includeAccounts: [a.id],
    includeCashAccounts: [],
    includeClasses: [],
    includeInstruments: []
  }));
  const instGroups = [];
  let instColorIndex = 0;
  accounts().forEach(a => {
    instGroups.push({
      id: '__auto_cash_' + a.id,
      name: a.name + ' · 可用现金',
      color: autoGroupColor(instColorIndex++),
      target: 0,
      auto: true,
      cashOnly: true,
      includeAccounts: [a.id],
      includeCashAccounts: [],
      includeClasses: [],
      includeInstruments: []
    });
    (a.instruments || []).forEach(inst => {
      instGroups.push({
        id: '__auto_inst_' + inst.id,
        name: inst.name,
        color: autoGroupColor(instColorIndex++),
        target: 0,
        auto: true,
        includeAccounts: [],
        includeCashAccounts: [],
        includeClasses: [],
        includeInstruments: [inst.id]
      });
    });
  });
  const acctTypeGroups = [];
  accountTypes().forEach((t, i) => {
    const list = accounts().filter(a => a.type === t.id);
    if (!list.length) return;
    acctTypeGroups.push({
      id: '__auto_accttype_' + t.id,
      name: t.name,
      color: t.color || autoGroupColor(i),
      target: 0, auto: true,
      includeAccounts: list.map(a => a.id),
      includeCashAccounts: [], includeClasses: [], includeInstruments: []
    });
  });
  const instTypeGroups = [{
    id: '__auto_insttype_cash',
    name: instrumentTypeName('cash'),
    color: instrumentTypeColor('cash'),
    target: 0, auto: true, cashOnly: true,
    includeAccounts: accounts().map(a => a.id),
    includeCashAccounts: [], includeClasses: [], includeInstruments: []
  }];
  const usedTypes = new Set();
  accounts().forEach(a => (a.instruments || []).forEach(i => usedTypes.add(i.cls)));
  instrumentTypes().filter(t => t.id !== 'cash').forEach((t, i) => {
    if (!usedTypes.has(t.id)) return;
    instTypeGroups.push({
      id: '__auto_insttype_' + t.id,
      name: t.name,
      color: t.color || autoGroupColor(i),
      target: 0, auto: true, typeFilter: t.id,
      includeAccounts: [], includeCashAccounts: [], includeClasses: [], includeInstruments: []
    });
  });
  return [
    { id: '__auto_account', name: '账户分组', desc: '按资金所在账户自动分组', builtin: true, type: 'account', groups: acctGroups },
    { id: '__auto_instrument', name: '标的分组', desc: '按具体持仓自动分组', builtin: true, type: 'instrument', groups: instGroups },
    { id: '__auto_account_type', name: '账户类型分组', desc: '按账户类型自动分组', builtin: true, type: 'accountType', groups: acctTypeGroups },
    { id: '__auto_instrument_type', name: '标的类型分组', desc: '按标的类型自动分组', builtin: true, type: 'instrumentType', groups: instTypeGroups }
  ];
}
function schemes() { return builtinSchemes().concat(state.schemes || []); }
function isBuiltinScheme(scheme) { return !!(scheme && scheme.builtin); }
function rebalanceConfig(schemeId) {
  if (!state.rebalance) state.rebalance = { schemes: {}, targets: {} };
  if (!state.rebalance.schemes) state.rebalance.schemes = {};
  if (!state.rebalance.targets) state.rebalance.targets = {};
  if (!state.rebalance.expectedRates) state.rebalance.expectedRates = {};
  return state.rebalance.schemes[schemeId] || {};
}
function rebalanceEnabled(scheme) {
  if (!scheme) return false;
  const cfg = rebalanceConfig(scheme.id);
  if (typeof cfg.enabled === 'boolean') return cfg.enabled;
  return !scheme.builtin;
}
function setRebalanceEnabled(schemeId, enabled) {
  if (!state.rebalance) state.rebalance = { schemes: {}, targets: {} };
  if (!state.rebalance.schemes) state.rebalance.schemes = {};
  state.rebalance.schemes[schemeId] = Object.assign({}, rebalanceConfig(schemeId), { enabled: !!enabled });
}
/* ---------- 目标方案（同一分组方式下的多套配比） ---------- */
function ensureSchemePlans(scheme) {
  if (!scheme) return [];
  if (!Array.isArray(scheme.plans)) scheme.plans = [];
  if (!scheme.plans.length) {
    const targets = {};
    (scheme.groups || []).forEach(g => { targets[g.id] = clamp(Number(g.target) || 0, 0, 100); });
    scheme.plans = [{ id: 'plan_default', name: '默认方案', targets }];
  }
  if (!scheme.plans.some(p => p.id === scheme.activePlan)) scheme.activePlan = scheme.plans[0].id;
  return scheme.plans;
}
function activeSchemePlan(scheme) {
  const list = ensureSchemePlans(scheme);
  return list.find(p => p.id === scheme.activePlan) || list[0];
}
function planTargetFor(plan, groupId) {
  if (!plan || !plan.targets) return 0;
  const v = Number(plan.targets[groupId]);
  return Number.isFinite(v) ? v : 0;
}
function syncSchemeGroupTargets(scheme) {
  if (!scheme || scheme.builtin) return;
  const plan = activeSchemePlan(scheme);
  (scheme.groups || []).forEach(g => { g.target = planTargetFor(plan, g.id); });
}
function setActiveSchemePlan(scheme, planId) {
  if (!scheme) return false;
  const list = ensureSchemePlans(scheme);
  if (!list.some(p => p.id === planId)) return false;
  scheme.activePlan = planId;
  syncSchemeGroupTargets(scheme);
  return true;
}
/* 方案按「标的级明细」算的年化：调整后金额 × 各标的年化 / 总金额
   和调仓试算表底部的「汇总」用同一套口径 */
function schemePlanIncome(schemeId, plan) {
  const scheme = schemeById(schemeId);
  if (!scheme || !plan) return null;
  const ops = plan.ops || {};
  const amts = plan.amounts || {};
  const fresh = plan.fresh || [];
  let income = 0, total = 0, unrated = 0;
  const covered = new Set();
  (scheme.groups || []).forEach(g => {
    groupComponents(schemeId, g.id).forEach(c => {
      const inst = c.instrument || null;
      const key = inst ? inst.id : 'cash_' + (c.account ? c.account.id : 'x');
      covered.add(key);
      const fx = fxToBase(c.currency || baseCurrency()) || 1;
      const base = Object.prototype.hasOwnProperty.call(amts, key)
        ? (Number(amts[key]) || 0)
        : ((Number(c.native) || 0) * fx + (Number(ops[key]) || 0));
      const rate = inst ? instrumentExpectedRate(inst) : accountExpectedRate(c.account);
      total += base;
      if (rate == null) { if (Math.abs(base) > 0.005) unrated += base; return; }
      income += base * rate / 100;
    });
    // 当前没份额、但方案里目标 > 0 的标的（要新建仓的）
    Object.keys(amts).forEach(key => {
      if (covered.has(key)) return;
      const inst = instrumentById(key);
      if (!inst || !groupMatches(g, accountById(inst.accountId) || {}, inst)) return;
      covered.add(key);
      const base = Number(amts[key]) || 0;
      total += base;
      const rate = instrumentExpectedRate(inst);
      if (rate == null) { if (Math.abs(base) > 0.005) unrated += base; return; }
      income += base * rate / 100;
    });
    fresh.filter(f => f.gid === g.id).forEach(f => {
      const amt = Number(f.amount) || 0;
      total += amt;
      if (f.rate == null || f.rate === '') { if (Math.abs(amt) > 0.005) unrated += amt; return; }
      income += amt * Number(f.rate) / 100;
    });
  });
  return { income, total, unrated, annual: total > 0 ? income / total * 100 : null };
}
function rebalanceTargetFor(scheme, group) {
  if (!scheme || !group) return 0;
  if (scheme.builtin) {
    const targets = (state.rebalance && state.rebalance.targets && state.rebalance.targets[scheme.id]) || {};
    return Number(targets[group.id]) || 0;
  }
  const plan = activeSchemePlan(scheme);
  if (plan && plan.targets && Object.prototype.hasOwnProperty.call(plan.targets, group.id)) {
    return planTargetFor(plan, group.id);
  }
  return Number(group.target) || 0;
}
function groupTargetValue(scheme, group) { return rebalanceTargetFor(scheme, group); }
/* 预期年化挂在标的（账户现金则为账户）上，分组年化由持仓加权算出，不再手填 */
function parseRateField(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string' && v.trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function instrumentExpectedRate(inst) { return inst ? parseRateField(inst.expectedRate) : null; }
function accountExpectedRate(acc) { return acc ? parseRateField(acc.expectedRate) : null; }
function componentExpectedRate(comp) {
  if (!comp) return null;
  return comp.type === 'cash' ? accountExpectedRate(comp.account) : instrumentExpectedRate(comp.instrument);
}
/* 未设年化的部分按 0 计入，但金额单独报出来，不静默吞掉 */
function groupExpectedStats(schemeId, groupId) {
  const comps = groupComponents(schemeId, groupId);
  let totalValue = 0, coveredValue = 0, coveredIncome = 0, missingValue = 0, missingCount = 0;
  let minRate = null, maxRate = null;
  const parts = comps.map(c => {
    const value = Number(c.value) || 0;
    const rate = componentExpectedRate(c);
    totalValue += value;
    if (rate == null) { missingCount += 1; missingValue += value; }
    else {
      coveredValue += value;
      coveredIncome += value * rate / 100;
      if (minRate == null || rate < minRate) minRate = rate;
      if (maxRate == null || rate > maxRate) maxRate = rate;
    }
    return { name: c.name, value, rate, kind: c.type === 'cash' ? '现金' : '标的' };
  }).sort((a, b) => b.value - a.value);
  return {
    totalValue, coveredValue, missingValue, missingCount,
    minRate, maxRate,
    income: coveredIncome,
    weighted: coveredValue > 0 ? coveredIncome / totalValue * 100 : null,
    parts
  };
}
function schemesForRebalance() {
  return schemes().filter(s => rebalanceEnabled(s));
}
function schemeById(id) { return schemes().find(s => s.id === id) || schemes()[0]; }
function groupById(schemeId, groupId) {
  const s = schemeById(schemeId);
  return s ? s.groups.find(g => g.id === groupId) : null;
}
function allInstruments() {
  const out = [];
  accounts().forEach(a => (a.instruments || []).forEach(i => out.push(Object.assign({}, i, { accountId: a.id, account: a }))));
  return out;
}
function normalizeFundQty(qty) {
  return Number(qty) || 0;
}
function instrumentById(id) {
  for (const a of accounts()) {
    const i = (a.instruments || []).find(x => x.id === id);
    if (i) return Object.assign({}, i, { accountId: a.id, account: a });
  }
  return null;
}
/* 需要就地改标的字段时用它：instrumentById 返回的是副本，写回去会丢 */
function liveInstrumentById(id) {
  for (const a of accounts()) {
    const i = (a.instruments || []).find(x => x.id === id);
    if (i) return i;
  }
  return null;
}
function instrumentsOf(account) { return (account && account.instruments) || []; }
function recordsSorted() {
  return (state.records || []).slice().sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    const ac = String(a.createdAt || '');
    const bc = String(b.createdAt || '');
    if (ac !== bc) return ac < bc ? -1 : 1;
    return String(a.id).localeCompare(String(b.id));
  });
}
function recordsForAccount(accountId) {
  return recordsSorted().filter(r => r.accountId === accountId);
}
function recordsForInstrument(instrumentId) {
  return recordsSorted().filter(r => r.instrumentId === instrumentId);
}
function priceList(id) { return state.prices[id] || []; }
/* 累计净值：只用于画收益曲线，绝不参与市值计算（市值必须是份额 × 单位净值） */
function accPriceList(id) { return (state.accPrices && state.accPrices[id]) || []; }
function setAccPriceSeries(id, rows) {
  if (!state.accPrices) state.accPrices = {};
  const list = (Array.isArray(rows) ? rows : []).filter(x => Array.isArray(x) && x[0] && Number(x[1]) > 0);
  if (list.length < 2) { delete state.accPrices[id]; return; }
  state.accPrices[id] = list;
}
function accPriceRange(id, days) {
  const list = accPriceList(id);
  if (!list.length) return [];
  if (!days) return list;
  const start = addDays(todayKey(), -days);
  const out = list.filter(([d]) => d >= start);
  const before = list.filter(([d]) => d < start).pop();
  if (before) out.unshift(before);
  return out;
}
function valuationPriceList(id) {
  const list = priceList(id);
  const inst = instrumentById(id);
  if (inst && inst.market && inst.market.historyLoaded) {
    const market = list.filter(p => p[2] === 'market');
    if (market.length > 2) return market;
  }
  return list;
}
function priceMap(id) {
  if (!dataCache.priceMaps) dataCache.priceMaps = {};
  if (dataCache.priceMaps[id]) return dataCache.priceMaps[id];
  const map = new Map();
  valuationPriceList(id).forEach(([d, p]) => map.set(d, p));
  dataCache.priceMaps[id] = map;
  return map;
}
function priceAt(id, date) {
  const list = valuationPriceList(id);
  if (!list.length) return 0;
  const map = priceMap(id);
  let d = date || todayKey();
  for (let i = 0; i < 8; i++) {
    if (map.has(d)) return map.get(d);
    if (d < list[0][0]) return list[0][1];
    if (d > list[list.length - 1][0]) return list[list.length - 1][1];
    d = addDays(d, -1);
  }
  let lo = 0, hi = list.length - 1, ans = list[0][1];
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid][0] <= date) { ans = list[mid][1]; lo = mid + 1; }
    else hi = mid - 1;
  }
  return ans;
}
function priceNow(id) { return priceAt(id, todayKey()); }
function previousPrice(id, date) { const d = date || todayKey(); return priceAt(id, addDays(d, -1)); }
function priceOnDateOffset(id, offset) { return priceAt(id, addDays(todayKey(), offset)); }
function fxMap(ccy) {
  if (!dataCache.fxMaps) dataCache.fxMaps = {};
  if (dataCache.fxMaps[ccy]) return dataCache.fxMaps[ccy];
  const map = new Map();
  (state.fxHistory[ccy] || []).forEach(([d, v]) => map.set(d, v));
  dataCache.fxMaps[ccy] = map;
  return map;
}
function fxAt(ccy, date) {
  if (!ccy || ccy === 'CNY') return 1;
  const rate = Number(state.rates[ccy]);
  const current = Number.isFinite(rate) && rate > 0 ? rate : currencyMeta(ccy).defaultRate;
  if (!date) return current;
  const today = todayKey();
  if (date >= today) return current;
  const list = state.fxHistory[ccy] || [];
  if (!list.length) return current;
  if (date <= list[0][0]) return list[0][1];
  if (date >= list[list.length - 1][0]) return list[list.length - 1][1];
  let lo = 0, hi = list.length - 1, ans = current;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid][0] <= date) { ans = list[mid][1]; lo = mid + 1; }
    else hi = mid - 1;
  }
  return ans;
}
function fxToBaseAt(ccy, date) {
  const base = baseCurrency();
  return fxAt(ccy, date) / (base === 'CNY' ? 1 : fxAt(base, date));
}
function recordFx(rec, ccy) {
  if (Number(rec.fxRate) > 0) return Number(rec.fxRate);
  return fxAt(ccy || 'CNY', rec.date);
}
function recordBase(rec, ccy) {
  return (Number(rec.amount) || 0) * fxToBase(ccy || 'CNY');
}
function accountCurrency(account) { return account ? account.currency : 'CNY'; }
function instrumentCurrency(inst) { return inst ? inst.currency : accountCurrency(inst && inst.account); }

/* ---------- record cash effects ---------- */
function crossRate(fromCcy, toCcy, date) {
  if (fromCcy === toCcy) return 1;
  const from = fxAt(fromCcy, date);
  const to = fxAt(toCcy, date);
  return to ? from / to : 1;
}
function recordCashDelta(rec, account) {
  if (!rec || !account) return 0;
  const inst = rec.instrumentId ? instrumentById(rec.instrumentId) : null;
  const fromCcy = inst ? inst.currency : account.currency;
  const toCcy = account.currency;
  const rate = rec.type === 'buy' || rec.type === 'sell' || rec.type === 'fee'
    ? crossRate(fromCcy, toCcy, rec.date)
    : 1;
  switch (rec.type) {
    case 'deposit': return Number(rec.amount) || 0;
    case 'withdraw': return -(Number(rec.amount) || 0);
    case 'buy': return -((Number(rec.amount) || 0) + (Number(rec.fee) || 0)) * rate;
    case 'sell': return ((Number(rec.amount) || 0) - (Number(rec.fee) || 0)) * rate;
    case 'dividend': return (Number(rec.amount) || 0) * (inst ? crossRate(inst.currency, account.currency, rec.date) : 1);
    case 'interest': return Number(rec.amount) || 0;
    case 'cashProfit': return Number(rec.amount) || 0;
    case 'fee': return -(Number(rec.amount) || 0);
    default: return 0;
  }
}
function accountCashNative(account) {
  let cash = 0;
  recordsForAccount(account.id).forEach(r => { cash += recordCashDelta(r, account); });
  return cash;
}
function accountCashBefore(accountId, date, excludeId) {
  const account = accountById(accountId);
  if (!account) return 0;
  let cash = 0;
  recordsForAccount(accountId).forEach(r => {
    if (r.id === excludeId || (date && r.date > date)) return;
    cash += recordCashDelta(r, account);
  });
  return round(cash, 2);
}

/* ---------- instrument metrics ---------- */
function computeInstrumentMetrics(instId) {
  if (!dataCache.metrics) dataCache.metrics = {};
  if (dataCache.metrics[instId]) return dataCache.metrics[instId];
  const found = instrumentById(instId);
  if (!found) return null;
  const inst = found;
  const recs = recordsForInstrument(instId).filter(r => r.type === 'buy' || r.type === 'sell' || r.type === 'dividend' || r.type === 'fee');
  let qty = 0, costNative = 0, costCNY = 0, realizedNative = 0, dividendsNative = 0, feeNative = 0;
  let totalBuyNative = 0, totalBuyCNY = 0, totalSellNative = 0, totalFeesNative = 0;
  let cashDividendNative = 0, shareDividendQty = 0, buyCount = 0, sellCount = 0;
  let firstDate = null, lastTradeDate = null;
  recs.forEach(rec => {
    const rate = recordFx(rec, inst.currency);
    const amount = Number(rec.amount) || (Number(rec.qty) * Number(rec.price)) || 0;
    const fee = Number(rec.fee) || 0;
    if (rec.type === 'buy') {
      const value = amount + fee;
      qty += Number(rec.qty) || 0;
      costNative += value;
      costCNY += value * rate;
      totalBuyNative += value;
      totalBuyCNY += value * rate;
      totalFeesNative += fee;
      buyCount += 1;
      if (!firstDate || rec.date < firstDate) firstDate = rec.date;
      if (!lastTradeDate || rec.date > lastTradeDate) lastTradeDate = rec.date;
    } else if (rec.type === 'sell') {
      const sellQty = Math.min(Number(rec.qty) || 0, qty);
      const avgCost = qty > 0 ? costNative / qty : 0;
      const avgRate = costNative > 0 ? costCNY / costNative : rate;
      const soldCost = avgCost * sellQty;
      realizedNative += (Number(rec.price) || 0) * sellQty - soldCost - fee;
      qty -= sellQty;
      costNative = Math.max(0, costNative - soldCost);
      costCNY = Math.max(0, costCNY - soldCost * avgRate);
      totalSellNative += amount - fee;
      totalFeesNative += fee;
      sellCount += 1;
      if (!lastTradeDate || rec.date > lastTradeDate) lastTradeDate = rec.date;
    } else if (rec.type === 'dividend') {
      dividendsNative += amount;
      cashDividendNative += amount;
      shareDividendQty += Number(rec.qty) || 0;
      qty += Number(rec.qty) || 0;
      if (!lastTradeDate || rec.date > lastTradeDate) lastTradeDate = rec.date;
    } else if (rec.type === 'fee') {
      feeNative += amount;
    }
  });
  const price = priceNow(instId);
  const prev = previousPrice(instId);
  const curFx = fxToBase(inst.currency);
  const avgFx = costNative > 0 && costCNY > 0 ? (costCNY / rateCNY(baseCurrency())) / costNative : curFx;
  const marketNative = qty * price;
  const marketBase = marketNative * curFx;
  const costBaseNow = costNative * curFx;
  const costBaseHist = costNative * avgFx;
  const pricePnlBase = (marketNative - costNative) * curFx;
  const fxPnlBase = costNative * (curFx - avgFx);
  const realizedBase = realizedNative * curFx;
  const dividendBase = dividendsNative * curFx;
  const feeBase = feeNative * curFx;
  const endingTotalBase = marketBase + dividendBase - feeBase;
  const endingTotalNative = marketNative + dividendsNative - feeNative;
  const baseProfit = realizedBase + pricePnlBase + dividendBase - feeBase;
  const fullProfit = baseProfit + fxPnlBase;
  const consider = state.settings.considerFx;
  const displayProfit = consider ? fullProfit : baseProfit;
  const totalInvestedBase = totalBuyCNY / rateCNY(baseCurrency());
  const returnPct = totalInvestedBase > 0 ? displayProfit / totalInvestedBase : 0;
  const instFx = fxToBase(inst.currency);
  const profitNativeInst = instFx > 0 ? displayProfit / instFx : displayProfit;
  const returnPctNative = totalBuyNative > 0 ? profitNativeInst / totalBuyNative : 0;
  const unrealizedNativeInst = instFx > 0 ? (pricePnlBase + (consider ? fxPnlBase : 0)) / instFx : pricePnlBase;
  const totalPnlNative = realizedNative + (marketNative - costNative) + dividendsNative - feeNative;
  const netInvestedNative = totalBuyNative - totalSellNative - cashDividendNative;
  const dilutedCost = qty > 0 ? netInvestedNative / qty : 0;
  const holdingDays = firstDate ? Math.max(0, daysBetween(firstDate)) : 0;
  const annualizedNative = holdingDays > 0 && returnPctNative > -1
    ? Math.pow(1 + returnPctNative, 365 / holdingDays) - 1
    : null;
  const floatingReturnPct = costNative > 0 ? unrealizedNativeInst / costNative : null;
  const soldCostNative = Math.max(0, totalBuyNative - costNative);
  const realizedReturnPct = soldCostNative > 0 ? realizedNative / soldCostNative : null;
  const prevFxBase = fxToBaseAt(inst.currency, addDays(todayKey(), -1));
  const dayPnl = consider ? qty * (price * curFx - prev * prevFxBase) : (price - prev) * qty * curFx;
  const dayPnlNative = instFx > 0 ? dayPnl / instFx : dayPnl;
  const dayPct = prev ? (price - prev) / prev : 0;
  const out = {
    inst, account: found.account, accountId: found.accountId,
    qty, price, prevPrice: prev, avgCost: qty > 0 ? costNative / qty : 0,
    costNative, costBase: costBaseNow, costBaseHist, marketNative, marketBase,
    marketValue: marketBase, value: marketBase,
    realizedNative, realized: realizedBase, realizedBase,
    dividendsNative, dividendBase, incomeBase: dividendBase,
    pricePnl: pricePnlBase, fxPnl: fxPnlBase,
    endingTotalBase, endingTotalNative, baseProfit, fullProfit, profit: displayProfit, displayProfit,
    unrealized: pricePnlBase + (consider ? fxPnlBase : 0),
    totalPnlNative, returnPct, profitNativeInst, returnPctNative, unrealizedNativeInst, dayPnlNative, instFx,
    totalBuyNative, totalBuyBase: totalInvestedBase, totalSellNative,
    totalFeesNative, feeNative, cashDividendNative, shareDividendQty, buyCount, sellCount,
    netInvestedNative, dilutedCost, annualizedNative, floatingReturnPct, realizedReturnPct, soldCostNative,
    dayPnl, dayPct,
    firstDate, lastTradeDate,
    holdingDays,
    curFx, avgFx
  };
  dataCache.metrics[instId] = out;
  return out;
}

function instrumentListMetrics(account) {
  return instrumentsOf(account).map(i => computeInstrumentMetrics(i.id)).filter(Boolean);
}

function instrumentProfitSeries(im, periodOverride) {
  const inst = im.inst;
  const period = periodOverride == null
    ? Number(ui && ui.instrumentPeriod == null ? 365 : ui.instrumentPeriod)
    : Number(periodOverride) || 0;
  const list = priceSeriesRange(inst.id, period || 0);
  if (!list.length) return [];
  const recs = recordsForInstrument(inst.id)
    .filter(r => r.type === 'buy' || r.type === 'sell' || r.type === 'dividend' || r.type === 'fee')
    .slice()
    .sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  let ri = 0, qty = 0, costNative = 0, realizedNative = 0, dividendsNative = 0, feeNative = 0;
  const applyTo = date => {
    while (ri < recs.length && recs[ri].date <= date) {
      const rec = recs[ri++];
      const amount = Number(rec.amount) || (Number(rec.qty) * Number(rec.price)) || 0;
      const fee = Number(rec.fee) || 0;
      if (rec.type === 'buy') {
        qty += Number(rec.qty) || 0;
        costNative += amount + fee;
      } else if (rec.type === 'sell') {
        const sellQty = Math.min(Number(rec.qty) || 0, qty);
        const avgCost = qty > 0 ? costNative / qty : 0;
        const soldCost = avgCost * sellQty;
        realizedNative += (Number(rec.price) || 0) * sellQty - soldCost - fee;
        qty -= sellQty;
        costNative = Math.max(0, costNative - soldCost);
      } else if (rec.type === 'dividend') {
        dividendsNative += amount;
        qty += Number(rec.qty) || 0;
      } else if (rec.type === 'fee') {
        feeNative += amount;
      }
    }
  };
  const out = [];
  list.forEach(([date, price]) => {
    applyTo(date);
    const marketNative = qty * Number(price);
    out.push({ date, value: realizedNative + (marketNative - costNative) + dividendsNative - feeNative });
  });
  if (inst.market && out.length && out[out.length - 1].date < todayKey() && (!period || todayKey() >= addDays(todayKey(), -period))) {
    applyTo(todayKey());
    const marketNative = qty * priceNow(inst.id);
    out.push({ date: todayKey(), value: realizedNative + (marketNative - costNative) + dividendsNative - feeNative });
  }
  if (out.length) out[out.length - 1].value = im.profitNativeInst;
  return out;
}


/* ---------- cash income ---------- */
function accountIncome(account) {
  let income = 0, fees = 0;
  recordsForAccount(account.id).forEach(r => {
    const inst = r.instrumentId ? instrumentById(r.instrumentId) : null;
    const ccy = inst ? inst.currency : account.currency;
    const rate = fxToBase(ccy);
    if (r.type === 'dividend' || r.type === 'interest' || r.type === 'cashProfit') income += (Number(r.amount) || 0) * rate;
    if (r.type === 'fee') fees += (Number(r.amount) || 0) * rate;
  });
  return { income, fees };
}

function accountNetDeposits(account) {
  let net = 0, deposits = 0, withdrawals = 0;
  recordsForAccount(account.id).forEach(r => {
    if (r.type === 'deposit' || r.type === 'withdraw') {
      const v = recordBase(r, account.currency);
      if (r.type === 'deposit') { deposits += v; net += v; }
      else { withdrawals += v; net -= v; }
      return;
    }
  });
  return { net, deposits, withdrawals };
}

function accountNetDepositsNative(account) {
  let net = 0, deposits = 0, withdrawals = 0;
  recordsForAccount(account.id).forEach(r => {
    if (r.type === 'deposit' || r.type === 'withdraw') {
      const v = Number(r.amount) || 0;
      if (r.type === 'deposit') { deposits += v; net += v; }
      else { withdrawals += v; net -= v; }
      return;
    }
  });
  return { net, deposits, withdrawals };
}

/* ---------- account metrics ---------- */
function computeAccountMetrics(accountId) {
  if (!dataCache.accounts) dataCache.accounts = {};
  if (dataCache.accounts[accountId]) return dataCache.accounts[accountId];
  const account = accountById(accountId);
  if (!account) return null;
  const cashNative = accountCashNative(account);
  const cashBase = cashNative * fxToBase(account.currency);
  const insts = instrumentListMetrics(account);
  const holdingsBase = sum(insts, x => x.marketBase);
  const marketBase = cashBase + holdingsBase;
  const deposits = accountNetDeposits(account);
  const income = accountIncome(account);
  const realizedBase = sum(insts, x => x.realizedBase) + income.income - income.fees;
  const floatBase = sum(insts, x => x.pricePnl);
  const dividendBase = sum(insts, x => x.dividendBase);
  const fullProfit = marketBase - deposits.net;
  const baseProfit = realizedBase + floatBase;
  const fxPnl = fullProfit - baseProfit;
  const consider = state.settings.considerFx;
  const profit = consider ? fullProfit : baseProfit;
  const unrealized = profit - realizedBase;
  const accountFx = fxToBase(account.currency);
  const marketNative = accountFx > 0 ? marketBase / accountFx : marketBase;
  const holdingsNative = accountFx > 0 ? holdingsBase / accountFx : holdingsBase;
  const depositsNative = accountNetDepositsNative(account);
  const profitNative = accountFx > 0 ? profit / accountFx : profit;
  const realizedNativeAccount = accountFx > 0 ? realizedBase / accountFx : realizedBase;
  const unrealizedNative = profitNative - realizedNativeAccount;
  const costNative = sum(insts, x => x.costNative);
  const netInvestedNative = sum(insts.filter(x => x.qty > 0.000001), x => x.netInvestedNative);
  const costBasis = costNative * accountFx;
  const incomeNative = accountFx > 0 ? income.income / accountFx : income.income;
  const otherFeesNative = accountFx > 0 ? income.fees / accountFx : income.fees;
  const tradeFeesNative = sum(insts, x => x.totalFeesNative);
  const totalFeesNative = tradeFeesNative + otherFeesNative;
  const tradingRealizedNative = realizedNativeAccount - incomeNative + otherFeesNative;
  const holdingsReturnPct = costNative > 0 ? unrealizedNative / costNative : null;
  const cashRatio = marketNative > 0 ? cashNative / marketNative : 0;
  const holdingsRatio = marketNative > 0 ? holdingsNative / marketNative : 0;
  const firstRecord = recordsForAccount(accountId)[0];
  const recordDays = firstRecord && firstRecord.date ? Math.max(0, daysBetween(firstRecord.date)) : 0;
  const out = {
    account, accountId,
    cashNative, cashBase, holdingsBase, holdingsNative, marketNative, marketBase, value: marketBase,
    netDeposits: deposits.net, deposits: deposits.deposits, withdrawals: deposits.withdrawals,
    netDepositsNative: depositsNative.net, depositsNative: depositsNative.deposits, withdrawalsNative: depositsNative.withdrawals,
    profitNative, returnPctNative: depositsNative.net > 0 ? profitNative / depositsNative.net : null,
    realizedNativeAccount, unrealizedNative,
    realizedBase, realized: realizedBase,
    floatBase, floatPnl: floatBase,
    fxPnl, profit, unrealized, unrealizedPnl: unrealized,
    profitPct: deposits.net > 0 ? profit / deposits.net : null,
    fullProfit, baseProfit,
    incomeBase: income.income, feesBase: income.fees,
    incomeNative, otherFeesNative, tradeFeesNative, totalFeesNative,
    tradingRealizedNative, costNative, netInvestedNative, costBasis, cashRatio, holdingsRatio, holdingsReturnPct, recordDays,
    fxPnlNative: accountFx > 0 ? fxPnl / accountFx : fxPnl,
    instruments: insts,
    positions: insts.filter(x => x.qty > 0.0000001).length,
    recordCount: recordsForAccount(accountId).length,
    firstDate: (recordsForAccount(accountId)[0] || {}).date || null
  };
  dataCache.accounts[accountId] = out;
  return out;
}

function allAccountMetrics() { return accounts().map(a => computeAccountMetrics(a.id)).filter(Boolean); }
function portfolioSummary() {
  if (dataCache.portfolio) return dataCache.portfolio;
  const list = allAccountMetrics();
  const totalMarket = sum(list, x => x.marketBase);
  const cash = sum(list, x => x.cashBase);
  const holdings = sum(list, x => x.holdingsBase);
  const netDeposits = sum(list, x => x.netDeposits);
  const realized = sum(list, x => x.realizedBase);
  const floatPnl = sum(list, x => x.floatBase);
  const fxPnl = sum(list, x => x.fxPnl);
  const profit = sum(list, x => x.profit);
  const out = {
    accounts: list,
    totalMarket, total: totalMarket, cash, holdings,
    netDeposits, realized, floatPnl, fxPnl, profit,
    unrealized: profit - realized,
    returnPct: netDeposits > 0 ? profit / netDeposits : null,
    positions: sum(list, x => x.positions)
  };
  dataCache.portfolio = out;
  return out;
}

/* ---------- schemes / membership ---------- */
function groupMatches(group, account, inst) {
  if (!group) return false;
  if (group.typeFilter) return !!inst && inst.cls === group.typeFilter;
  if (inst) {
    if (group.cashOnly) return false;
    if ((group.includeInstruments || []).indexOf(inst.id) >= 0) return true;
    if ((group.includeAccounts || []).indexOf(account.id) >= 0) return true;
    return false;
  }
  if (group.cashOnly) return (group.includeAccounts || []).indexOf(account.id) >= 0;
  if ((group.includeAccounts || []).indexOf(account.id) >= 0) return true;
  if ((group.includeCashAccounts || []).indexOf(account.id) >= 0) return true;
  return false;
}
function resolveGroupId(scheme, account, inst) {
  if (!scheme) return null;
  for (const g of scheme.groups) {
    if (groupMatches(g, account, inst)) return g.id;
  }
  return null;
}
function groupTarget(g) { return Number(g.target) || 0; }
function schemeTargetTotal(scheme) { return sum(scheme ? scheme.groups : [], g => rebalanceTargetFor(scheme, g)); }
function normalizeTargets(scheme) {
  const total = schemeTargetTotal(scheme);
  return (scheme ? scheme.groups : []).map(g => ({
    group: g,
    raw: rebalanceTargetFor(scheme, g),
    normalized: total > 0 ? rebalanceTargetFor(scheme, g) / total : 0
  }));
}


/* ---------- daily analytics ---------- */
function dailyStartDate() {
  let earliest = addDays(todayKey(), -520);
  (state.records || []).forEach(r => { if (r.date < earliest) earliest = r.date; });
  return addDays(earliest, -1);
}

function buildDailyAnalytics() {
  const consider = state.settings.considerFx;
  const base = baseCurrency();
  const key = 'daily|' + dataRev + '|' + consider + '|' + base;
  if (dataCache.daily && dataCache.dailyKey === key) return dataCache.daily;
  const start = dailyStartDate();
  const days = Math.max(2, daysBetween(start, todayKey()) + 1);
  const dates = [];
  for (let i = 0; i < days; i++) dates.push(addDays(start, i));
  const N = dates.length;
  const indexMap = new Map();
  dates.forEach((d, i) => indexMap.set(d, i));
  const baseRate = rateCNY(base);

  const recordsByDate = {};
  recordsSorted().forEach(r => {
    if (!indexMap.has(r.date)) return;
    if (!recordsByDate[r.date]) recordsByDate[r.date] = [];
    recordsByDate[r.date].push(r);
  });

  // 每日盈亏 = 累计收益曲线的日间差，保证与账户/标的的累计收益完全对齐
  const diffOf = arr => {
    const out = new Array(arr.length).fill(0);
    if (!arr.length) return out;
    out[0] = arr[0];
    for (let i = 1; i < arr.length; i++) out[i] = arr[i] - arr[i - 1];
    return out;
  };

  const components = [];
  const byAccount = new Map();
  const byInstrument = new Map();
  const totalValues = new Array(N).fill(0);
  const totalPnls = new Array(N).fill(0);

  accounts().forEach(account => {
    const accRecs = recordsForAccount(account.id);
    const accFx = fxToBase(account.currency);
    const cashNative = new Array(N).fill(0);
    const depositsBase = new Array(N).fill(0);
    const incomeBase = new Array(N).fill(0);
    const feesBase = new Array(N).fill(0);
    let cash = 0, dep = 0, inc = 0, feeAcc = 0;
    for (let i = 0; i < N; i++) {
      const d = dates[i];
      (recordsByDate[d] || []).forEach(r => {
        if (r.accountId !== account.id) return;
        cash += recordCashDelta(r, account);
        const inst = r.instrumentId ? instrumentById(r.instrumentId) : null;
        const ccy = inst ? inst.currency : account.currency;
        const rate = fxToBase(ccy);
        if (r.type === 'deposit') dep += (Number(r.amount) || 0) * accFx;
        else if (r.type === 'withdraw') dep -= (Number(r.amount) || 0) * accFx;
        if (r.type === 'dividend' || r.type === 'interest' || r.type === 'cashProfit') inc += (Number(r.amount) || 0) * rate;
        if (r.type === 'fee') feeAcc += (Number(r.amount) || 0) * rate;
      });
      cashNative[i] = cash;
      depositsBase[i] = dep;
      incomeBase[i] = inc;
      feesBase[i] = feeAcc;
    }

    const instComps = [];
    const marketBase = new Array(N).fill(0);
    // 累计：各标的已实现盈亏 + 浮动盈亏（不含分红与标的费用，账户口径按分红/费用单独计）
    const instTradingProfit = new Array(N).fill(0);
    const instProfitSum = new Array(N).fill(0);

    instrumentsOf(account).forEach(inst => {
      const recs = accRecs.filter(r => r.instrumentId === inst.id &&
        (r.type === 'buy' || r.type === 'sell' || r.type === 'dividend' || r.type === 'fee'));
      const events = {};
      recs.forEach(r => {
        if (!events[r.date]) events[r.date] = [];
        events[r.date].push(r);
      });
      let qty = 0, cost = 0, costCNY = 0, realized = 0, div = 0, feeInst = 0;
      const vals = new Array(N).fill(0);
      const nativeVals = new Array(N).fill(0);
      const profitBase = new Array(N).fill(0);
      const profitNative = new Array(N).fill(0);
      for (let i = 0; i < N; i++) {
        const d = dates[i];
        (events[d] || []).forEach(r => {
          const amount = Number(r.amount) || (Number(r.qty) * Number(r.price)) || 0;
          const f = Number(r.fee) || 0;
          const rate = recordFx(r, inst.currency);
          if (r.type === 'buy') {
            const v = amount + f;
            qty += Number(r.qty) || 0;
            cost += v;
            costCNY += v * rate;
          } else if (r.type === 'sell') {
            const sellQty = Math.min(Number(r.qty) || 0, qty);
            const avgCost = qty > 0 ? cost / qty : 0;
            const avgRate = cost > 0 ? costCNY / cost : rate;
            const soldCost = avgCost * sellQty;
            realized += (Number(r.price) || 0) * sellQty - soldCost - f;
            qty -= sellQty;
            cost = Math.max(0, cost - soldCost);
            costCNY = Math.max(0, costCNY - soldCost * avgRate);
          } else if (r.type === 'dividend') {
            div += amount;
            qty += Number(r.qty) || 0;
          } else if (r.type === 'fee') {
            feeInst += amount;
          }
        });
        const p = priceAt(inst.id, d);
        const fx = fxToBase(inst.currency);
        const mkt = qty * p;
        const baseProfit = (realized + (mkt - cost) + div - feeInst) * fx;
        const fullProfit = baseProfit + cost * fx - costCNY / baseRate;
        vals[i] = mkt * fx;
        nativeVals[i] = mkt * crossRate(inst.currency, account.currency, d);
        profitBase[i] = consider ? fullProfit : baseProfit;
        profitNative[i] = accFx > 0 ? profitBase[i] / accFx : profitBase[i];
        instTradingProfit[i] += (realized + (mkt - cost)) * fx;
        instProfitSum[i] += profitBase[i];
        marketBase[i] += vals[i];
      }
      const im = computeInstrumentMetrics(inst.id);
      if (im) {
        profitBase[N - 1] = im.profit;
        profitNative[N - 1] = accFx > 0 ? im.profit / accFx : im.profit;
      }
      const pnls = diffOf(profitBase);
      const nativePnls = diffOf(profitNative);
      const comp = {
        accountId: account.id, instrumentId: inst.id, kind: 'instrument', inst, account,
        values: vals, pnls, nativeValues: nativeVals, nativePnls
      };
      components.push(comp);
      instComps.push(comp);
      byInstrument.set(inst.id, { inst, account, values: vals, pnls, nativeValues: nativeVals, nativePnls, dates });
    });

    const accountProfit = new Array(N).fill(0);
    const accountProfitNative = new Array(N).fill(0);
    for (let i = 0; i < N; i++) {
      const baseProfit = instTradingProfit[i] + incomeBase[i] - feesBase[i];
      const fullProfit = cashNative[i] * accFx + marketBase[i] - depositsBase[i];
      const v = consider ? fullProfit : baseProfit;
      accountProfit[i] = v;
      accountProfitNative[i] = accFx > 0 ? v / accFx : v;
    }
    const am = computeAccountMetrics(account.id);
    if (am) {
      accountProfit[N - 1] = am.profit;
      accountProfitNative[N - 1] = am.profitNative;
    }
    const accPnl = diffOf(accountProfit);
    const accNativePnl = diffOf(accountProfitNative);
    const cashProfit = accountProfit.map((v, i) => v - instProfitSum[i]);
    const cashPnl = diffOf(cashProfit);

    const cashValues = cashNative.map(v => v * accFx);
    const cashNativeValues = cashNative.slice();
    const cashNativePnls = cashPnl.map(v => accFx > 0 ? v / accFx : v);
    const accVals = new Array(N).fill(0);
    const nativeValues = new Array(N).fill(0);
    for (let i = 0; i < N; i++) {
      accVals[i] = cashValues[i] + marketBase[i];
      nativeValues[i] = accFx > 0 ? accVals[i] / accFx : accVals[i];
      totalValues[i] += accVals[i];
      totalPnls[i] += accPnl[i];
    }

    const cashComp = {
      accountId: account.id, instrumentId: null, kind: 'cash', account,
      values: cashValues, pnls: cashPnl, nativeValues: cashNativeValues, nativePnls: cashNativePnls
    };
    components.push(cashComp);

    byAccount.set(account.id, {
      account, values: accVals, pnls: accPnl, nativeValues, nativePnls: accNativePnl,
      cashValues, cashPnls: cashPnl, instruments: instComps, dates
    });
  });

  const daily = {
    dates, indexMap, n: N, components, byAccount, byInstrument,
    total: { values: totalValues, pnls: totalPnls, dates },
    consider, base
  };
  dataCache.daily = daily;
  dataCache.dailyKey = key;
  return daily;
}

/* ---------- group time series ---------- */
function groupDailySeries(schemeId) {
  const daily = buildDailyAnalytics();
  const key = 'groups|' + dataRev + '|' + schemeId + '|' + state.settings.considerFx + '|' + baseCurrency();
  if (dataCache.groupKey === key && dataCache.groups) return dataCache.groups;
  const scheme = schemeById(schemeId) || schemes()[0];
  if (!scheme) return { scheme: null, groups: [], ungrouped: null, total: daily.total, dates: daily.dates };
  const N = daily.n;
  const map = new Map();
  scheme.groups.forEach(g => {
    map.set(g.id, {
      id: g.id, name: g.name, color: g.color, target: groupTargetValue(scheme, g), group: g,
      values: new Array(N).fill(0), pnls: new Array(N).fill(0)
    });
  });
  let un = null;
  daily.components.forEach(comp => {
    const account = comp.account;
    const inst = comp.inst || null;
    const gid = resolveGroupId(scheme, account, inst);
    let target;
    if (gid && map.has(gid)) target = map.get(gid);
    else {
      if (!un) un = { id: '__ungrouped', name: '未分组', color: '#6b7280', target: 0, values: new Array(N).fill(0), pnls: new Array(N).fill(0) };
      target = un;
    }
    for (let i = 0; i < N; i++) {
      target.values[i] += comp.values[i];
      target.pnls[i] += comp.pnls[i];
    }
  });
  const groups = Array.from(map.values());
  if (un) groups.push(un);
  const out = { scheme, groups, ungrouped: un, total: daily.total, dates: daily.dates, n: N };
  dataCache.groups = out;
  dataCache.groupKey = key;
  return out;
}

/* ---------- period stats ---------- */
function sliceSeries(series, startDate, endDate) {
  const daily = buildDailyAnalytics();
  const dates = series.dates || daily.dates;
  const vals = series.values;
  const pnls = series.pnls;
  let startIdx = 0, endIdx = dates.length - 1;
  if (startDate) {
    startIdx = dates.findIndex(d => d >= startDate);
    if (startIdx < 0) startIdx = dates.length - 1;
  }
  if (endDate) {
    for (let i = dates.length - 1; i >= 0; i--) { if (dates[i] <= endDate) { endIdx = i; break; } }
  }
  if (endIdx < startIdx) endIdx = startIdx;
  const outDates = dates.slice(startIdx, endIdx + 1);
  const outVals = vals.slice(startIdx, endIdx + 1);
  const outPnls = pnls.slice(startIdx, endIdx + 1);
  return { dates: outDates, values: outVals, pnls: outPnls, startIdx, endIdx, allDates: dates };
}

function periodStats(series, startDate, endDate) {
  const s = sliceSeries(series, startDate, endDate);
  const all = series.values;
  const startIdx = s.startIdx;
  const prevVal = startIdx > 0 ? all[startIdx - 1] : 0;
  const firstVal = s.values[0] || 0;
  const endVal = s.values[s.values.length - 1] || 0;
  const pnl = sum(s.pnls);
  const baseVal = prevVal > 0 ? prevVal : firstVal;
  const returnPct = baseVal > 0 ? pnl / baseVal : (endVal - pnl > 0 ? pnl / (endVal - pnl) : 0);
  let pos = 0, neg = 0, best = null, worst = null;
  s.pnls.forEach((p, i) => {
    if (p > 0.0001) pos++;
    if (p < -0.0001) neg++;
    if (!best || p > best.pnl) best = { pnl: p, date: s.dates[i] };
    if (!worst || p < worst.pnl) worst = { pnl: p, date: s.dates[i] };
  });
  return {
    startDate: s.dates[0], endDate: s.dates[s.dates.length - 1],
    pnl, returnPct, startValue: baseVal, endValue: endVal,
    positiveDays: pos, negativeDays: neg, best, worst,
    days: s.dates.length, series: s
  };
}

/* 曲线/统计的统一起点：先按回看天数算出窗口起点，再跳过账户或标的"还没出生"的空日子。
   账户和标的通常晚于账本起点才建立，不跳过的话，金额曲线会把开户前的空档画成多年平线，
   收益率也会被摊到整条全局时间轴上（例如两年的利息摊进 7.9 年）。
   金额曲线、收益率曲线、账户资产曲线全部走这一处，不要再各写各的。 */
function seriesStartIndex(values, lookbackDays) {
  const n = values.length;
  if (n < 2) return 0;
  const span = lookbackDays ? Math.min(lookbackDays, n - 1) : n - 1;
  let start = Math.max(1, n - 1 - span);
  while (start < n - 1 && !(values[start - 1] > 0)) start++;
  return start;
}

function twrStats(series, days) {
  const daily = buildDailyAnalytics();
  const n = series.values.length;
  const start = seriesStartIndex(series.values, days);
  let cum = 1;
  let peak = 1;
  let maxDd = 0;
  let pos = 0;
  const points = [];
  for (let i = start; i < n; i++) {
    const prev = series.values[i - 1];
    const r = prev > 0 ? (series.pnls[i] || 0) / prev : 0;
    cum *= (1 + r);
    if (r > 0.000001) pos++;
    if (cum > peak) peak = cum;
    const dd = peak > 0 ? cum / peak - 1 : 0;
    if (dd < maxDd) maxDd = dd;
    points.push({ date: daily.dates[i], value: cum - 1, daily: r });
  }
  const totalReturn = cum - 1;
  const d = Math.max(1, n - start);
  const annualized = Math.pow(Math.max(0.0001, 1 + totalReturn), 365 / d) - 1;
  return { points, totalReturn, annualized, maxDrawdown: maxDd, positiveRate: points.length ? pos / points.length : 0, days: d };
}

function accountSeries(accountId, days) {
  const daily = buildDailyAnalytics();
  const a = daily.byAccount.get(accountId);
  if (!a) return null;
  return Object.assign({}, a, {
    baseValues: a.values,
    basePnls: a.pnls,
    values: a.nativeValues || a.values,
    pnls: a.nativePnls || a.pnls
  });
}

/* ---------- current group breakdown ---------- */
function groupBreakdown(schemeId) {
  const daily = buildDailyAnalytics();
  const gs = groupDailySeries(schemeId);
  const last = daily.n - 1;
  const total = Math.max(0, sum(gs.groups, g => g.values[last]));
  const targetTotal = schemeTargetTotal(gs.scheme);
  const norm = targetTotal > 0 ? targetTotal : 100;
  const items = gs.groups.map(g => {
    const value = Math.max(0, g.values[last] || 0);
    const pct = total > 0 ? value / total : 0;
    const targetRaw = g.id === '__ungrouped' ? 0 : rebalanceTargetFor(gs.scheme, g);
    const normalizedTarget = g.id === '__ungrouped' ? 0 : (targetRaw / norm) * 100;
    const targetValue = total * normalizedTarget / 100;
    const delta = targetValue - value;
    const drift = pct * 100 - normalizedTarget;
    return {
      id: g.id, name: g.name, color: g.color, group: g.group || g, target: targetRaw,
      normalizedTarget, targetValue, value, pct, delta, drift,
      values: g.values, pnls: g.pnls
    };
  });
  const consider = state.settings.considerFx;
  const tolerance = Number(state.settings.tolerance) || 0;
  items.forEach(it => {
    if (it.id === '__ungrouped') { it.status = 'unassigned'; return; }
    if (gs.scheme && gs.scheme.builtin && !rebalanceEnabled(gs.scheme)) { it.status = 'auto'; return; }
    it.status = it.drift > tolerance ? 'high' : it.drift < -tolerance ? 'low' : 'ok';
  });
  return { scheme: gs.scheme, items, total, tolerance, targetTotal, dates: daily.dates, ungrouped: items.find(x => x.id === '__ungrouped') || null };
}

function groupPeriodSummary(schemeId, days) {
  const gs = groupDailySeries(schemeId);
  const n = gs.n;
  const lookback = days || 365;
  const startIdx = Math.max(1, n - 1 - lookback);
  return gs.groups.map(g => {
    const pnl = sum(g.pnls.slice(startIdx, n));
    const startVal = g.values[startIdx - 1] || 0;
    return { group: g, pnl, returnPct: startVal > 0 ? pnl / startVal : 0 };
  });
}

/* ---------- flow / waterfall ---------- */
function flowPeriodLabel(periodKey) {
  return periodKey === 'all' ? '记账以来' : periodKey + '年';
}
function flowPeriodBounds(periodKey) {
  if (!periodKey || periodKey === 'all') return { start: null, end: todayKey(), label: '记账以来' };
  const year = String(periodKey).slice(0, 4);
  let end = year + '-12-31';
  if (end > todayKey()) end = todayKey();
  return { start: year + '-01-01', end: end, label: year + '年' };
}
function flowPeriods(scope, id) {
  const values = new Set(['all']);
  const recs = scope === 'account' ? recordsForAccount(id) : recordsForInstrument(id);
  recs.forEach(r => { if (r.date) values.add(String(r.date).slice(0, 4)); });
  if (recs.length) values.add(todayKey().slice(0, 4));
  return Array.from(values).sort((a, b) => a === 'all' ? -1 : b === 'all' ? 1 : Number(b) - Number(a));
}
function flowPeriodKey(scope, id) {
  const map = scope === 'account' ? (ui.flowAccountPeriod || {}) : (ui.flowInstrumentPeriod || {});
  const key = map[id];
  return flowPeriods(scope, id).indexOf(key) >= 0 ? key : 'all';
}
function flowValueAt(series, date) {
  if (!series) return 0;
  const daily = buildDailyAnalytics();
  let idx = daily.indexMap.get(date);
  if (idx == null) {
    for (let i = daily.dates.length - 1; i >= 0; i--) {
      if (daily.dates[i] <= date) { idx = i; break; }
    }
  }
  return idx == null ? 0 : (series.values[idx] || 0);
}
function flowRecordBase(rec, ccy, mode) {
  const amount = Number(rec.amount) || 0;
  const fee = Number(rec.fee) || 0;
  const rate = recordFx(rec, ccy) / rateCNY(baseCurrency());
  if (mode === 'buy') return (amount + fee) * rate;
  if (mode === 'sell') return (amount - fee) * rate;
  if (mode === 'income') return amount * rate;
  return amount * rate;
}
function flowInPeriod(rec, bounds) {
  if (!rec || !rec.date) return false;
  if (bounds.start && rec.date < bounds.start) return false;
  if (bounds.end && rec.date > bounds.end) return false;
  return true;
}
function accountFlow(accountId, periodKey) {
  const account = accountById(accountId);
  if (!account) return null;
  const key = periodKey || 'all';
  const bounds = flowPeriodBounds(key);
  const daily = buildDailyAnalytics();
  const rawSeries = daily.byAccount.get(accountId);
  const series = rawSeries ? Object.assign({}, rawSeries, {
    values: rawSeries.nativeValues || rawSeries.values,
    pnls: rawSeries.nativePnls || rawSeries.pnls
  }) : null;
  const recs = recordsForAccount(accountId);
  let beginning = bounds.start ? flowValueAt(series, addDays(bounds.start, -1)) : 0;
  const ending = flowValueAt(series, bounds.end);
  let inAmt = 0, outAmt = 0;
  recs.forEach(r => {
    if (!flowInPeriod(r, bounds)) return;
    if (r.type === 'deposit') inAmt += Number(r.amount) || 0;
    else if (r.type === 'withdraw') outAmt += Number(r.amount) || 0;
  });
  const net = inAmt - outAmt;
  const profit = ending - beginning - net;
  return {
    scope: 'account', periodKey: key, periodLabel: bounds.label, currency: account.currency,
    beginning, in: inAmt, out: outAmt, net, profit, ending,
    label: bounds.label
  };
}
function instrumentRealizedUntil(inst, date) {
  const recs = recordsForInstrument(inst.id)
    .filter(r => (r.type === 'buy' || r.type === 'sell' || r.type === 'dividend') && r.date <= date)
    .slice()
    .sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  let qty = 0, cost = 0, realized = 0;
  recs.forEach(rec => {
    const amount = Number(rec.amount) || (Number(rec.qty) * Number(rec.price)) || 0;
    const fee = Number(rec.fee) || 0;
    if (rec.type === 'buy') {
      qty += Number(rec.qty) || 0;
      cost += amount + fee;
    } else if (rec.type === 'sell') {
      const sellQty = Math.min(Number(rec.qty) || 0, qty);
      const avgCost = qty > 0 ? cost / qty : 0;
      realized += (Number(rec.price) || 0) * sellQty - avgCost * sellQty - fee;
      qty -= sellQty;
      cost = Math.max(0, cost - avgCost * sellQty);
    } else if (rec.type === 'dividend') {
      qty += Number(rec.qty) || 0;
    }
  });
  return realized;
}
function instrumentFlow(instrumentId, periodKey) {
  const im = computeInstrumentMetrics(instrumentId);
  if (!im) return null;
  const inst = im.inst;
  const key = periodKey || 'all';
  const bounds = flowPeriodBounds(key);
  const daily = buildDailyAnalytics();
  const raw = daily.byInstrument.get(instrumentId);
  const series = raw ? Object.assign({}, raw, {
    values: raw.nativeValues || raw.values,
    pnls: raw.nativePnls || raw.pnls
  }) : null;
  const beginning = bounds.start ? flowValueAt(series, addDays(bounds.start, -1)) : 0;
  const ending = flowValueAt(series, bounds.end);
  let inAmt = 0, outAmt = 0, divAmt = 0, feeAmt = 0;
  recordsForInstrument(instrumentId).forEach(r => {
    if (!flowInPeriod(r, bounds)) return;
    const amount = Number(r.amount) || 0;
    const fee = Number(r.fee) || 0;
    if (r.type === 'buy') inAmt += amount + fee;
    else if (r.type === 'sell') outAmt += amount - fee;
    else if (r.type === 'dividend') divAmt += amount;
    else if (r.type === 'fee') feeAmt += amount;
  });
  // 市值口径：期初市值 + 净买入 + 交易盈亏 = 期末市值
  // 累计收益 = 交易盈亏 + 现金分红 − 标的费用（分红/费用已进出账户现金）
  const net = inAmt - outAmt;
  const tradePnl = ending - beginning - net;
  const endDate = bounds.end || todayKey();
  const realizedBefore = bounds.start ? instrumentRealizedUntil(inst, addDays(bounds.start, -1)) : 0;
  const realizedPeriod = instrumentRealizedUntil(inst, endDate) - realizedBefore;
  const floatPeriod = tradePnl - realizedPeriod;
  const profit = tradePnl + divAmt - feeAmt;
  return {
    scope: 'instrument', periodKey: key, periodLabel: bounds.label, currency: inst.currency,
    beginning, ending, marketBeginning: beginning, marketEnding: ending,
    in: inAmt, out: outAmt, dividend: divAmt, fees: feeAmt, net,
    tradePnl, floatPeriod, realizedPeriod, profit,
    label: bounds.label
  };
}

/* ---------- current snapshot for a group ---------- */
function groupComponents(schemeId, groupId) {
  const scheme = schemeById(schemeId);
  if (!scheme) return [];
  const out = [];
  accounts().forEach(account => {
    const cashGroup = resolveGroupId(scheme, account, null);
    if (cashGroup === groupId) {
      const am = computeAccountMetrics(account.id);
      out.push({ type: 'cash', account, name: account.name + ' · 可用现金', value: am.cashBase, native: am.cashNative, currency: account.currency });
    }
    instrumentsOf(account).forEach(inst => {
      const gid = resolveGroupId(scheme, account, inst);
      if (gid === groupId) {
        const im = computeInstrumentMetrics(inst.id);
        if (im.qty > 0.000001) out.push({ type: 'instrument', account, instrument: inst, name: inst.name, value: im.marketBase, native: im.marketNative, currency: inst.currency });
      }
    });
  });
  return out.sort((a, b) => b.value - a.value);
}

/* ---------- price range ---------- */
function priceSeriesRange(instrumentId, days) {
  const inst = instrumentById(instrumentId);
  let list = priceList(instrumentId);
  if (!list.length) return [];
  // 行情标的优先使用真实行情序列；交易/演示记录只用于无行情标的。
  if (inst && inst.market && inst.market.historyLoaded) {
    const marketPoints = list.filter(p => p[2] === 'market');
    if (marketPoints.length > 2) list = marketPoints;
  }
  const end = todayKey();
  const start = days ? addDays(end, -days) : list[0][0];
  return list.filter(([d]) => d >= start && d <= end);
}

/* ---------- record helpers ---------- */
function recordAccount(rec) { return accountById(rec.accountId); }
function recordInstrument(rec) { return rec.instrumentId ? instrumentById(rec.instrumentId) : null; }
function recordCurrency(rec) {
  const inst = recordInstrument(rec);
  if (inst) return inst.currency;
  const acc = recordAccount(rec);
  return acc ? acc.currency : baseCurrency();
}
function recordTitle(rec) {
  const inst = recordInstrument(rec);
  const acc = recordAccount(rec);
  const meta = RECORD_META[rec.type] || RECORD_META.deposit;
  if (rec.type === 'fx') {
    return '换汇 ' + (rec.fromCcy || '') + ' → ' + (rec.toCcy || '');
  }
  if (rec.type === 'price') return inst ? inst.name + ' · 估值更新' : '估值更新';
  if (rec.type === 'buy' || rec.type === 'sell' || rec.type === 'dividend' || rec.type === 'fee') {
    return (inst ? inst.name : acc ? acc.name : '') + ' · ' + meta.label;
  }
  return (acc ? acc.name : '') + ' · ' + meta.label;
}
function recordAmountHTML(rec) {
  const meta = RECORD_META[rec.type] || RECORD_META.deposit;
  const inst = recordInstrument(rec);
  const ccy = recordCurrency(rec);
  if (rec.type === 'price') return '<span class="mono">' + fmtPrice(rec.price, ccy) + '</span>';
  if (rec.type === 'fx') return '<span class="mono">' + fmtMoney(rec.fromAmount || 0, { currency: rec.fromCcy }) + ' → ' + fmtMoney(rec.toAmount || 0, { currency: rec.toCcy }) + '</span>';
  if (rec.type === 'dividend' && (Number(rec.qty) || 0) > 0 && !(Number(rec.amount) > 0)) {
    const unit = inst ? qtyUnit(inst.cls) : '份';
    return '<span class="gain">' + fmtQty(rec.qty) + unit + '</span>';
  }
  if (rec.type === 'cashProfit') {
    const v = Number(rec.amount) || 0;
    return '<span class="' + (v >= 0 ? 'gain' : 'loss') + '">' + (v >= 0 ? '+' : '-') + fmtMoney(Math.abs(v), { currency: ccy }) + '</span>';
  }
  const positive = rec.type === 'deposit' || rec.type === 'sell' || rec.type === 'dividend' || rec.type === 'interest';
  const cls = positive ? 'gain' : (rec.type === 'withdraw' || rec.type === 'buy' || rec.type === 'fee' ? 'loss' : '');
  const sign = positive ? '+' : '-';
  return '<span class="' + cls + '">' + sign + fmtMoney(rec.amount, { currency: ccy }) + '</span>';
}
function recordSubHTML(rec) {
  const parts = [rec.date];
  if (rec.type === 'buy' || rec.type === 'sell' || rec.type === 'dividend') {
    if (rec.type === 'dividend' && !(Number(rec.amount) > 0) && Number(rec.qty) > 0) parts.push('赠送份额 ' + fmtQty(rec.qty));
    else if (rec.type !== 'dividend') parts.push('数量 ' + fmtQty(rec.qty));
    if (rec.price) parts.push('单价 ' + fmtPrice(rec.price, recordCurrency(rec)));
    if (rec.fee) parts.push('费用 ' + fmtMoney(rec.fee, { currency: recordCurrency(rec) }));
  } else if (rec.type === 'price') {
    // 价格已在上方金额位置展示，避免重复
  }
  if (rec.note && !(rec.type === 'price' && /估值更新|价格更新/.test(rec.note))) parts.push(rec.note);
  return parts.map(esc).join(' · ');
}
function recordTone(rec) {
  if (rec.type === 'cashProfit') return (Number(rec.amount) || 0) >= 0 ? 'gain' : 'loss';
  if (rec.type === 'deposit' || rec.type === 'sell' || rec.type === 'dividend' || rec.type === 'interest') return 'gain';
  if (rec.type === 'withdraw' || rec.type === 'buy' || rec.type === 'fee') return 'loss';
  if (rec.type === 'price') return 'blue';
  return 'accent';
}

/* ---------- mutation helpers ---------- */
function upsertPricePoint(instrumentId, date, price, source) {
  if (!state.prices[instrumentId]) state.prices[instrumentId] = [];
  const list = state.prices[instrumentId];
  const idx = list.findIndex(([d]) => d === date);
  if (idx >= 0) { list[idx][1] = price; list[idx][2] = source || list[idx][2] || 'record'; }
  else {
    list.push([date, price, source || 'record']);
    list.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
  }
}
function addRecord(rec) {
  state.records.push(Object.assign({
    id: uid('rec'), date: todayKey(), type: 'deposit', accountId: '', instrumentId: null,
    amount: 0, qty: 0, price: 0, fee: 0, fxRate: 0, note: '', createdAt: nowISO()
  }, rec));
  rebuildAllRecordPrices();
  saveState();
}
function removePricePoint(instrumentId, date, price) {
  const list = state.prices[instrumentId];
  if (!list) return;
  const idx = list.findIndex(([d, p]) => d === date && Math.abs(Number(p) - Number(price)) < 1e-9);
  if (idx >= 0) list.splice(idx, 1);
}
function deleteRecord(recId) {
  const rec = state.records.find(r => r.id === recId);
  if (!rec) return;
  if (rec.type === 'price' && rec.pricePoint) removePricePoint(rec.instrumentId, rec.date, rec.price);
  state.records = state.records.filter(r => r.id !== recId);
  rebuildAllRecordPrices();
  saveState();
}
function rateForRecord(ccy, date) {
  return fxAt(ccy, date);
}

/* ---------- import / export ---------- */
function stripNetworkHistory(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  // 累计净值全是网络数据，导出不留，导入后由行情重新拉取
  if (obj.accPrices) delete obj.accPrices;
  if (obj.prices && typeof obj.prices === 'object') {
    Object.keys(obj.prices).forEach(id => {
      const rows = Array.isArray(obj.prices[id]) ? obj.prices[id] : [];
      const kept = rows.filter(row => !Array.isArray(row) || row[2] !== 'market');
      if (kept.length) obj.prices[id] = kept;
      else delete obj.prices[id];
    });
  }
  (obj.accounts || []).forEach(account => {
    (account.instruments || []).forEach(inst => {
      if (!inst.market || typeof inst.market !== 'object') return;
      delete inst.market.historyLoaded;
      delete inst.market.historyCount;
      delete inst.market.historySyncedAt;
      delete inst.market.historyVersion;
    });
  });
  if (obj.meta && typeof obj.meta === 'object') delete obj.meta.marketSyncedAt;
  return obj;
}
function exportData() {
  // 备份只保留手工价格和交易记录生成的价格，不导出网络历史行情
  const copy = JSON.parse(JSON.stringify(state));
  stripNetworkHistory(copy);
  return JSON.stringify(copy, null, 2);
}
function importData(text) {
  const obj = JSON.parse(text);
  if (!normalizeState(obj)) throw new Error('数据格式不正确');
  if (obj.version !== SCHEMA) obj.version = SCHEMA;
  // 兼容旧备份：即使文件里带了网络历史行情，也不导入
  stripNetworkHistory(obj);
  state = obj;
  // 导入普通备份时必须退出演示模式，否则会写进演示账本
  demoMode = !!obj.isDemo;
  state.isDemo = demoMode;
  saveState();
  return true;
}

/* ---------- names ---------- */
function normalizeTypeList(list, defaults, kind) {
  const source = Array.isArray(list) && list.length ? list : [];
  const out = [];
  const seen = new Set();
  source.forEach((raw, index) => {
    if (!raw || typeof raw !== 'object') return;
    const id = String(raw.id || '').trim() || uid(kind + '_type');
    if (seen.has(id)) return;
    const fallback = defaults.find(d => d.id === id);
    const name = String(raw.name || '').trim() || (fallback && fallback.name) || '未命名类型';
    const color = /^#[0-9a-f]{6}$/i.test(String(raw.color || '')) ? raw.color : ((fallback && fallback.color) || autoGroupColor(index));
    const item = {
      id, name, color,
      builtin: raw.builtin == null ? !!(fallback && fallback.builtin) : !!raw.builtin
    };
    if (kind === 'instrument') {
      item.short = String(raw.short || '').trim() || (fallback && fallback.short) || name.slice(0, 2);
      item.group = String(raw.group || '').trim() || (fallback && fallback.group) || 'other';
    }
    out.push(item);
    seen.add(id);
  });
  defaults.forEach(d => {
    if (!seen.has(d.id)) { out.push(Object.assign({}, d)); seen.add(d.id); }
  });
  return out;
}
function accountTypes() {
  return Array.isArray(state.accountTypes) && state.accountTypes.length ? state.accountTypes : defaultAccountTypes();
}
function instrumentTypes() {
  return Array.isArray(state.instrumentTypes) && state.instrumentTypes.length ? state.instrumentTypes : defaultInstrumentTypes();
}
function accountTypeMeta(type) {
  return accountTypes().find(t => t.id === type) || { id: type, name: type || '账户', color: '#8e9aaf' };
}
function accountTypeName(type) { return accountTypeMeta(type).name; }
function accountTypeLabel(type) { return accountTypeName(type); }
function instrumentTypeMeta(cls) {
  return instrumentTypes().find(t => t.id === cls) || { id: cls || 'other', name: cls || '其他', short: '其他', color: '#9ca3af', group: 'other' };
}
function instrumentTypeName(cls) { return instrumentTypeMeta(cls).name; }
function instrumentTypeColor(cls) { return instrumentTypeMeta(cls).color; }
function accountTypeOptions() { return accountTypes().map(t => ({ value: t.id, label: t.name })); }
function instrumentTypeOptions() {
  return instrumentTypes().filter(t => t.id !== 'cash').map(t => ({ value: t.id, label: t.name }));
}
function assetClassName(cls) { return instrumentTypeName(cls); }
function scopeName(scope, schemeId) {
  if (scope === 'all' || !scope) return '全部资产';
  const g = groupById(schemeId, scope);
  return g ? g.name : '全部资产';
}
