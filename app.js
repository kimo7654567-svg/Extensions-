// ============================================================
//  策略 G Dashboard — app.js
// ============================================================

const GAS_URL = 'https://script.google.com/macros/s/AKfycbw6K0qgaE1Tyw4k5D35ONk_N85Whr29fZ-Lfyn0DcIB5V-3o6elYd6xl27yOhXrPM4m/exec';

// ── 時鐘 ─────────────────────────────────────────────────────
(function startClock() {
  const el = document.getElementById('clock');
  const tick = () => el.textContent = new Date().toLocaleTimeString('zh-TW', { hour12: false });
  tick(); setInterval(tick, 1000);
})();

// ── 資料載入 ─────────────────────────────────────────────────
async function loadData() {
  try {
    const res  = await fetch(GAS_URL + '?t=' + Date.now());
    const data = await res.json();
    render(data);
  } catch (err) {
    document.getElementById('sbTitle').textContent = '無法載入資料，請確認 GAS_URL';
    console.error(err);
  }
}

// ── 主渲染 ───────────────────────────────────────────────────
function render(d) {
  const isBull = d.marketMode === 'BULL';
  const qqqP   = num(d.qqqPrice);
  const sma200 = num(d.sma200);
  const sma50  = num(d.sma50);
  const hwm    = num(d.hwm);
  const bear1  = num(d.bear1);
  const bear2  = num(d.bear2);
  const bear3  = num(d.bear3);

  // 模式 badge
  const badge = document.getElementById('modeBadge');
  badge.textContent = isBull ? '▲ 多頭模式' : '▼ 空頭模式';
  badge.className   = 'mode-badge ' + (isBull ? 'bull' : 'bear');

  // 訊號 banner
  renderSignal(d, isBull);

  // 圖表
  renderChart(d.history, sma200, sma50, hwm, isBull, bear1, bear2, bear3);

  // 關鍵價位
  renderLevels(isBull, qqqP, sma200, sma50, hwm, bear1, bear2, bear3);

  // 持倉統計
  set('statBeta',     fmtNum(d.beta, 3));
  set('statQldPct',   d.qldPct || '—');
  set('statQldVal',   fmtUSD(d.qldValue));
  set('statQldShares',fmtInt(d.qldShares) + ' 股 × $' + fmtNum(d.qldPrice, 2));
  set('statIdle',     fmtUSD(d.idleValue));
  set('statTltVal',   fmtUSD(d.tltValue));
  set('statTltShares',fmtInt(d.tltShares) + ' 股 × $' + fmtNum(d.tltPrice, 2));
  set('statTotal',    fmtUSD(d.totalValue));
  set('statUpdate',   d.lastDate || '—');

  // Beta 顏色
  const b = parseFloat(d.beta);
  const betaEl = document.getElementById('statBeta');
  if (!isNaN(b)) {
    if (b < 1.1 || b > 1.3)          betaEl.style.color = '#f87171';
    else if (b >= 1.15 && b <= 1.25) betaEl.style.color = '#34d399';
    else                              betaEl.style.color = '#fff';
  }

  // Footer
  set('fLastDate', d.lastDate || '—');
  set('fCalcTime', d.calcTime ? new Date(d.calcTime).toLocaleString('zh-TW') : '—');

  // 預填持倉
  document.getElementById('inQld').placeholder  = d.qldShares  || '0';
  document.getElementById('inCash').placeholder = d.cash       || '0';
  document.getElementById('inTlt').placeholder  = d.tltShares  || '0';
}

// ── 訊號 Banner ──────────────────────────────────────────────
function renderSignal(d, isBull) {
  const signalCfg = {
    HOLD:          { icon:'⬤', title:'維持現有配置，讓利潤奔跑',     acCls:'hold',    ac:'不需操作',                          border:'#60a5fa' },
    REBALANCE_SELL:{ icon:'⚡', title:'跌破 50MA — 執行鎖利再平衡',  acCls:'sell',    ac:`賣出 ${Math.abs(d.actionShares)} 股 QLD`, border:'#f87171' },
    BEAR_HOLD:     { icon:'⬤', title:'空頭模式，持倉觀望',           acCls:'neutral', ac:'等待觸發',                          border:'#f5a623' },
    BEAR_BUY_1:    { icon:'▼', title:'第一階觸發 — 1.5σ 抄底',      acCls:'buy',     ac:`買入 ${d.actionShares} 股 QLD`,    border:'#34d399' },
    BEAR_BUY_2:    { icon:'▼▼',title:'第二階觸發 — 2.5σ 抄底',      acCls:'buy',     ac:`買入 ${d.actionShares} 股 QLD`,    border:'#34d399' },
    BEAR_BUY_3:    { icon:'▼▼▼',title:'第三階觸發 — 3.5σ 抄底',    acCls:'buy',     ac:`買入 ${d.actionShares} 股 QLD`,    border:'#34d399' },
  };
  const cfg = signalCfg[d.signal] || { icon:'…', title:'計算中', acCls:'hold', ac:'—', border:'#f5a623' };

  document.getElementById('sbIcon').textContent  = cfg.icon;
  document.getElementById('sbTitle').textContent = cfg.title;
  document.getElementById('sbNote').textContent  = d.actionNote || '';
  const acEl = document.getElementById('sbAction');
  acEl.textContent = cfg.ac;
  acEl.className   = 'sb-action ' + cfg.acCls;
  document.querySelector('.signal-banner').style.borderLeftColor = cfg.border;
}

