/* =========================================================
   06 · 资产首页 / 账户详情 / 标的详情
   ========================================================= */
function renderAssetsPage() {
  const p = portfolioSummary();
  const daily = buildDailyAnalytics();
  const n = daily.n;
  const sparkVals = daily.total.values.slice(Math.max(0, n - 31));
  const pnlCls = pnlClass(p.unrealized);
  const eyeIcon = state.settings.hideAmounts ? 'eyeOff' : 'eye';
  const heroMoney = moneyParts(p.totalMarket);
  const groups = [
    { key: 'pay', title: '现金与支付', types: ['payment', 'cash'] },
    { key: 'bank', title: '银行与存款', types: ['bank', 'deposit'] },
    { key: 'fund', title: '基金账户', types: ['fund'] },
    { key: 'broker', title: '证券账户', types: ['broker'] }
  ];
  const coveredTypes = new Set(groups.reduce((all, g) => all.concat(g.types), []));
  accountTypes().forEach(t => {
    if (!coveredTypes.has(t.id)) groups.push({ key: 'type_' + t.id, title: t.name, types: [t.id] });
  });
  const knownTypes = new Set(accountTypes().map(t => t.id));
  const unknown = p.accounts.filter(m => !knownTypes.has(m.account.type));
  if (unknown.length) groups.push({ key: 'other', title: '其他账户', types: [] });
  let accountList = '';
  groups.forEach(g => {
    const ms = g.key === 'other' ? p.accounts.filter(m => !knownTypes.has(m.account.type)) : p.accounts.filter(m => g.types.indexOf(m.account.type) >= 0);
    if (!ms.length) return;
    const total = sum(ms, m => m.marketBase);
    accountList += '<div class="list-card">' +
      '<div class="account-group-label"><span>' + g.title + '</span><span>' + fmtMoney(total) + '</span></div>' +
      ms.map(accountRowHTML).join('') + '</div>';
  });
  if (!accountList) {
    accountList = '<div class="list-card">' + emptyBlock('还没有账户', '先添加支付宝、银行卡或证券账户，开始记录你的资产。', '<button class="btn primary sm" data-action="open-add-account">' + icon('plus') + '添加账户</button>', 'wallet') + '</div>';
  }
  return (demoMode ? '<div class="demo-stamp" aria-hidden="true"><span>示例数据</span><em>DEMO</em></div>' : '') +
  pageTop({
    eyebrow: 'PORTFOLIO OVERVIEW',
    title: '资产',
    sub: '把每一笔钱，放在看得见的地方。',
    actions: '<button class="icon-btn" data-action="toggle-hide" aria-label="隐藏全部金额">' + icon(eyeIcon) + '</button>' +
      '<button class="icon-btn accent" data-action="open-add-account" aria-label="添加账户">' + icon('plus') + '</button>'
  }) +
  '<section class="hero">' +
    (sparkVals.length > 2 ? '<div class="spark-layer">' + sparklineHTML(sparkVals, { color: p.profit >= 0 ? '#ff9f45' : '#43d6b0' }) + '</div>' : '') +
    '<div class="hero-top"><div class="hero-label">组合总资产 <span class="tag">含浮动盈亏</span></div>' +
      '<span style="font-size:8.5px;color:rgba(255,255,255,.32);letter-spacing:.03em">更新至 ' + shortDate(todayKey()) + '</span></div>' +
    '<div class="hero-amount-row">' +
      '<div class="hero-amount"><span class="cur">' + heroMoney.sym + '</span><span>' + heroMoney.main + '</span>' + (heroMoney.dec ? '<span class="dec">.' + heroMoney.dec + '</span>' : '') + '</div>' +
      '<button class="hero-big-toggle' + (state.settings.hideBig ? ' on' : '') + '" data-action="toggle-hide-big" aria-label="只隐藏大数字">' + icon('bigHide') + '</button>' +
    '</div>' +
    '<div class="hero-pnl-list">' +
      '<div class="hero-pnl-line"><span class="k">浮动盈亏</span><span class="v ' + pnlClass(p.unrealized) + '">' + pnlText(p.unrealized) + '</span></div>' +
      '<div class="hero-pnl-line"><span class="k">累计收益</span><span class="v ' + pnlClass(p.profit) + '">' + pnlText(p.profit) + '</span><span class="pct ' + pnlClass(p.profit) + '">' + (p.returnPct == null ? '—' : fmtPct(p.returnPct, 2)) + '</span><span class="muted" style="font-size:8px">累计收益率（按净投入）</span></div>' +
    '</div>' +
    '<div class="hero-stats">' +
      '<div class="hero-stat"><div class="lab">净投入本金</div><div class="val">' + fmtMoney(p.netDeposits, { compact: true }) + '</div></div>' +
      '<div class="hero-stat"><div class="lab">可用现金</div><div class="val">' + fmtMoney(p.cash, { compact: true }) + '</div></div>' +
      '<div class="hero-stat"><div class="lab">持仓市值</div><div class="val">' + fmtMoney(p.holdings, { compact: true }) + '</div></div>' +
    '</div>' +
  '</section>' +
  '<div class="quick-grid">' +
    '<button class="quick-item" data-action="open-record-picker">' + icon('plus') + '记一笔</button>' +
    refreshAllButtonHTML() +
    '<button class="quick-item blue" data-action="go" data-href="#/calendar">' + icon('calendar') + '收益日历</button>' +
    '<button class="quick-item violet" data-action="go" data-href="#/rebalance">' + icon('scale') + '再平衡</button>' +
  '</div>' +
  '<div class="asset-toolbar"><div class="left"><span class="dot"></span>共 ' + p.accounts.length + ' 个账户 · ' + p.positions + ' 个持仓</div>' + '</div>' +
  '<section class="section" style="margin-top:10px"><div class="section-head"><div><h2>账户</h2></div><button class="text-btn" data-action="open-add-account">' + icon('plus') + '新增</button></div>' +
    '<div class="stack-8">' + accountList + '</div></section>' +
  '<div class="version">数据仅保存在本机浏览器 · 建议定期导出备份<br>' + esc(APP_NAME) + ' · ' + (state.meta && state.meta.name ? state.meta.name : '我的投资组合') + '</div>';
}

