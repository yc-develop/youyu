/* =========================================================
   02 · 演示数据 / 账本种子
   ========================================================= */
let state = null;
let demoMode = false;
let ui = {};
let chartRegistry = {};
let chartSeq = 0;
let renderSeq = 0;

const SEED_ACCOUNTS = [
  { id: 'alipay',    name: '支付宝',     type: 'payment', typeName: '支付账户', currency: 'CNY', color: '#1677ff', color2: '#3f93ff', icon: '支', note: '余额与余额宝' },
  { id: 'wechat',    name: '微信钱包',   type: 'payment', typeName: '支付账户', currency: 'CNY', color: '#27b768', color2: '#0f8c48', icon: '微', note: '零钱与零钱通' },
  { id: 'cash',      name: '现金',       type: 'cash',    typeName: '现金',     currency: 'CNY', color: '#c69236', color2: '#926321', icon: '现', note: '随身现金' },
  { id: 'boc',       name: '中国银行',   type: 'bank',    typeName: '银行账户', currency: 'CNY', color: '#c23b32', color2: '#8d251f', icon: '中', note: '活期储蓄 · 主账户' },
  { id: 'cmb',       name: '招商银行',   type: 'bank',    typeName: '银行账户', currency: 'CNY', color: '#d4382e', color2: '#8e1f18', icon: '招', note: '活期与黄金账户' },
  { id: 'alipayfund', name: '支付宝基金', type: 'fund',   typeName: '基金账户', currency: 'CNY', color: '#ff6b35', color2: '#d84a23', icon: '基', note: '场外基金' },
  { id: 'tiantian',  name: '天天基金',   type: 'fund',    typeName: '基金账户', currency: 'CNY', color: '#f59e0b', color2: '#b45309', icon: '天', note: '场外基金 · 组合' },
  { id: 'deposit',   name: '银行定存',   type: 'deposit', typeName: '存款',     currency: 'CNY', color: '#6d7cff', color2: '#4453c7', icon: '定', note: '大额存单' },
  { id: 'longbridge', name: '长桥证券',  type: 'broker',  typeName: '证券账户', currency: 'USD', color: '#ff7a00', color2: '#ca5600', icon: '长', note: '美股 · 美元' },
  { id: 'futu',      name: '富途牛牛',   type: 'broker',  typeName: '证券账户', currency: 'HKD', color: '#2b6bf3', color2: '#1745b6', icon: '富', note: '港股 · 港币' },
  { id: 'zhongan',   name: '众安银行',   type: 'bank',    typeName: '银行账户', currency: 'HKD', color: '#00a9e0', color2: '#0077a8', icon: '众', note: '港币定存' },
  { id: 'okx',       name: '欧易',       type: 'broker',  typeName: '证券账户', currency: 'USDT', color: '#f7931a', color2: '#b86b0a', icon: '欧', note: '加密资产 · USDT 计价' },
  { id: 'jpy',       name: '日元现金',   type: 'cash',    typeName: '现金',     currency: 'JPY', color: '#bc002d', color2: '#8a0020', icon: '円', note: '赴日备用金' },
  { id: 'hsbc',      name: '汇丰香港',   type: 'bank',    typeName: '银行账户', currency: 'HKD', color: '#b71c1c', color2: '#7f1212', icon: '汇', note: '养卡 · 不动' }
];