// ── 關鍵價位列 ───────────────────────────────────────────────
function renderLevels(isBull, qqqP, sma200, sma50, hwm, bear1, bear2, bear3) {
  const grid = document.getElementById('levelsGrid');
  grid.innerHTML = '';

  const levels = isBull
    ? [
        { label:'歷史高點 HWM', price: hwm,    color:'#4ade80', desc:'最高點參考' },
        { label:'200MA',         price: sma200, color:'#a78bfa', desc:'牛熊分界' },
        { label:'50MA ⚠',       price: sma50,  color:'#38bdf8', desc:'跌破時執行再平衡' },
        { label:'QQQ 現價',      price: qqqP,   color:'#f5a623', desc:'當前價格', isCurrent: true },
      ]
    : [
        { label:'歷史高點 HWM', price: hwm,    color:'#4ade80', desc:'最高點參考' },
        { label:'200MA',         price: sma200, color:'#a78bfa', desc:'牛熊分界' },
        { label:'QQQ 現價',      price: qqqP,   color:'#f5a623', desc:'當前價格', isCurrent: true },
        { label:'1.5σ 抄底線',  price: bear1,  color:'#fbbf24', desc:'動用閒置資金 15%' },
        { label:'2.5σ 抄底線',  price: bear2,  color:'#fb923c', desc:'動用閒置資金 25%' },
        { label:'3.5σ 抄底線',  price: bear3,  color:'#f43f5e', desc:'動用閒置資金 40%' },
      ];

  levels.forEach(lv => {
    if (lv.price == null || isNaN(lv.price)) return;
    const pct     = (qqqP && lv.price && !lv.isCurrent) ? ((qqqP - lv.price) / lv.price * 100) : null;
    const pctText = pct != null ? (pct >= 0 ? '+' : '') + pct.toFixed(1) + '% vs 現價' : '';
    const pctCls  = pct == null ? '' : pct > 0 ? 'above' : 'below';

    const cell = document.createElement('div');
    cell.className = 'level-cell';
    cell.innerHTML = `
      <div class="lc-label">
        <span class="lc-dot" style="background:${lv.color}"></span>
        ${lv.label}
      </div>
      <div class="lc-price" style="color:${lv.isCurrent ? lv.color : '#fff'}">$${fmtNum(lv.price, 2)}</div>
      <div class="lc-dist ${pctCls}">${lv.isCurrent ? lv.desc : pctText}</div>
    `;
    grid.appendChild(cell);
  });
}

// ── 圖表 ─────────────────────────────────────────────────────
let chartInst = null;

// 線條顏色對應
const LINE_COLORS = {
  '200MA': '#a78bfa',
  '50MA':  '#38bdf8',
  'HWM':   '#4ade80',
  '1.5σ':  '#fbbf24',
  '2.5σ':  '#fb923c',
  '3.5σ':  '#f43f5e',
};