/* ---------- shared detail helpers ---------- */
function detailStat(label, value, cls, note) {
  return '<div><div class="l">' + esc(label) + '</div><div class="v' + (cls ? ' ' + cls : '') + '">' + value + '</div>' + (note ? '<div class="stat-note">' + esc(note) + '</div>' : '') + '</div>';
}
function pctOrDash(v, digits) {
  return v == null ? '—' : fmtPct(v, digits == null ? 2 : digits);
}
function positionGroupTitle(text) {
  return '<div class="position-group-title">' + esc(text) + '</div>';
}
const GLOSSARY_TERMS = [
  { name: '组合总资产', scopes: ['portfolio'], def: '全部账户的可用现金与持仓市值合计，按记账本币折算。' },
  { name: '可用现金', scopes: ['portfolio', 'account'], def: '账户内可动用现金；账户层为该账户，组合层为全部账户合计，折算为记账本币。' },
  { name: '持仓市值', scopes: ['portfolio', 'account', 'instrument'], def: '持仓按最新价（基金为最新净值）计算的市值；标的层为单只持仓，账户层为账户内合计，组合层为全部账户合计。' },
  { name: '浮动盈亏', scopes: ['portfolio', 'account', 'instrument'], def: '未实现盈亏：持仓市值 − 持仓成本金额；按所在层级（组合 / 账户 / 标的）汇总。' },
  { name: '净投入本金', scopes: ['portfolio', 'account'], def: '累计转入 − 累计转出；账户层为该账户，组合层为全部账户合计。' },
  { name: '累计收益', scopes: ['portfolio', 'account', 'instrument'], def: '累计已实现盈亏 + 浮动盈亏（标的层另含现金分红、扣标的费用）；按所在层级（组合 / 账户 / 标的）汇总。' },
  { name: '累计收益率（按净投入）', scopes: ['portfolio', 'account'], def: '累计收益 ÷ 净投入本金；按所在层级（组合 / 账户）汇总。' },
  { name: '目标占比', scopes: ['portfolio'], def: '某个分组在目标方案里的占比，各组目标合计 100%。' },
  { name: '容忍带', scopes: ['portfolio'], def: '实际占比偏离目标超过该阈值时提示再平衡，默认 ±3.0pp。' },
  { name: '偏离', scopes: ['portfolio'], def: '实际占比与目标占比的差，单位为百分点（pp）。' },
  { name: '调整后', scopes: ['portfolio'], def: '按目标方案算出的分组或标的金额（CNY）。' },
  { name: '预期年化', scopes: ['portfolio'], def: '手填的预期年化收益率，挂在标的或账户现金上；未填按 0 计入，只用于再平衡的预期收益估算。' },
  { name: '预期年收益', scopes: ['portfolio'], def: '调整后金额 × 预期年化，逐项累加。' },
  { name: '操作清单', scopes: ['portfolio'], def: '按「调整后 − 当前」算出的一笔笔买入、卖出或新建明细。' },
  { name: '加仓 / 减仓 / 新建', scopes: ['portfolio'], def: '操作方向：调整后金额高于当前为加仓，低于为减仓，当前无持仓为新建。' },
  { name: '区间收益金额', scopes: ['trend', 'account'], def: '所选区间内的收益金额；组合层为全组合，账户层为该账户。' },
  { name: '区间最大回撤率', scopes: ['trend', 'account', 'instrument'], def: '所选区间曲线从峰值到谷值的最大回落比例；组合层按组合资产曲线，账户层按账户资产曲线，标的层按价格或净值曲线。' },
  { name: '区间年化收益率', scopes: ['trend', 'account'], def: '按区间收益率（时间加权）折算的年化收益率；按所在层级汇总。' },
  { name: '正收益天数', scopes: ['trend'], def: '所选区间内收益为正的天数占比。' },
  { name: '账户总资产', scopes: ['account'], def: '可用现金 + 持仓市值。' },
  { name: '持仓成本金额', scopes: ['account', 'instrument'], def: '剩余持仓尚未结转的成本合计；标的层为单只持仓成本，账户层为各标的合计。' },
  { name: '持仓摊薄净投入', scopes: ['account'], def: '当前持仓各标的摊薄净投入的合计。' },
  { name: '现金占比', scopes: ['account'], def: '可用现金 ÷ 账户总资产。' },
  { name: '持仓占比', scopes: ['account'], def: '持仓市值 ÷ 账户总资产。' },
  { name: '交易已实现盈亏', scopes: ['account'], def: '买卖差价，已扣交易费用。' },
  { name: '累计分红及利息', scopes: ['account'], def: '现金分红、利息与现金收益合计。' },
  { name: '累计其他费用', scopes: ['account'], def: '标的费用 + 单独记录的手续费、管理费等。' },
  { name: '累计已实现盈亏', scopes: ['account', 'instrument'], def: '已落袋的盈亏；标的层为买卖差价扣费用，账户层为各标的合计再加分红利息、减其他费用。' },
  { name: '累计交易费用', scopes: ['account', 'instrument'], def: '买入 + 卖出产生的交易费用；标的层为单只，账户层为全部标的合计。' },
  { name: '浮动收益率', scopes: ['account', 'instrument'], def: '浮动盈亏 ÷ 持仓成本金额。' },
  { name: '当日盈亏', scopes: ['account', 'instrument'], def: '最新价（基金为最新净值）相对上一交易日价格带来的市值变化。' },
  { name: '区间收益率', scopes: ['account'], def: '所选区间的时间加权收益率。' },
  { name: '持仓标的数', scopes: ['account'], def: '当前有持仓的标的数量。' },
  { name: '记账天数', scopes: ['account'], def: '最早一条记录至今的自然日天数。' },
  { name: '累计转入', scopes: ['account'], def: '从账户外转入该账户的资金累计（全时段）。' },
  { name: '本期转入', scopes: ['account'], def: '所选区间内转入该账户的资金。' },
  { name: '累计转出', scopes: ['account'], def: '从该账户转出的资金累计（全时段）。' },
  { name: '本期转出', scopes: ['account'], def: '所选区间内从该账户转出的资金。' },
  { name: '期初资产', scopes: ['account'], def: '所选区间开始时该账户的总资产。' },
  { name: '期末资产', scopes: ['account'], def: '所选区间结束时该账户的总资产。' },
  { name: '持仓数量', scopes: ['instrument'], def: '当前仍持有的份额或股数；份额分红会增加持仓数量。' },
  { name: '最新价', scopes: ['instrument'], def: '股票、ETF、黄金等按原币计价的最近价格。' },
  { name: '单位净值', scopes: ['instrument'], def: '基金每份的实际净值；持仓市值 = 持仓数量 × 单位净值。' },
  { name: '最新净值', scopes: ['instrument'], def: '基金最新披露的单位净值，按净值日期取值。' },
  { name: '累计净值', scopes: ['instrument'], def: '单位净值加上历史累计分红；只用于看长期走势，不参与市值计算。' },
  { name: '最新累计净值', scopes: ['instrument'], def: '基金最新披露的累计净值（含历史分红）；只用于曲线，不参与市值计算。' },
  { name: '移动加权平均成本', scopes: ['instrument'], def: '买入成本（含费用）计入持仓成本；卖出时按卖出前的移动加权平均成本结转。剩余持仓成本 ÷ 持仓数量。' },
  { name: '摊薄成本', scopes: ['instrument'], def: '摊薄净投入 ÷ 持仓数量。把已卖出收回的现金和现金分红从总投入中扣除，反映剩余持仓的净投入成本。' },
  { name: '摊薄净投入', scopes: ['instrument'], def: '累计净买入 − 累计现金分红；累计净买入 = 累计买入金额（含费用）− 累计卖出净额。' },
  { name: '累计已实现收益率', scopes: ['instrument'], def: '累计已实现盈亏 ÷ 已卖出成本；已卖出成本 = 累计买入金额 − 剩余持仓成本。' },
  { name: '累计现金分红', scopes: ['instrument'], def: '现金分红累计；份额分红按 0 元计入，并增加持仓数量。' },
  { name: '累计标的费用', scopes: ['instrument'], def: '直接记在该标的上的费用；从标的累计收益中扣除，不影响持仓数量。' },
  { name: '累计收益率（按累计买入）', scopes: ['instrument'], def: '累计收益 ÷ 累计买入金额（含费用）。' },
  { name: '年化收益率（持有期）', scopes: ['instrument'], def: '按持有天数把累计收益率（按累计买入）折算为年化，仅供参考；持有期不足一年时波动会被放大。' },
  { name: '最大回撤金额', scopes: ['instrument'], def: '累计收益曲线从历史峰值到后续谷值的最大回落金额。' },
  { name: '区间涨跌幅', scopes: ['instrument'], def: '所选区间的价格变化比例；基金按单位净值计算。' },
  { name: '区间累计涨幅', scopes: ['instrument'], def: '所选区间的累计净值变化比例（含历史分红）。' },
  { name: '区间年化涨跌幅', scopes: ['instrument'], def: '按区间涨跌幅折算的年化涨跌幅，仅供参考。' },
  { name: '区间年化涨幅', scopes: ['instrument'], def: '按区间累计涨幅折算的年化涨跌幅，仅供参考。' },
  { name: '累计买入金额', scopes: ['instrument'], def: '所有买入成交金额加买入费用。' },
  { name: '累计卖出净额', scopes: ['instrument'], def: '所有卖出成交金额减卖出费用。' },
  { name: '累计净买入', scopes: ['instrument'], def: '累计买入金额 − 累计卖出净额；不扣现金分红。' },
  { name: '买入 / 卖出笔数', scopes: ['instrument'], def: '买入与卖出的成交记录数量。' },
  { name: '该标的持仓占比', scopes: ['instrument'], def: '该标的持仓市值 ÷ 账户总资产。' },
  { name: '持有天数', scopes: ['instrument'], def: '首次买入日至今的自然日天数。' },
  { name: '行情来源', scopes: ['instrument'], def: '该标的绑定的行情接口与代码。' },
  { name: '期初市值', scopes: ['instrument'], def: '期初持仓数量 × 期初价格。' },
  { name: '期末持仓市值', scopes: ['instrument'], def: '期末持仓数量 × 期末价格；不含已收分红与标的费用。' },
  { name: '交易盈亏', scopes: ['instrument'], def: '浮动盈亏 + 累计已实现盈亏；不含现金分红与标的费用。' },
  { name: '本期买入金额', scopes: ['instrument'], def: '所选区间内的买入成交金额加买入费用。' },
  { name: '本期卖出净额', scopes: ['instrument'], def: '所选区间内的卖出成交金额减卖出费用。' },
  { name: '本期净买入', scopes: ['instrument'], def: '本期买入金额 − 本期卖出净额。' },
  { name: '本期交易盈亏', scopes: ['instrument'], def: '所选区间内的交易盈亏。' }
];
function glossaryItems(scope) {
  return GLOSSARY_TERMS.filter(function (t) { return !scope || t.scopes.indexOf(scope) >= 0; })
    .map(function (t) { return [t.name, t.def]; });
}
function glossaryHTML(scope) {
  const items = glossaryItems(scope);
  return '<details class="glossary"><summary>' + icon('info') + '<span>统计口径说明</span><span class="glossary-hint"><span class="when-closed">点击展开</span><span class="when-open">点击收起</span></span></summary>' +
    '<div class="glossary-list">' + items.map(([name, desc]) =>
      '<div class="glossary-item"><div class="glossary-name">' + esc(name) + '</div><div class="glossary-desc">' + esc(desc) + '</div></div>'
    ).join('') + '</div></details>';
}