const SEED_INSTRUMENTS = {
  alipay: [
    { id: 'yuebao', name: '余额宝', symbol: 'YEB', cls: 'moneyFund', currency: 'CNY', color: '#1677ff', color2: '#3f93ff', note: '货币基金 · 随时可取' }
  ],
  wechat: [
    { id: 'lqt', name: '零钱通', symbol: 'LQT', cls: 'moneyFund', currency: 'CNY', color: '#27b768', color2: '#0f8c48', note: '货币基金 · 随时可取' }
  ],
  cash: [],
  boc: [],
  cmb: [
    { id: 'zhaozhaobao', name: '朝朝宝', symbol: 'ZZB', cls: 'moneyFund', currency: 'CNY', color: '#e94b3c', color2: '#b33225', note: '货币基金 · 招行' },
    { id: 'gold9999', name: '黄金9999', symbol: 'AU9999', cls: 'gold', currency: 'CNY', color: '#f2c45c', color2: '#c69a37', note: '上金所 · 元/克', market: { provider: 'eastmoney', code: '118.au9999', marketType: 'SGE', label: '上金所', symbol: 'AU9999', currency: 'CNY', cls: 'gold' } }
  ],
  alipayfund: [
    { id: 'bond_yfd', name: '易方达稳健收益债券A', symbol: '110007', cls: 'bondFund', currency: 'CNY', color: '#5b8cff', color2: '#365fd6', note: '中低风险 · 债券型', market: { provider: 'tencent', code: 'jj110007', marketType: 'FUND', label: '场外基金', symbol: '110007', currency: 'CNY', cls: 'bondFund' } },
    { id: 'bond_cmbi', name: '招商产业债券A', symbol: '217022', cls: 'bondFund', currency: 'CNY', color: '#7c9cff', color2: '#4a63c4', note: '中低风险 · 产业债', market: { provider: 'tencent', code: 'jj217022', marketType: 'FUND', label: '场外基金', symbol: '217022', currency: 'CNY', cls: 'bondFund' } },
    { id: 'idx_hs300', name: '华夏沪深300ETF联接A', symbol: '000051', cls: 'equityFund', currency: 'CNY', color: '#ff9f45', color2: '#d97823', note: '宽基指数', market: { provider: 'tencent', code: 'jj000051', marketType: 'FUND', label: '场外基金', symbol: '000051', currency: 'CNY', cls: 'equityFund' } },
    { id: 'idx_ndx100', name: '天弘纳斯达克100指数A', symbol: '018043', cls: 'equityFund', currency: 'CNY', color: '#b18cff', color2: '#7448d6', note: 'QDII · 美股指数', market: { provider: 'tencent', code: 'jj018043', marketType: 'FUND', label: '场外基金', symbol: '018043', currency: 'CNY', cls: 'equityFund' } }
  ],
  tiantian: [
    { id: 'bond_bs', name: '博时中债1-3年国开行A', symbol: '007147', cls: 'bondFund', currency: 'CNY', color: '#38bdf8', color2: '#0e7fa8', note: '利率债 · 中短久期', market: { provider: 'tencent', code: 'jj007147', marketType: 'FUND', label: '场外基金', symbol: '007147', currency: 'CNY', cls: 'bondFund' } },
    { id: 'bond_ph', name: '鹏华添泽120天滚动持有债券A', symbol: '023068', cls: 'bondFund', currency: 'CNY', color: '#43d6b0', color2: '#1f9b7c', note: '滚动持有 · 债券型', market: { provider: 'tencent', code: 'jj023068', marketType: 'FUND', label: '场外基金', symbol: '023068', currency: 'CNY', cls: 'bondFund' } },
    { id: 'mix_ax', name: '安信稳健增值混合A', symbol: '001316', cls: 'equityFund', currency: 'CNY', color: '#ff7aa2', color2: '#c74d74', note: '二级债基 · 含少量权益', market: { provider: 'tencent', code: 'jj001316', marketType: 'FUND', label: '场外基金', symbol: '001316', currency: 'CNY', cls: 'equityFund' } },
    { id: 'idx_zz500', name: '南方中证500ETF联接A', symbol: '160119', cls: 'equityFund', currency: 'CNY', color: '#87c38f', color2: '#4f8a5b', note: '中盘指数', market: { provider: 'tencent', code: 'jj160119', marketType: 'FUND', label: '场外基金', symbol: '160119', currency: 'CNY', cls: 'equityFund' } },
    { id: 'qdii_js', name: '嘉实美国成长股票(QDII)', symbol: '000043', cls: 'equityFund', currency: 'CNY', color: '#f2c45c', color2: '#c69a37', note: 'QDII · 美股成长', market: { provider: 'tencent', code: 'jj000043', marketType: 'FUND', label: '场外基金', symbol: '000043', currency: 'CNY', cls: 'equityFund' } }
  ],
  deposit: [
    { id: 'cd', name: '三年期大额存单', symbol: 'CD', cls: 'deposit', currency: 'CNY', color: '#6d7cff', color2: '#4453c7', note: '年化 2.90% · 到期 2028' }
  ],
  longbridge: [
    { id: 'aapl', name: '苹果', symbol: 'AAPL', cls: 'stock', currency: 'USD', color: '#c9d1d9', color2: '#6e7681', note: 'Apple Inc.', market: { provider: 'tencent', code: 'usAAPL', marketType: 'US', label: '美股', symbol: 'AAPL', currency: 'USD', cls: 'stock' } },
    { id: 'tsla', name: '特斯拉', symbol: 'TSLA', cls: 'stock', currency: 'USD', color: '#ef4444', color2: '#991b1b', note: 'Tesla, Inc.', market: { provider: 'tencent', code: 'usTSLA', marketType: 'US', label: '美股', symbol: 'TSLA', currency: 'USD', cls: 'stock' } },
    { id: 'voo', name: 'VOO 标普500ETF', symbol: 'VOO', cls: 'etf', currency: 'USD', color: '#b18cff', color2: '#7448d6', note: 'Vanguard S&P 500', market: { provider: 'tencent', code: 'usVOO', marketType: 'US', label: '美股', symbol: 'VOO', currency: 'USD', cls: 'etf' } },
    { id: 'vea', name: 'VEA 发达市场ETF', symbol: 'VEA', cls: 'etf', currency: 'USD', color: '#5b8cff', color2: '#365fd6', note: 'Vanguard 发达市场（除美国）', market: { provider: 'tencent', code: 'usVEA', marketType: 'US', label: '美股', symbol: 'VEA', currency: 'USD', cls: 'etf' } },
    { id: 'vwo', name: 'VWO 新兴市场ETF', symbol: 'VWO', cls: 'etf', currency: 'USD', color: '#43d6b0', color2: '#1f9b7c', note: 'Vanguard 新兴市场', market: { provider: 'tencent', code: 'usVWO', marketType: 'US', label: '美股', symbol: 'VWO', currency: 'USD', cls: 'etf' } },
    { id: 'nvda', name: '英伟达', symbol: 'NVDA', cls: 'stock', currency: 'USD', color: '#76b900', color2: '#4c7a00', note: 'NVIDIA Corp.', market: { provider: 'tencent', code: 'usNVDA', marketType: 'US', label: '美股', symbol: 'NVDA', currency: 'USD', cls: 'stock' } },
    { id: 'qqq', name: 'QQQ 纳指100ETF', symbol: 'QQQ', cls: 'etf', currency: 'USD', color: '#ff9f45', color2: '#d97823', note: 'Invesco QQQ Trust', market: { provider: 'tencent', code: 'usQQQ', marketType: 'US', label: '美股', symbol: 'QQQ', currency: 'USD', cls: 'etf' } },
    { id: 'msft', name: '微软', symbol: 'MSFT', cls: 'stock', currency: 'USD', color: '#00a4ef', color2: '#0076ad', note: 'Microsoft Corp.', market: { provider: 'tencent', code: 'usMSFT', marketType: 'US', label: '美股', symbol: 'MSFT', currency: 'USD', cls: 'stock' } }
  ],
  futu: [
    { id: 'tencent', name: '腾讯控股', symbol: '0700.HK', cls: 'stock', currency: 'HKD', color: '#3b82f6', color2: '#1e40af', note: 'Tencent Holdings', market: { provider: 'tencent', code: 'hk00700', marketType: 'HK', label: '港股', symbol: '00700', currency: 'HKD', cls: 'stock' } },
    { id: 'xiaomi', name: '小米集团-W', symbol: '1810.HK', cls: 'stock', currency: 'HKD', color: '#f59e0b', color2: '#b45309', note: 'Xiaomi Corporation', market: { provider: 'tencent', code: 'hk01810', marketType: 'HK', label: '港股', symbol: '01810', currency: 'HKD', cls: 'stock' } },
    { id: 'hstech', name: '恒生科技ETF', symbol: '03033.HK', cls: 'etf', currency: 'HKD', color: '#8b5cf6', color2: '#6d3fd4', note: '南方恒生科技', market: { provider: 'tencent', code: 'hk03033', marketType: 'HK', label: '港股', symbol: '03033', currency: 'HKD', cls: 'etf' } }
  ],
  zhongan: [
    { id: 'za_dep', name: '众安定存1年', symbol: 'ZA-DEP', cls: 'deposit', currency: 'HKD', color: '#00a9e0', color2: '#0077a8', note: '港币定存 · 年化 3.36%' }
  ],
  okx: [
    { id: 'btc', name: '比特币', symbol: 'BTC', cls: 'crypto', currency: 'USDT', color: '#f7931a', color2: '#b86b0a', note: 'BTC / USDT' },
    { id: 'eth', name: '以太坊', symbol: 'ETH', cls: 'crypto', currency: 'USDT', color: '#627eea', color2: '#3f57b3', note: 'ETH / USDT' }
  ],
  jpy: [],
  hsbc: []
};