function renderChart(history, sma200, sma50, hwm, isBull, bear1, bear2, bear3) {
  if (!history || history.length === 0) return;

  const labels = history.map(h => h.date.slice(5)); // MM-DD
  const prices = history.map(h => h.price);
  const mkFlat = v => (v && !isNaN(v)) ? labels.map(() => v) : null;

  const datasets = [
    {
      label: 'QQQ',
      data: prices,
      borderColor: '#f5a623',
      backgroundColor: (ctx) => {
        const chart = ctx.chart;
        const { ctx: c, chartArea } = chart;
        if (!chartArea) return 'rgba(245,166,35,0.05)';
        const gradient = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
        gradient.addColorStop(0,   'rgba(245,166,35,0.20)');
        gradient.addColorStop(0.5, 'rgba(245,166,35,0.06)');
        gradient.addColorStop(1,   'rgba(245,166,35,0.00)');
        return gradient;
      },
      borderWidth: 2.5,
      pointRadius: 0,
      pointHoverRadius: 5,
      tension: 0.3,
      fill: true,
      order: 10,
    }
  ];

  const addLine = (label, vals, dash) => {
    if (!vals) return;
    datasets.push({
      label,
      data: vals,
      borderColor: LINE_COLORS[label] || '#888',
      borderWidth: 1.5,
      borderDash: dash || [],
      pointRadius: 0,
      tension: 0,
      fill: false,
      order: 1,
    });
  };

  addLine('200MA', mkFlat(sma200), [6, 3]);
  if (isBull) {
    addLine('50MA', mkFlat(sma50),  [4, 3]);
    addLine('HWM',  mkFlat(hwm),    [8, 4]);
  } else {
    addLine('HWM',  mkFlat(hwm),    [8, 4]);
    addLine('1.5σ', mkFlat(bear1),  [3, 3]);
    addLine('2.5σ', mkFlat(bear2),  [3, 3]);
    addLine('3.5σ', mkFlat(bear3),  [3, 3]);
  }

  // ── 圖例（有色彩）
  const legendEl = document.getElementById('chartLegend');
  legendEl.innerHTML = datasets.map(ds => {
    const isDash = ds.borderDash && ds.borderDash.length > 0;
    const lineEl = isDash
      ? `<span class="legend-dash" style="border-color:${ds.borderColor};border-top-style:dashed"></span>`
      : `<span class="legend-line" style="background:${ds.borderColor}"></span>`;
    return `<span class="legend-item">${lineEl}<span style="color:${ds.borderColor}">${ds.label}</span></span>`;
  }).join('');

  const ctx = document.getElementById('priceChart').getContext('2d');
  if (chartInst) chartInst.destroy();

  chartInst = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#13161b',
          borderColor: '#2a3040',
          borderWidth: 1,
          titleColor: '#8896a8',
          bodyColor: '#d1d8e4',
          titleFont:  { family: 'DM Mono', size: 11 },
          bodyFont:   { family: 'DM Mono', size: 12 },
          callbacks: {
            labelColor: (ctx) => ({
              borderColor: ctx.dataset.borderColor,
              backgroundColor: ctx.dataset.borderColor,
            }),
            label: ctx => ' ' + ctx.dataset.label + ': $' + fmtNum(ctx.raw, 2)
          }
        }
      },
      scales: {
        x: {
          grid:  { color: 'rgba(255,255,255,0.04)', drawBorder: false },
          ticks: {
            color: '#4e5a6e',
            font: { family: 'DM Mono', size: 10 },
            maxTicksLimit: 8,
            maxRotation: 0
          }
        },
        y: {
          position: 'right',
          grid:  { color: 'rgba(255,255,255,0.04)', drawBorder: false },
          ticks: {
            color: '#4e5a6e',
            font: { family: 'DM Mono', size: 10 },
            callback: v => '$' + v.toFixed(0)
          }
        }
      }
    }
  });
}

// ── 更新持倉 ─────────────────────────────────────────────────
async function submitPortfolio() {
  const btn  = document.getElementById('fcBtn');
  const fb   = document.getElementById('fcFeedback');
  const qld  = document.getElementById('inQld').value;
  const cash = document.getElementById('inCash').value;
  const tlt  = document.getElementById('inTlt').value;

  if (qld === '' || cash === '' || tlt === '') {
    fb.textContent = '請填寫所有欄位'; fb.className = 'fc-feedback err'; return;
  }

  btn.disabled = true;
  document.getElementById('fcBtnText').textContent = '送出中…';
  fb.textContent = ''; fb.className = 'fc-feedback';

  try {
    const res  = await fetch(GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ qldShares: +qld, cash: +cash, tltShares: +tlt })
    });
    const json = await res.json();
    if (json.success) {
      fb.textContent = '✓ 持倉已更新'; fb.className = 'fc-feedback ok';
      document.getElementById('inQld').value  = '';
      document.getElementById('inCash').value = '';
      document.getElementById('inTlt').value  = '';
      setTimeout(loadData, 1500);
    } else throw new Error(json.error);
  } catch (err) {
    fb.textContent = '✗ 失敗：' + err.message; fb.className = 'fc-feedback err';
  } finally {
    btn.disabled = false;
    document.getElementById('fcBtnText').textContent = '確認更新';
  }
}

// ── 工具函數 ─────────────────────────────────────────────────
const num    = v => (v !== 'N/A' && v !== '' && v != null) ? parseFloat(v) : null;
const set    = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v ?? '—'; };
const fmtNum = (v, d = 2) => { const n = parseFloat(v); return isNaN(n) ? '—' : n.toFixed(d); };
const fmtUSD = v => { const n = parseFloat(v); return isNaN(n) ? '—' : '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
const fmtInt = v => { const n = parseInt(v); return isNaN(n) ? '0' : n.toLocaleString('en-US'); };

// ── 啟動 ─────────────────────────────────────────────────────
loadData();
setInterval(loadData, 5 * 60 * 1000);