/* ---------- account detail ---------- */
function renderAccountPage(accountId) {
  const am = computeAccountMetrics(accountId);
  if (!am) return backHead('账户') + '<div class="detail-body">' + emptyBlock('账户不存在', '它可能已经被删除。', '<a class="btn primary sm" href="#/assets">返回资产</a>', 'alert') + '</div>';
  const a = am.account;
  const daily = buildDailyAnalytics();
  const by = daily.byAccount.get(accountId);
  const todayPnl = by ? (by.nativePnls ? by.nativePnls[by.nativePnls.length - 1] : by.pnls[by.pnls.length - 1]) : 0;
  const money = moneyParts(am.marketNative, a.currency);
  const composition = accountComposition(am);
  const records = recordsForAccount(accountId).slice().reverse();
  const flowPeriod = flowPeriodKey('account', accountId);
  return backHead(a.name, '<button class="icon-btn sm" data-action="open-account-menu" data-id="' + esc(a.id) + '" aria-label="更多">' + icon('more') + '</button>', '#/assets') +
  '<div class="detail-body">' +
    '<section class="detail-hero with-color" style="--accent-color:' + a.color + '">' +
      '<div class="detail-head">' + accountIconHTML(a) +
        '<div class="dh-main"><div class="dh-name">' + esc(a.name) + '</div><div class="dh-sub"><span>' + esc(accountTypeName(a.type)) + '</span><span class="dot"></span><span>' + a.currency + '</span><span class="dot"></span><span>' + am.positions + ' 个持仓</span></div></div>' +
        '<span class="ccy" style="font-size:9px;border:1px solid var(--line);border-radius:5px;padding:3px 5px;color:var(--faint)">' + (a.note ? esc(a.note) : '账户') + '</span></div>' +
      '<div class="detail-total"><span class="cur">' + money.sym + '</span><span>' + money.main + '</span>' + (money.dec ? '<span class="cur" style="font-size:15px">.' + money.dec + '</span>' : '') + '</div>' +
      '<div class="detail-pnl">' +
        '<span class="pnl-pair"><span class="muted">累计收益</span><b class="' + pnlClass(am.profitNative) + '">' + (am.profitNative >= 0 ? '+' : '') + fmtMoney(am.profitNative, { currency: a.currency }) + '</b></span>' +
        '<span class="pnl-pair"><span class="muted">累计收益率（按净投入）</span><span class="' + pnlClass(am.profitNative) + '">' + (am.returnPctNative == null ? '—' : fmtPct(am.returnPctNative, 2)) + '</span></span>' +
        '<span class="' + pnlClass(todayPnl) + '" style="flex-basis:100%;font-size:9.5px">当日盈亏 ' + pnlText(todayPnl, { currency: a.currency }) + '</span></div>' +
      '<div class="detail-stats account-detail-stats two-row">' +
        detailStat('可用现金', fmtMoney(am.cashNative, { currency: a.currency })) +
        detailStat('持仓市值', fmtMoney(am.holdingsNative, { currency: a.currency })) +
        detailStat('持仓成本金额', fmtMoney(am.costNative, { currency: a.currency })) +
        detailStat('累计已实现盈亏', pnlText(am.realizedNativeAccount, { currency: a.currency }), pnlClass(am.realizedNativeAccount)) +
        detailStat('浮动盈亏', pnlText(am.unrealizedNative, { currency: a.currency }), pnlClass(am.unrealizedNative)) +
        detailStat('累计收益率（按净投入）', pctOrDash(am.returnPctNative), pnlClass(am.returnPctNative)) +
      '</div>' +
    '</section>' +
    (a.currency !== baseCurrency() ? '<div class="info-banner account-fx-banner" style="margin-top:12px;margin-bottom:0">' + icon('swap') + '<div>账户统计以 <b>' + a.currency + '</b> 计价，不折算为 ' + baseCurrency() + '；组合总览仍按 ' + baseCurrency() + ' 汇总。参考汇率 1 ' + a.currency + ' = ' + fmtPrice(fxToBase(a.currency), baseCurrency()) + '。</div></div>' : '') +
    accountChartCard(am) +
    '<div class="detail-section account-composition"><div class="section-head"><div><h2>资产构成</h2><div class="sub">现金与持仓 · 按当前市值</div></div><span class="tiny">' + a.currency + '</span></div>' +
      '<div class="card pad" style="padding-top:12px;padding-bottom:14px"><div class="donut-layout">' + donutBoxHTML(composition.items, { size: 132, stroke: 15, centerValue: fmtMoney(am.marketNative, { compact: true, currency: a.currency }), centerLabel: '账户总资产' }) +
      '<div class="donut-legend">' + donutLegendHTML(composition.items, { compact: true }) + '</div></div></div></div>' +
    '<div class="detail-section account-flow" style="margin-top:14px">' + flowDiagramHTML(accountFlow(accountId, flowPeriod), { scope: 'account', id: accountId, periodKey: flowPeriod, periods: flowPeriods('account', accountId), currency: a.currency }) + '</div>' +
    '<div class="detail-section account-holdings"><div class="section-head"><div><h2>持仓</h2><div class="sub">按持仓市值排序 · 点击查看标的</div></div><button class="text-btn" data-action="open-add-instrument" data-account="' + esc(a.id) + '">' + icon('plus') + '添加</button></div>' +
      (am.instruments.length ? '<div class="list-card">' + am.instruments.slice().sort((x, y) => (y.marketBase || 0) - (x.marketBase || 0)).map(im => holdingRowHTML(im, { currency: a.currency })).join('') + '</div>' :
        '<div class="list-card">' + emptyBlock('这个账户还没有标的', '添加基金、股票或存单，记录买入与估值。', '<button class="btn primary sm" data-action="open-add-instrument" data-account="' + esc(a.id) + '">添加标的</button>', 'fund') + '</div>') +
    '</div>' +
    accountOverviewHTML(am) +
    glossaryHTML('account') +
    '<div class="detail-section account-records"><div class="section-head"><div><h2>更新记录</h2><div class="sub">买入、卖出、换汇与估值更新</div></div><button class="text-btn" data-action="open-records" data-scope="account" data-id="' + esc(a.id) + '">全部 ' + records.length + '</button></div>' +
      recordsCardHTML(records, { limit: 6, moreAction: 'open-records', moreScope: 'account', id: a.id }) + '</div>' +
    '<div style="height:12px"></div>' +
  '</div>' +
  '<div class="actionbar"><button class="btn primary" data-action="add-record-account" data-account="' + esc(a.id) + '">' + icon('plus') + '记一笔</button>' +
    '<button class="btn ghost" data-action="open-add-instrument" data-account="' + esc(a.id) + '">' + icon('fund') + '添加标的</button></div>';
}