const SEED_MARKET_MAP = (() => {
  const map = {};
  Object.keys(SEED_INSTRUMENTS).forEach(acc => (SEED_INSTRUMENTS[acc] || []).forEach(inst => {
    if (inst.market) map[inst.id] = inst.market;
  }));
  return map;
})();

const SEED_SPECS = {
  alipay: {
    targetCash: 12000,
    flows: [{ offset: -150, type: 'deposit', amount: 20000, note: '工资转入' }],
    buys: [{ inst: 'yuebao', offset: -330, qty: 253215, note: '余额转入' }],
    sells: [], incomes: []
  },
  wechat: {
    targetCash: 6800,
    flows: [],
    buys: [{ inst: 'lqt', offset: -300, qty: 176700, note: '零钱转入' }],
    sells: [], incomes: []
  },
  cash: {
    targetCash: 8000,
    flows: [{ offset: -30, type: 'deposit', amount: 3000, note: '备用金补充' }],
    buys: [], sells: [], incomes: []
  },
  boc: {
    targetCash: 2257078.2,
    flows: [
      { offset: -200, type: 'deposit', amount: 60000, note: '奖金入账' },
      { offset: -55, type: 'withdraw', amount: 35000, note: '家庭支出' }
    ],
    buys: [], sells: [],
    incomes: [{ offset: -35, type: 'interest', amount: 8420.6, note: '活期结息' }]
  },
  cmb: {
    targetCash: 300000,
    flows: [{ offset: -120, type: 'deposit', amount: 80000, note: '转入招行' }],
    buys: [
      { inst: 'zhaozhaobao', offset: -320, qty: 157760, note: '活期转入货基' },
      { inst: 'gold9999', offset: -260, qty: 520.89, note: '黄金定投' }
    ],
    sells: [], incomes: []
  },
  alipayfund: {
    targetCash: 3800,
    flows: [],
    buys: [
      { inst: 'bond_yfd', offset: -360, qty: 641540, note: '首次建仓' },
      { inst: 'bond_cmbi', offset: -300, qty: 436364, note: '债券配置' },
      { inst: 'idx_hs300', offset: -300, qty: 400000, note: '指数定投' },
      { inst: 'idx_hs300', offset: -140, qty: 155556, note: '逢低加仓' },
      { inst: 'idx_ndx100', offset: -280, qty: 777778, note: '海外指数定投' }
    ],
    sells: [],
    incomes: [{ offset: -20, inst: 'bond_yfd', type: 'dividend', amount: 12860.4, note: '债券基金分红' }]
  },
  tiantian: {
    targetCash: 2600,
    flows: [],
    buys: [
      { inst: 'bond_bs', offset: -350, qty: 440367, note: '利率债配置' },
      { inst: 'bond_ph', offset: -330, qty: 368932, note: '滚动持有债基' },
      { inst: 'mix_ax', offset: -310, qty: 263830, note: '二级债基' },
      { inst: 'idx_zz500', offset: -290, qty: 227027, note: '中盘指数' },
      { inst: 'qdii_js', offset: -270, qty: 195876, note: '美股成长配置' }
    ],
    sells: [],
    incomes: [{ offset: -18, inst: 'idx_zz500', type: 'dividend', amount: 9240.8, note: '指数基金分红' }]
  },
  deposit: {
    targetCash: 1200,
    flows: [],
    buys: [{ inst: 'cd', offset: -468, qty: 1, note: '大额存单存入' }],
    sells: [], incomes: []
  },
  longbridge: {
    targetCash: 18500,
    flows: [{ offset: -100, type: 'deposit', amount: 8000, note: '换汇转入' }],
    buys: [
      { inst: 'aapl', offset: -340, qty: 130, note: '分批建仓' },
      { inst: 'aapl', offset: -160, qty: 20, note: '加仓' },
      { inst: 'tsla', offset: -300, qty: 70, note: '首次建仓' },
      { inst: 'voo', offset: -260, qty: 210, note: '长期配置' },
      { inst: 'vea', offset: -240, qty: 1000, note: '发达市场配置' },
      { inst: 'vwo', offset: -220, qty: 850, note: '新兴市场配置' },
      { inst: 'nvda', offset: -200, qty: 350, note: 'AI 仓位' },
      { inst: 'qqq', offset: -180, qty: 160, note: '纳指定投' },
      { inst: 'msft', offset: -160, qty: 95, note: '科技龙头' }
    ],
    sells: [
      { inst: 'aapl', offset: -50, qty: 6, note: '部分止盈' },
      { inst: 'tsla', offset: -30, qty: 5, note: '减仓' }
    ],
    incomes: [{ offset: -25, inst: 'aapl', type: 'dividend', amount: 428.4, note: 'AAPL 股息' }],
    extras: [{ offset: -95, type: 'fx', fromCcy: 'CNY', toCcy: 'USD', fromAmount: 50000, toAmount: 7012.5, fxRate: 7.13, note: '换汇 CNY → USD' }]
  },
  futu: {
    targetCash: 46000,
    flows: [],
    buys: [
      { inst: 'tencent', offset: -350, qty: 800, note: '核心持仓' },
      { inst: 'tencent', offset: -170, qty: 120, note: '加仓' },
      { inst: 'xiaomi', offset: -220, qty: 4200, note: '首次建仓' },
      { inst: 'xiaomi', offset: -100, qty: 800, note: '加仓' },
      { inst: 'hstech', offset: -150, qty: 28000, note: '港股科技配置' }
    ],
    sells: [
      { inst: 'tencent', offset: -70, qty: 60, note: '部分止盈' },
      { inst: 'xiaomi', offset: -20, qty: 400, note: '调仓' }
    ],
    incomes: [{ offset: -90, inst: 'tencent', type: 'dividend', amount: 6800, note: '腾讯股息' }]
  },
  zhongan: {
    targetCash: 500,
    flows: [],
    buys: [{ inst: 'za_dep', offset: -200, qty: 1, note: '港币定存存入' }],
    sells: [], incomes: []
  },
  okx: {
    targetCash: 1200,
    flows: [],
    buys: [
      { inst: 'btc', offset: -300, qty: 1.5, note: '定投' },
      { inst: 'eth', offset: -250, qty: 20, note: '定投' }
    ],
    sells: [], incomes: []
  },
  jpy: {
    targetCash: 1200000,
    flows: [{ offset: -400, type: 'deposit', amount: 1200000, note: '赴日备用金' }],
    buys: [], sells: [], incomes: []
  },
  hsbc: {
    targetCash: 10000,
    flows: [{ offset: -400, type: 'deposit', amount: 10000, note: '养卡保证金' }],
    buys: [], sells: [], incomes: []
  }
};

const SEED_PRICES = {
  yuebao:    { current: 1.0268, startFactor: 0.987, vol: 0.00016, drift: 0.00004, kind: 'money' },
  lqt:       { current: 1.0187, startFactor: 0.982, vol: 0.00014, drift: 0.00004, kind: 'money' },
  zhaozhaobao: { current: 1.0142, startFactor: 0.991, vol: 0.00013, drift: 0.00004, kind: 'money' },
  bond_yfd:  { current: 1.2470, startFactor: 0.938, vol: 0.0011, drift: 0.00012, kind: 'fund' },
  bond_cmbi: { current: 1.6500, startFactor: 0.940, vol: 0.0013, drift: 0.00014, kind: 'fund' },
  bond_bs:   { current: 1.0900, startFactor: 0.960, vol: 0.0009, drift: 0.00010, kind: 'fund' },
  bond_ph:   { current: 1.0300, startFactor: 0.985, vol: 0.0007, drift: 0.00011, kind: 'fund' },
  mix_ax:    { current: 2.3500, startFactor: 0.860, vol: 0.0040, drift: 0.00030, kind: 'fund' },
  idx_hs300: { current: 1.6200, startFactor: 0.820, vol: 0.0120, drift: 0.00040, kind: 'fund' },
  idx_ndx100:{ current: 1.3500, startFactor: 0.720, vol: 0.0140, drift: 0.00070, kind: 'fund' },
  idx_zz500: { current: 1.8500, startFactor: 0.840, vol: 0.0130, drift: 0.00035, kind: 'fund' },
  qdii_js:   { current: 4.8500, startFactor: 0.700, vol: 0.0140, drift: 0.00075, kind: 'fund' },
  gold9999:  { current: 806.32, startFactor: 0.720, vol: 0.0060, drift: 0.00060, kind: 'stock' },
  cd:        { current: 2000000, startFactor: 0.960, vol: 0, drift: 0, kind: 'deposit' },
  aapl:      { current: 238.42, startFactor: 0.635, vol: 0.0170, drift: 0.00070, kind: 'stock' },
  tsla:      { current: 262.35, startFactor: 0.880, vol: 0.0270, drift: 0.00025, kind: 'stock' },
  voo:       { current: 588.20, startFactor: 0.760, vol: 0.0085, drift: 0.00055, kind: 'stock' },
  vea:       { current: 62.50,  startFactor: 0.780, vol: 0.0090, drift: 0.00045, kind: 'stock' },
  vwo:       { current: 48.30,  startFactor: 0.760, vol: 0.0110, drift: 0.00045, kind: 'stock' },
  nvda:      { current: 145.60, startFactor: 0.520, vol: 0.0230, drift: 0.00100, kind: 'stock' },
  qqq:       { current: 520.40, startFactor: 0.740, vol: 0.0100, drift: 0.00065, kind: 'stock' },
  msft:      { current: 430.20, startFactor: 0.780, vol: 0.0120, drift: 0.00055, kind: 'stock' },
  tencent:   { current: 612.00, startFactor: 0.700, vol: 0.0160, drift: 0.00055, kind: 'stock' },
  xiaomi:    { current: 46.80,  startFactor: 0.500, vol: 0.0250, drift: 0.00080, kind: 'stock' },
  hstech:    { current: 5.42,   startFactor: 0.640, vol: 0.0180, drift: 0.00050, kind: 'stock' },
  btc:       { current: 96500,  startFactor: 0.560, vol: 0.0300, drift: 0.00110, kind: 'stock' },
  eth:       { current: 3250,   startFactor: 0.480, vol: 0.0350, drift: 0.00120, kind: 'stock' },
  za_dep:    { current: 300000, startFactor: 0.970, vol: 0, drift: 0, kind: 'deposit' }
};