function accountOverviewHTML(am) {
  const a = am.account;
  const money = v => fmtMoney(v, { currency: a.currency });
  const pnl = v => '<span class="' + pnlClass(v) + '">' + pnlText(v, { currency: a.currency }) + '</span>';
  return '<div class="detail-section account-overview" style="margin-top:14px">' +
    '<div class="section-head"><div><h2>账户概览</h2><div class="sub">资产结构与收益拆解</div></div><span class="tiny">' + a.currency + '</span></div>' +
    '<div class="list-card card-pad-sm" style="padding:4px 14px">' +
      positionGroupTitle('资产结构') +
      positionRow('账户总资产', money(am.marketNative), '可用现金 + 持仓市值') +
      positionRow('可用现金', money(am.cashNative), '账户内可动用现金') +
      positionRow('持仓市值', money(am.holdingsNative), '全部标的按最新价计算') +
      positionRow('持仓成本金额', money(am.costNative), '各标的移动加权平均成本合计') +
      positionRow('持仓摊薄净投入', money(am.netInvestedNative), '当前持仓各标的摊薄净投入合计') +
      positionRow('现金占比', fmtPct(am.cashRatio, 2, false), '可用现金 ÷ 账户总资产') +
      positionRow('持仓占比', fmtPct(am.holdingsRatio, 2, false), '持仓市值 ÷ 账户总资产') +
      positionGroupTitle('收益拆解') +
      positionRow('净投入本金', money(am.netDepositsNative), '累计转入 − 累计转出') +
      positionRow('交易已实现盈亏', pnl(am.tradingRealizedNative), '买卖差价，已扣交易费用') +
      positionRow('累计分红及利息', '<span class="' + pnlClass(am.incomeNative) + '">' + money(am.incomeNative) + '</span>', '现金分红、利息与现金收益') +
      positionRow('累计其他费用', money(am.otherFeesNative), '标的费用 + 单独记录的手续费、管理费等') +
      positionRow('累计已实现盈亏', pnl(am.realizedNativeAccount), '交易已实现盈亏 + 分红及利息 − 其他费用') +
      positionRow('累计交易费用', money(am.tradeFeesNative), '买入费用 + 卖出费用 · 已计入交易已实现盈亏') +
      positionRow('浮动盈亏', pnl(am.unrealizedNative), '账户总资产 − 净投入本金 − 累计已实现盈亏') +
      positionRow('浮动收益率', am.holdingsReturnPct == null ? '—' : '<span class="' + pnlClass(am.holdingsReturnPct) + '">' + fmtPct(am.holdingsReturnPct, 2) + '</span>', '浮动盈亏 ÷ 持仓成本金额') +
      positionRow('累计收益', pnl(am.profitNative), '累计已实现盈亏 + 浮动盈亏') +
      positionRow('累计收益率（按净投入）', '<span class="' + pnlClass(am.profitNative) + '">' + pctOrDash(am.returnPctNative) + '</span>', '累计收益 ÷ 净投入本金') +
      positionGroupTitle('记录') +
      positionRow('持仓标的数', am.positions + ' 个', '当前有持仓的标的数') +
      positionRow('记账天数', am.recordDays + ' 天', '最早一条记录至今') +
    '</div></div>';
}