const SEED_RATES = { CNY: 1, USD: 7.12, HKD: 0.912, JPY: 0.0475, EUR: 7.76, GBP: 9.08, USDT: 7.11 };
const DEMO_SEED_VERSION = 2;

function seedDate(offset) { return addDays(todayKey(), offset); }

function makePriceSeries(spec, days) {
  const n = days || 501;
  const rng = makeRng((spec.current * 1000 + spec.vol * 100000 + spec.startFactor * 10000) | 0);
  let values = [1];
  if (spec.kind === 'deposit') {
    const start = spec.current * spec.startFactor;
    for (let i = 1; i < n; i++) values.push(start + (spec.current - start) * (i / (n - 1)));
  } else {
    for (let i = 1; i < n; i++) {
      const shock = gaussian(rng);
      let r = spec.drift + spec.vol * shock;
      if (r < -0.09) r = -0.09;
      if (r > 0.09) r = 0.09;
      values.push(values[i - 1] * (1 + r));
    }
    const scale = spec.current / values[n - 1];
    values = values.map(v => v * scale);
  }
  const start = seedDate(-(n - 1));
  const out = [];
  for (let i = 0; i < n; i++) {
    const key = addDays(start, i);
    const wd = parseDay(key).getDay();
    let v = values[i];
    if (spec.kind === 'stock' && (wd === 0 || wd === 6) && i > 0 && i < n - 1) v = out[i - 1][1];
    if (i === n - 1) v = spec.current;
    const rounded = v < 10 ? round(v, 4) : v < 1000 ? round(v, 2) : Math.round(v);
    out.push([key, rounded]);
  }
  return out;
}