function accountComposition(am) {
  const fx = fxToBase(am.account.currency) || 1;
  const list = [{ name: '可用现金', value: Math.max(0, am.cashNative), color: '#8e9aaf' }];
  am.instruments.filter(x => x.qty > 0.000001).forEach(im => {
    list.push({ name: im.inst.name, value: im.marketNative != null ? im.marketNative : im.marketBase / fx, color: im.inst.color || im.inst.color2 || '#ff9f45' });
  });
  list.sort((a, b) => b.value - a.value);
  if (list.length > 6) {
    const rest = list.slice(5);
    list.splice(5, list.length, { name: '其他 ' + rest.length + ' 项', value: sum(rest, x => x.value), color: '#6b7280' });
  }
  return { items: list };
}

function accountChartCard(am) {
  const a = am.account;
  const period = Number(ui.accountPeriod == null ? 90 : ui.accountPeriod);
  const mode = ui.accountChartMode || 'value';
  const series = accountSeries(a.id);
  const n = series ? series.values.length : 0;
  let chartHTML = '', metricItems = [], rangeText = '';
  if (series && n > 2) {
    let start = period ? Math.max(1, n - period) : 1;
    /* 曲线从账户第一笔余额开始，而不是从账本起点拉一条多年平线 */
    while (start < n - 1 && !(series.values[start - 1] > 0)) start++;
    const ps = periodStats(series, dailyStartDateForIndex(series, start), todayKey());
    const tw = twrStats(series, period || n - 1);
    let points;
    if (mode === 'return') points = tw.points.map(p => ({ date: p.date, value: p.value }));
    else points = series.dates.slice(start).map((d, i) => ({ date: d, value: series.values[start + i] }));
    const color = mode === 'return' ? (tw.totalReturn >= 0 ? '#ff5d6c' : '#35d39a') : '#ff9f45';
    chartHTML = lineChartHTML({
      points, mode: mode === 'return' ? 'percent' : 'money', currency: a.currency, color, height: 174,
      baseline: mode === 'return', aria: '账户资产曲线'
    });
    rangeText = points.length ? dateRangeLabel(points[0].date, points[points.length - 1].date) : '';
    const psPnl = ps.pnl;
    metricItems = [
      { lab: '区间收益金额', cls: pnlClass(psPnl), value: pnlText(psPnl, { compact: true, currency: a.currency }) },
      { lab: '区间收益率', cls: pnlClass(tw.totalReturn), value: fmtPct(tw.totalReturn, 2) },
      { lab: '区间最大回撤率', cls: 'loss', value: fmtPct(tw.maxDrawdown, 2) },
      { lab: '区间年化收益率', cls: pnlClass(tw.annualized), value: fmtPct(tw.annualized, 2) }
    ];
  } else {
    chartHTML = chartEmptyHTML('还没有足够的历史数据', 174);
  }
  return chartCardHTML({
    cardClass: 'account-chart',
    title: '收益曲线',
    sub: rangeText || '记账以来',
    chart: chartHTML,
    metrics: metricItems,
    period: period,
    periodAction: 'set-account-period',
    mode: { action: 'set-account-chart-mode', value: mode, options: [{ value: 'value', label: '资产' }, { value: 'return', label: '收益率' }] }
  });
}
function dailyStartDateForIndex(series, startIdx) {
  const daily = buildDailyAnalytics();
  return series.dates && series.dates[startIdx] ? series.dates[startIdx] : daily.dates[Math.max(0, startIdx)];
}