function makeFxSeries(ccy, current, days) {
  const n = days || 501;
  const rng = makeRng((current * 100000 + ccy.charCodeAt(0) * 31) | 0);
  let vals = [current];
  const vol = ccy === 'JPY' ? 0.0025 : ccy === 'USDT' ? 0.0004 : 0.0018;
  for (let i = 1; i < n; i++) {
    const back = current / vals[0];
    const meanPull = (1 - back) * 0.0008;
    const r = meanPull + vol * gaussian(rng);
    vals.push(vals[i - 1] / (1 + r));
  }
  const start = seedDate(-(n - 1));
  const chronological = vals.slice().reverse();
  return chronological.map((v, i) => [addDays(start, i), round(v, ccy === 'JPY' ? 5 : 4)]);
}

function seriesPriceAt(series, key) {
  let last = null;
  for (let i = 0; i < series.length; i++) {
    if (series[i][0] <= key) last = series[i][1];
    else break;
  }
  return last == null ? (series[0] ? series[0][1] : 0) : last;
}
function seriesFxAt(series, key) {
  if (!series) return 1;
  let last = null;
  for (let i = 0; i < series.length; i++) {
    if (series[i][0] <= key) last = series[i][1];
    else break;
  }
  return last == null ? (series[0] ? series[0][1] : 1) : last;
}