/* ---------- instrument detail ---------- */
function renderInstrumentPage(instrumentId) {
  const im = computeInstrumentMetrics(instrumentId);
  if (!im) return backHead('标的') + '<div class="detail-body">' + emptyBlock('标的不存在', '它可能已经被删除。', '<a class="btn primary sm" href="#/assets">返回资产</a>', 'alert') + '</div>';
  const inst = im.inst;
  const a = im.account;
  const isFund = /^jj/.test(String((inst.market && inst.market.code) || ''));
  const money = moneyParts(im.marketNative, inst.currency);
  const records = recordsForInstrument(instrumentId).slice().reverse();
  const flowPeriod = flowPeriodKey('instrument', instrumentId);
  return backHead(inst.name, '<button class="icon-btn sm" data-action="open-instrument-menu" data-id="' + esc(inst.id) + '" aria-label="更多">' + icon('more') + '</button>', '#/account/' + encodeURIComponent(a.id)) +
  '<div class="detail-body">' +
    '<section class="detail-hero with-color" style="--accent-color:' + inst.color + '">' +
      '<div class="detail-head">' + instrumentIconHTML(inst) +
        '<div class="dh-main"><div class="dh-name">' + esc(inst.name) + '</div><div class="dh-sub"><span class="instrument-symbol">' + esc(inst.symbol) + '</span><span class="dot"></span><span>' + esc(assetClassName(inst.cls)) + '</span><span class="dot"></span><span>' + esc(a.name) + '</span>' + (inst.market ? '<span class="market-connected">' + (inst.demo ? '示例' : '行情') + '</span>' : '') + '</div></div>' +
        '<span class="ccy" style="font-size:9px;border:1px solid var(--line);border-radius:5px;padding:3px 5px;color:var(--faint)">' + inst.currency + '</span></div>' +
      '<div class="detail-total"><span class="cur">' + money.sym + '</span><span>' + money.main + '</span>' + (money.dec ? '<span class="cur" style="font-size:15px">.' + money.dec + '</span>' : '') + '</div>' +
      '<div class="detail-pnl">' +
        '<span class="pnl-pair"><span class="muted">累计收益</span><b class="' + pnlClass(im.profitNativeInst) + '">' + (im.profitNativeInst >= 0 ? '+' : '') + fmtMoney(im.profitNativeInst, { currency: inst.currency }) + '</b></span>' +
        '<span class="pnl-pair"><span class="muted">累计收益率（按累计买入）</span><span class="' + pnlClass(im.returnPctNative) + '">' + fmtPct(im.returnPctNative, 2) + '</span></span>' +
        '<span class="' + pnlClass(im.dayPnlNative) + '" style="flex-basis:100%;font-size:9.5px">当日盈亏 ' + pnlText(im.dayPnlNative, { currency: inst.currency }) + ' · ' + fmtPct(im.dayPct, 2) + '</span></div>' +
      '<div class="detail-stats two-row">' +
        detailStat('持仓数量', fmtQty(im.qty) + '<small>' + qtyUnit(inst.cls) + '</small>') +
        detailStat('持仓成本金额', fmtMoney(im.costNative, { currency: inst.currency })) +
        detailStat('持仓市值', fmtMoney(im.marketNative, { currency: inst.currency })) +
        detailStat('移动加权平均成本', fmtCost(im.avgCost, inst.currency)) +
        detailStat('摊薄成本', im.qty > 0 ? fmtCost(im.dilutedCost, inst.currency) : '—') +
        detailStat(isFund ? '最新净值' : '最新价', fmtPrice(im.price, inst.currency)) +
      '</div>' +
    '</section>' +
    instrumentChartCard(im) +
    '<div class="detail-section instrument-flow" style="margin-top:14px">' + flowDiagramHTML(instrumentFlow(instrumentId, flowPeriod), { isInstrument: true, scope: 'instrument', id: instrumentId, periodKey: flowPeriod, periods: flowPeriods('instrument', instrumentId), editable: false, currency: inst.currency }) + '</div>' +
    instrumentOverviewHTML(im) +
    glossaryHTML('instrument') +
    '<div class="detail-section instrument-records"><div class="section-head"><div><h2>更新记录</h2><div class="sub">买入、卖出、分红与估值更新</div></div><button class="text-btn" data-action="open-records" data-scope="instrument" data-id="' + esc(inst.id) + '">全部 ' + records.length + '</button></div>' +
      recordsCardHTML(records, { limit: 7, moreAction: 'open-records', moreScope: 'instrument', id: inst.id }) + '</div>' +
    '<div style="height:12px"></div>' +
  '</div>' +
  '<div class="actionbar"><button class="btn primary" data-action="add-record-instrument" data-instrument="' + esc(inst.id) + '">' + icon('plus') + '记一笔</button>' +
    (inst.market ? '<button class="btn ghost" data-action="refresh-quote" data-id="' + esc(inst.id) + '">' + icon('refresh') + '刷新行情</button>' : '<button class="btn ghost" data-action="open-price-update" data-instrument="' + esc(inst.id) + '">' + icon('refresh') + '更新价格</button>') + '</div>';
}

function instrumentOverviewHTML(im) {
  const inst = im.inst;
  const c = inst.currency;
  const money = v => fmtMoney(v, { currency: c });
  const pnl = v => '<span class="' + pnlClass(v) + '">' + pnlText(v, { currency: c }) + '</span>';
  const acct = computeAccountMetrics(im.accountId);
  const weight = acct && acct.marketNative > 0 ? im.marketNative / acct.marketNative : null;
  const dd = instrumentDrawdown(im);
  const ann = im.annualizedNative;
  return '<div class="detail-section instrument-overview">' +
    '<div class="section-head"><div><h2>持仓概览</h2><div class="sub">持仓成本、收益拆解与交易统计</div></div><span class="tiny">' + c + '</span></div>' +
    '<div class="list-card card-pad-sm" style="padding:4px 14px">' +
      positionGroupTitle('持仓与成本') +
      positionRow('持仓数量', fmtQty(im.qty) + '<small>' + qtyUnit(inst.cls) + '</small>', '当前持仓数量') +
      positionRow('持仓市值', money(im.marketNative), '持仓数量 × 最新价') +
      positionRow('移动加权平均成本', fmtCost(im.avgCost, c), '剩余持仓成本 ÷ 持仓数量') +
      positionRow('持仓成本金额', money(im.costNative), '累计买入成本 − 卖出结转成本') +
      positionRow('摊薄成本', im.qty > 0 ? fmtCost(im.dilutedCost, c) : '—', '摊薄净投入 ÷ 持仓数量') +
      positionRow('摊薄净投入', money(im.netInvestedNative), '累计净买入 − 累计现金分红') +
      positionGroupTitle('收益拆解') +
      positionRow('浮动盈亏', pnl(im.unrealizedNativeInst), '持仓市值 − 持仓成本金额') +
      positionRow('浮动收益率', im.floatingReturnPct == null ? '—' : '<span class="' + pnlClass(im.floatingReturnPct) + '">' + fmtPct(im.floatingReturnPct, 2) + '</span>', '浮动盈亏 ÷ 持仓成本金额') +
      positionRow('累计已实现盈亏', pnl(im.realizedNative), '累计卖出净额 − 卖出结转成本') +
      positionRow('累计已实现收益率', im.realizedReturnPct == null ? '—' : '<span class="' + pnlClass(im.realizedReturnPct) + '">' + fmtPct(im.realizedReturnPct, 2) + '</span>', '累计已实现盈亏 ÷ 已卖出成本') +
      positionRow('累计现金分红', '<span class="' + pnlClass(im.cashDividendNative) + '">' + money(im.cashDividendNative) + '</span>', im.shareDividendQty > 0 ? '另有 ' + fmtQty(im.shareDividendQty) + ' 份份额分红，按 0 元计入' : '现金分红，已计入累计收益') +
      positionRow('累计标的费用', money(im.feeNative), '单独记录的标的费用') +
      positionRow('累计收益', pnl(im.profitNativeInst), '浮动盈亏 + 累计已实现盈亏 + 累计现金分红 − 累计标的费用') +
      positionRow('累计收益率（按累计买入）', '<span class="' + pnlClass(im.returnPctNative) + '">' + pctOrDash(im.returnPctNative, 2) + '</span>', '累计收益 ÷ 累计买入金额') +
      positionRow('年化收益率（持有期）', ann == null ? '—' : '<span class="' + pnlClass(ann) + '">' + fmtPct(ann, 2) + '</span>', '按持有天数折算 · 仅供参考') +
      positionRow('最大回撤金额', dd == null ? '—' : '<span class="' + pnlClass(dd) + '">' + money(dd) + '</span>', '累计收益曲线峰值回落') +
      positionGroupTitle('交易统计') +
      positionRow('累计买入金额', money(im.totalBuyNative), '成交金额 + 买入费用') +
      positionRow('累计卖出净额', money(im.totalSellNative), '成交金额 − 卖出费用') +
      positionRow('累计净买入', money(im.totalBuyNative - im.totalSellNative), '累计买入金额 − 累计卖出净额') +
      positionRow('累计交易费用', money(im.totalFeesNative), '买入费用 + 卖出费用 · 已计入已实现盈亏') +
      positionRow('买入 / 卖出笔数', im.buyCount + ' / ' + im.sellCount + ' 笔', '成交记录数量') +
      (weight == null ? '' : positionRow('该标的持仓占比', fmtPct(weight, 2, false), '持仓市值 ÷ 账户总资产')) +
      positionRow('持有天数', im.firstDate ? im.holdingDays + ' 天' : '—', im.firstDate ? '首次买入 ' + im.firstDate : '暂无交易') +
      (inst.market ? positionRow('行情来源', esc('腾讯行情 · ' + (inst.market.label || '') + ' ' + (inst.market.symbol || '')), inst.market.lastUpdated ? '最近同步 ' + inst.market.lastUpdated : '尚未同步，可点击刷新行情') : '') +
    '</div></div>';
}

function instrumentDrawdown(im) {
  const series = instrumentProfitSeries(im, 0);
  if (!series || series.length < 2) return null;
  let peak = -Infinity, maxDd = 0;
  series.forEach(p => {
    if (p.value > peak) peak = p.value;
    if (Number.isFinite(peak)) maxDd = Math.min(maxDd, p.value - peak);
  });
  return maxDd;
}

function positionRow(label, value, sub) {
  return '<div class="position-row"><div class="l">' + esc(label) + (sub ? '<div style="font-size:8px;color:var(--faint);margin-top:2px">' + esc(sub) + '</div>' : '') + '</div><div class="v">' + value + '</div></div>';
}