function buildSeed() {
  const accounts = SEED_ACCOUNTS.map(a => Object.assign({}, a, {
    id: a.id,
    demo: true,
    instruments: (SEED_INSTRUMENTS[a.id] || []).map(x => Object.assign({}, x, { id: x.id, accountId: a.id, demo: true }))
  }));
  const seriesPrices = {};
  Object.keys(SEED_INSTRUMENTS).forEach(accId => {
    (SEED_INSTRUMENTS[accId] || []).forEach(inst => {
      seriesPrices[inst.id] = makePriceSeries(SEED_PRICES[inst.id], 501);
    });
  });
  const fxHistory = {};
  Object.keys(SEED_RATES).forEach(ccy => {
    if (ccy === 'CNY') return;
    fxHistory[ccy] = makeFxSeries(ccy, SEED_RATES[ccy], 501);
  });
  const records = [];
  const addRecord = r => {
    records.push(Object.assign({
      id: uid('rec'),
      date: todayKey(),
      type: 'deposit',
      accountId: '',
      instrumentId: null,
      amount: 0,
      qty: 0,
      price: 0,
      fee: 0,
      fxRate: 1,
      note: '',
      createdAt: nowISO()
    }, r));
  };
  const instById = {};
  accounts.forEach(a => a.instruments.forEach(i => { instById[i.id] = { inst: i, account: a }; }));

  accounts.forEach(account => {
    const spec = SEED_SPECS[account.id] || { targetCash: 0, flows: [], buys: [], sells: [], incomes: [] };
    let buyCost = 0, sellProceeds = 0, income = 0, otherDeposits = 0, withdrawals = 0;

    (spec.flows || []).forEach(f => {
      if (f.type === 'deposit') otherDeposits += f.amount;
      if (f.type === 'withdraw') withdrawals += f.amount;
    });
    (spec.incomes || []).forEach(inc => { income += inc.amount; });

    (spec.buys || []).forEach(b => {
      const rec = instById[b.inst];
      if (!rec) return;
      const d = seedDate(b.offset);
      const price = seriesPriceAt(seriesPrices[b.inst], d);
      const amount = round(b.qty * price, 2);
      const fee = rec.inst.cls === 'stock' || rec.inst.cls === 'etf' ? Math.max(1, round(amount * 0.0004, 2)) : 0;
      buyCost += amount + fee;
      addRecord({
        date: d, type: 'buy', accountId: account.id, instrumentId: b.inst,
        amount, qty: b.qty, price, fee,
        fxRate: account.currency === 'CNY' ? 1 : seriesFxAt(fxHistory[account.currency], d),
        note: b.note || '买入'
      });
    });

    (spec.sells || []).forEach(s => {
      const rec = instById[s.inst];
      if (!rec) return;
      const d = seedDate(s.offset);
      const price = seriesPriceAt(seriesPrices[s.inst], d);
      const amount = round(s.qty * price, 2);
      const fee = rec.inst.cls === 'stock' || rec.inst.cls === 'etf' ? Math.max(1, round(amount * 0.0004, 2)) : 0;
      sellProceeds += amount - fee;
      addRecord({
        date: d, type: 'sell', accountId: account.id, instrumentId: s.inst,
        amount, qty: s.qty, price, fee,
        fxRate: account.currency === 'CNY' ? 1 : seriesFxAt(fxHistory[account.currency], d),
        note: s.note || '卖出'
      });
    });

    (spec.flows || []).forEach(f => {
      addRecord({
        date: seedDate(f.offset), type: f.type, accountId: account.id,
        amount: f.amount, note: f.note || '',
        fxRate: account.currency === 'CNY' ? 1 : seriesFxAt(fxHistory[account.currency], seedDate(f.offset))
      });
    });

    (spec.incomes || []).forEach(inc => {
      addRecord({
        date: seedDate(inc.offset), type: inc.type, accountId: account.id,
        instrumentId: inc.inst || null, amount: inc.amount, note: inc.note || '收益',
        fxRate: account.currency === 'CNY' ? 1 : seriesFxAt(fxHistory[account.currency], seedDate(inc.offset))
      });
    });

    const initial = round(spec.targetCash - otherDeposits + withdrawals + buyCost - sellProceeds - income, 2);
    addRecord({
      date: seedDate(-496), type: 'deposit', accountId: account.id,
      amount: Math.max(initial, 0), note: '初始资金',
      fxRate: account.currency === 'CNY' ? 1 : seriesFxAt(fxHistory[account.currency], seedDate(-496))
    });

    (spec.extras || []).forEach(x => {
      addRecord(Object.assign({}, x, {
        date: seedDate(x.offset), accountId: account.id,
        amount: 0,
        fxRate: x.fxRate || (account.currency === 'CNY' ? 1 : seriesFxAt(fxHistory[account.currency], seedDate(x.offset)))
      }));
    });
  });

  // 月末估值记录（用于详情页时间线）
  accounts.forEach(account => {
    account.instruments.forEach(inst => {
      const cls = inst.cls;
      const isDeposit = cls === 'deposit';
      const isMoney = cls === 'moneyFund';
      const updateOffsets = isDeposit || isMoney ? [-120, -90, -60, -30] : [-150, -90, -45, -15];
      updateOffsets.forEach(off => {
        const d = seedDate(off);
        addRecord({
          date: d, type: 'price', accountId: account.id, instrumentId: inst.id,
          price: seriesPriceAt(seriesPrices[inst.id], d),
          note: isDeposit ? '利息结转' : isMoney ? '收益结转' : '估值更新',
          fxRate: account.currency === 'CNY' ? 1 : seriesFxAt(fxHistory[account.currency], d)
        });
      });
    });
  });

  records.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    const pri = { deposit: 0, buy: 1, sell: 2, dividend: 3, interest: 3, fee: 4, fx: 5, price: 6, withdraw: 7 };
    return (pri[a.type] || 9) - (pri[b.type] || 9);
  });

  const schemes = [
    {
      id: 'scheme_account', name: '账户归属', desc: '按资金所在账户划分',
      groups: [
        { id: 'g_domestic', name: '境内账户', color: '#ff9f45', target: 60, includeAccounts: ['alipay', 'wechat', 'cash', 'boc', 'cmb', 'alipayfund', 'tiantian', 'deposit'], includeClasses: [], includeInstruments: [] },
        { id: 'g_global', name: '境外账户', color: '#5b8cff', target: 40, includeAccounts: ['longbridge', 'futu', 'zhongan', 'okx', 'jpy', 'hsbc'], includeClasses: [], includeInstruments: [] }
      ]
    },
    {
      id: 'scheme_risk', name: '风险属性', desc: '按资金的风险用途划分',
      groups: [
        { id: 'g_liquid', name: '活钱', color: '#43d6b0', target: 5, includeAccounts: ['alipay', 'wechat', 'cash'], includeClasses: [], includeInstruments: [] },
        { id: 'g_steady', name: '稳健投资', color: '#5b8cff', target: 35, includeAccounts: ['boc', 'cmb', 'deposit', 'zhongan', 'jpy', 'hsbc'], includeClasses: [], includeInstruments: [] },
        { id: 'g_risk', name: '风险投资', color: '#ff5d6c', target: 60, includeAccounts: ['alipayfund', 'tiantian', 'longbridge', 'futu', 'okx'], includeClasses: [], includeInstruments: [] }
      ]
    },
    {
      id: 'scheme_four', name: '四笔钱', desc: '日常 / 保命 / 稳健 / 进取',
      groups: [
        { id: 'g_spend', name: '日常开销', color: '#43d6b0', target: 10, includeAccounts: ['alipay', 'wechat', 'cash'], includeClasses: [], includeInstruments: [] },
        { id: 'g_safe', name: '保命钱', color: '#7c9cff', target: 15, includeAccounts: ['boc', 'cmb', 'zhongan', 'hsbc'], includeClasses: [], includeInstruments: [] },
        { id: 'g_steady2', name: '稳健增值', color: '#f2c45c', target: 35, includeAccounts: ['deposit', 'alipayfund', 'tiantian'], includeClasses: [], includeInstruments: [] },
        { id: 'g_grow', name: '长期进取', color: '#ff5d6c', target: 40, includeAccounts: ['longbridge', 'futu', 'okx', 'jpy'], includeClasses: [], includeInstruments: [] }
      ]
    }
  ];

  const storedPrices = {};
  const addPricePoint = (id, date, price) => {
    if (!id || !(Number(price) > 0)) return;
    if (!storedPrices[id]) storedPrices[id] = [];
    const idx = storedPrices[id].findIndex(([d]) => d === date);
    if (idx >= 0) storedPrices[id][idx][1] = Number(price);
    else storedPrices[id].push([date, Number(price), 'record']);
  };
  records.forEach(r => {
    if (!r.instrumentId) return;
    if (r.type === 'buy' || r.type === 'sell' || r.type === 'price') addPricePoint(r.instrumentId, r.date, r.price);
  });
  Object.keys(storedPrices).forEach(id => storedPrices[id].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

  /* 示例调仓方案：按分组目标反推每个标的/现金账户的目标金额（CNY） */
  const seedQty = {};
  records.forEach(r => {
    if (!r.instrumentId) return;
    if (r.type === 'buy') seedQty[r.instrumentId] = (seedQty[r.instrumentId] || 0) + (Number(r.qty) || 0);
    else if (r.type === 'sell') seedQty[r.instrumentId] = (seedQty[r.instrumentId] || 0) - (Number(r.qty) || 0);
  });
  const seedRate = ccy => Number(SEED_RATES[ccy]) || 1;
  const seedInstValue = id => {
    const rec = instById[id];
    const arr = storedPrices[id];
    if (!rec || !arr || !arr.length) return 0;
    return (seedQty[id] || 0) * arr[arr.length - 1][1] * seedRate(rec.account.currency);
  };
  const seedCashValue = acc => (Number((SEED_SPECS[acc.id] || {}).targetCash) || 0) * seedRate(acc.currency);
  const seedTotal = accounts.reduce((sum, acc) => sum + seedCashValue(acc) + acc.instruments.reduce((s2, i) => s2 + seedInstValue(i.id), 0), 0);
  schemes.forEach(scheme => {
    const targets = {};
    const amounts = {};
    scheme.groups.forEach(g => {
      targets[g.id] = Number(g.target) || 0;
      const members = [];
      accounts.forEach(acc => {
        if (groupMatches(g, acc, null)) members.push({ key: 'cash_' + acc.id, value: seedCashValue(acc) });
        acc.instruments.forEach(inst => { if (groupMatches(g, acc, inst)) members.push({ key: inst.id, value: seedInstValue(inst.id) }); });
      });
      if (!members.length) return;
      const target = seedTotal * (Number(g.target) || 0) / 100;
      const base = members.reduce((s2, m) => s2 + m.value, 0);
      members.forEach(m => { amounts[m.key] = base > 0 ? round(target * m.value / base, 2) : round(target / members.length, 2); });
    });
    scheme.plans = [{ id: 'plan_' + scheme.id, name: '示例方案', targets, amounts, ops: {}, fresh: [] }];
    scheme.activePlan = scheme.plans[0].id;
  });
  return {
    version: SCHEMA,
    createdAt: nowISO(),
    isDemo: true,
    settings: {
      base: 'CNY',
      considerFx: true,
      tolerance: 3,
      hideAmounts: false,
      showWeekends: true
    },
    rates: Object.assign({}, SEED_RATES),
    accountTypes: defaultAccountTypes(),
    instrumentTypes: defaultInstrumentTypes(),
    accounts,
    records,
    prices: storedPrices,
    fxHistory,
    schemes,
    rebalance: { schemes: {}, targets: {} },
    meta: { name: '我的投资组合', lastUpdated: nowISO(), seedVersion: DEMO_SEED_VERSION }
  };
}