function instrumentChartCard(im) {
  const inst = im.inst;
  const isFund = /^jj/.test(String((inst.market && inst.market.code) || ''));
  const period = Number(ui.instrumentPeriod == null ? 365 : ui.instrumentPeriod);
  const accList = accPriceRange(inst.id, period || 0);
  const hasAcc = accList.length > 2;
  const mode = ui.instrumentChartMode === 'profit' ? 'profit'
    : (ui.instrumentChartMode === 'acc' && hasAcc) ? 'acc' : 'price';
  const labels = { 30: '近1月', 90: '近3月', 365: '近1年', 0: '全部' };
  const list = priceSeriesRange(inst.id, period || 0);
  let chartHTML = '', metricsHTML = '', rangeText = '';
  if (mode === 'acc') {
    const startAcc = accList[0][1] || 1;
    const endAcc = accList[accList.length - 1][1];
    let peak = -Infinity, maxDd = 0;
    accList.forEach(([d, p]) => { if (p > peak) peak = p; if (peak > 0) maxDd = Math.min(maxDd, p / peak - 1); });
    const ret = startAcc > 0 ? endAcc / startAcc - 1 : 0;
    const days = Math.max(1, daysBetween(accList[0][0], accList[accList.length - 1][0]));
    const annualized = Math.pow(Math.max(0.0001, endAcc / startAcc), 365 / days) - 1;
    const points = accList.map(([d, p]) => ({ date: d, value: p }));
    const accMarkers = recordsForInstrument(inst.id).filter(r => r.type === 'buy' || r.type === 'sell').map(r => ({ date: r.date, type: r.type }));
    chartHTML = lineChartHTML({
      points, mode: 'price', currency: inst.currency,
      color: inst.color || '#ff9f45',
      height: 174, baseline: false, aria: '标的累计净值曲线', markers: accMarkers
    });
    rangeText = dateRangeLabel(accList[0][0], accList[accList.length - 1][0]);
    metricsHTML = '<div class="metrics">' +
      '<div class="metric"><div class="lab">区间累计涨幅</div><div class="val ' + pnlClass(ret) + '">' + fmtPct(ret, 2) + '</div><div class="sub">含分红</div></div>' +
      '<div class="metric"><div class="lab">区间最大回撤率</div><div class="val loss">' + fmtPct(maxDd, 2) + '</div><div class="sub">累计净值</div></div>' +
      '<div class="metric"><div class="lab">区间年化涨幅</div><div class="val ' + pnlClass(annualized) + '">' + fmtPct(annualized, 2) + '</div><div class="sub">含分红</div></div>' +
      '<div class="metric"><div class="lab">最新累计净值</div><div class="val">' + fmtNumber(endAcc, { decimals: 4 }) + '</div><div class="sub">' + inst.currency + '</div></div>' +
    '</div>';
  } else if (mode === 'profit') {
    const series = instrumentProfitSeries(im);
    if (series.length > 1) {
      let peak = -Infinity, maxDd = 0;
      series.forEach(p => { if (p.value > peak) peak = p.value; if (Number.isFinite(peak)) maxDd = Math.min(maxDd, p.value - peak); });
      const finalProfit = im.profitNativeInst;
      const color = finalProfit >= 0 ? '#ff5d6c' : '#35d39a';
      chartHTML = lineChartHTML({
        points: series, mode: 'amount', currency: inst.currency,
        color, height: 174, baseline: true, aria: '标的累计收益曲线'
      });
      rangeText = dateRangeLabel(series[0].date, series[series.length - 1].date);
      metricsHTML = '<div class="metrics">' +
        '<div class="metric"><div class="lab">累计收益</div><div class="val ' + pnlClass(finalProfit) + '">' + fmtMoney(finalProfit, { currency: inst.currency }) + '</div></div>' +
        '<div class="metric"><div class="lab">最大回撤金额</div><div class="val loss">' + fmtMoney(maxDd, { currency: inst.currency }) + '</div></div>' +
        '<div class="metric"><div class="lab">浮动盈亏</div><div class="val ' + pnlClass(im.unrealizedNativeInst) + '">' + fmtMoney(im.unrealizedNativeInst, { currency: inst.currency }) + '</div></div>' +
        '<div class="metric"><div class="lab">累计已实现盈亏</div><div class="val ' + pnlClass(im.realizedNative) + '">' + fmtMoney(im.realizedNative, { currency: inst.currency }) + '</div></div>' +
      '</div>';
    } else {
      chartHTML = chartEmptyHTML('还没有足够的累计收益数据', 174);
    }
  } else if (list.length > 2) {
    const startPrice = list[0][1] || 1;
    const endPrice = list[list.length - 1][1];
    let peak = -Infinity, maxDd = 0;
    list.forEach(([d, p]) => { if (p > peak) peak = p; if (peak > 0) maxDd = Math.min(maxDd, p / peak - 1); });
    const ret = startPrice > 0 ? endPrice / startPrice - 1 : 0;
    const days = Math.max(1, daysBetween(list[0][0], list[list.length - 1][0]));
    const annualized = Math.pow(Math.max(0.0001, endPrice / startPrice), 365 / days) - 1;
    const points = list.map(([d, p]) => ({ date: d, value: p }));
    const tradeMarkers = recordsForInstrument(inst.id).filter(r => r.type === 'buy' || r.type === 'sell').map(r => ({ date: r.date, type: r.type }));
    chartHTML = lineChartHTML({
      points, mode: 'price', currency: inst.currency,
      color: inst.color || '#ff9f45',
      height: 174, baseline: false, aria: '标的价格曲线', markers: tradeMarkers
    });
    rangeText = dateRangeLabel(list[0][0], list[list.length - 1][0]);
    metricsHTML = '<div class="metrics">' +
      '<div class="metric"><div class="lab">区间涨跌幅</div><div class="val ' + pnlClass(ret) + '">' + fmtPct(ret, 2) + '</div></div>' +
      '<div class="metric"><div class="lab">区间最大回撤率</div><div class="val loss">' + fmtPct(maxDd, 2) + '</div></div>' +
      '<div class="metric"><div class="lab">区间年化涨跌幅</div><div class="val ' + pnlClass(annualized) + '">' + fmtPct(annualized, 2) + '</div></div>' +
      '<div class="metric"><div class="lab">最新' + (isFund ? '净值' : '价') + '</div><div class="val">' + fmtPrice(endPrice, inst.currency) + '</div></div>' +
    '</div>';
  } else {
    chartHTML = chartEmptyHTML(inst.market ? '正在获取历史行情…' : '还没有足够的价格历史', 174);
  }
  const chartTitle = mode === 'profit' ? '累计收益' : mode === 'acc' ? '累计净值' : (isFund ? '单位净值走势' : '价格走势');
  const modeBtns = [['price', isFund ? '单位净值' : '价格']]
    .concat(hasAcc ? [['acc', '累计净值']] : [])
    .concat([['profit', '累计收益']])
    .map(([v, t]) => '<button class="seg ' + (mode === v ? 'active' : '') + '" data-action="set-instrument-chart-mode" data-value="' + v + '">' + t + '</button>').join('');
  return '<div class="detail-chart-card instrument-chart">' +
    '<div class="chart-head"><div><h2>' + chartTitle + '</h2><div class="sub">' + (rangeText || '暂无数据') + '</div></div></div>' +
    chartHTML + metricsHTML +
    '<div class="period-row"><div class="segmented small">' + [30, 90, 365, 0].map(d => '<button class="seg ' + (period === d ? 'active' : '') + '" data-action="set-instrument-period" data-value="' + d + '">' + labels[d] + '</button>').join('') + '</div>' +
      '<div class="segmented small chart-toggle">' + modeBtns + '</div></div>' +
  '</div>';
}
