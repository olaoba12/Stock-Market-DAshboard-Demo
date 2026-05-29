// API Configuration - Use environment variables in production
const API_KEY = process.env.FINNHUB_API_KEY || '';
const BASE_URL = 'https://finnhub.io/api/v1';

// Validate API key
if (!API_KEY) {
  console.error('Error: FINNHUB_API_KEY environment variable is not set');
}

const stocksList = [
  { id: 'BUA', symbol: 'BUACEMENT', name: 'BUA Cement Plc', basePrice: 143.5, divYield: 4.8 },
  { id: 'DANG', symbol: 'DANGCEM', name: 'Dangote Cement Plc', basePrice: 686.7, divYield: 4.3 },
  { id: 'MTN', symbol: 'MTNN', name: 'MTN Nigeria Comm.', basePrice: 220.0, divYield: 6.5 },
  { id: 'NGX', symbol: 'NGXGROUP', name: 'Nigeria Exchange Group', basePrice: 23.5, divYield: 3.2 },
  { id: 'OAN', symbol: 'OANDO', name: 'Oando Plc', basePrice: 14.5, divYield: 0.0 },
  { id: 'TRAN', symbol: 'TRANSPOWER', name: 'Transcorp Power Plc', basePrice: 370.0, divYield: 5.1 },
  { id: 'JAP', symbol: 'JAPAULGOLD', name: 'Japaul Gold & Ventures', basePrice: 2.1, divYield: 0.0 }
];

function getDateRange() {
  const to = new Date();
  const from = new Date();
  from.setDate(to.getDate() - 7);

  return {
    to: to.toISOString().split('T')[0],
    from: from.toISOString().split('T')[0]
  };
}

const icons = {
  up: '<svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M5 10l7-7m0 0l7 7m-7-7v18" /></svg>',
  down: '<svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 14l-7 7m0 0l-7-7m7 7V3" /></svg>',
  flat: '<svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8 text-yellow-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" /></svg>',
  placeholderLogo: letter => `<div class="w-10 h-10 rounded-full bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center font-bold text-lg border border-slate-600 shadow-sm">${letter}</div>`
};

async function fetchStockData(stock) {
  const { from, to } = getDateRange();
  const data = {
    meta: stock,
    quote: null,
    profile: null,
    news: [],
    recommendation: null,
    status: 'real'
  };

  try {
    // Fetch quote data
    const quoteRes = await fetch(`${BASE_URL}/quote?symbol=${stock.symbol}&token=${API_KEY}`);
    if (!quoteRes.ok) throw new Error('Quote fetch failed');
    const quoteData = await quoteRes.json();

    // Validate quote data
    if (!quoteData || (quoteData.c === 0 && quoteData.d === null)) {
      throw new Error('Symbol not supported by Finnhub');
    }
    data.quote = quoteData;

    // Fetch profile data with error handling
    try {
      const profileRes = await fetch(`${BASE_URL}/stock/profile2?symbol=${stock.symbol}&token=${API_KEY}`);
      if (profileRes.ok) {
        const profileData = await profileRes.json();
        if (profileData && profileData.ticker) {
          data.profile = profileData;
        }
      }
    } catch (profileError) {
      console.warn(`Profile data fetch failed for ${stock.symbol}: ${profileError.message}`);
    }

    // Fetch news data
    try {
      const newsRes = await fetch(`${BASE_URL}/company-news?symbol=${stock.symbol}&from=${from}&to=${to}&token=${API_KEY}`);
      if (newsRes.ok) {
        const newsData = await newsRes.json();
        data.news = Array.isArray(newsData) ? newsData.slice(0, 5) : [];
      }
    } catch (newsError) {
      console.warn(`News fetch failed for ${stock.symbol}: ${newsError.message}`);
      data.news = [];
    }

    // Fetch recommendation data
    try {
      const recRes = await fetch(`${BASE_URL}/stock/recommendation?symbol=${stock.symbol}&token=${API_KEY}`);
      if (recRes.ok) {
        const recData = await recRes.json();
        if (Array.isArray(recData) && recData.length > 0) {
          data.recommendation = recData[0];
        }
      }
    } catch (recError) {
      console.warn(`Recommendation fetch failed for ${stock.symbol}: ${recError.message}`);
    }
  } catch (error) {
    console.warn(`Falling back to mock data for ${stock.symbol}: ${error.message}`);
    data.status = 'mock';

    const volatility = stock.basePrice * 0.05;
    const open = stock.basePrice + (Math.random() * volatility - volatility / 2);
    const current = Math.max(open + (Math.random() * volatility - volatility / 2), 0.1);
    const change = current - open;

    data.quote = {
      c: Number(current.toFixed(2)),
      d: Number(change.toFixed(2)),
      dp: Number(((change / open) * 100).toFixed(2)),
      o: Number(open.toFixed(2)),
      h: Number(Math.max(open, current).toFixed(2)),
      l: Number(Math.min(open, current).toFixed(2)),
      pc: stock.basePrice
    };

    data.news = [
      {
        headline: `${stock.name} remains a top NGX pick`,
        datetime: Math.floor(Date.now() / 1000),
        url: '#',
        source: 'Local Market News'
      }
    ];
  }

  return data;
}

function formatCurrency(value) {
  if (typeof value !== 'number' || isNaN(value)) {
    return '$0.00';
  }
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(value);
}

function buildNewsItems(news) {
  if (!news || !Array.isArray(news) || news.length === 0) {
    return '<p class="text-slate-400 text-sm">No recent headlines available.</p>';
  }

  return news.map(item => {
    // Safely handle datetime
    let published = 'Unknown date';
    if (item.datetime && typeof item.datetime === 'number') {
      try {
        published = new Date(item.datetime * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      } catch (e) {
        console.warn('Invalid datetime:', item.datetime);
      }
    }

    const headline = item.headline || 'No headline';
    const source = item.source || 'Unknown source';
    const url = item.url || '#';

    return `<a href="${url}" target="_blank" rel="noreferrer" class="block rounded-xl border border-slate-700 bg-slate-950/40 p-3 mb-3 hover:border-blue-500 transition">
      <div class="flex justify-between items-start gap-3">
        <div>
          <p class="text-sm font-semibold text-slate-100">${headline}</p>
          <p class="text-xs text-slate-500 mt-1">${source} · ${published}</p>
        </div>
      </div>
    </a>`;
  }).join('');
}

function createCard(data) {
  if (!data || !data.quote || !data.meta) {
    return '';
  }

  const quote = data.quote;
  const stock = data.meta;
  const directionClass = quote.d > 0 ? 'glow-green' : quote.d < 0 ? 'glow-red' : 'glow-yellow';
  const directionIcon = quote.d > 0 ? icons.up : quote.d < 0 ? icons.down : icons.flat;
  const changeText = quote.d > 0 ? `+${quote.d.toFixed(2)}` : quote.d.toFixed(2);
  const statusBadge = data.status === 'mock' 
    ? '<span class="text-xs bg-yellow-500/20 text-yellow-200 px-2 py-1 rounded-full">Mock data</span>' 
    : '<span class="text-xs bg-emerald-500/15 text-emerald-300 px-2 py-1 rounded-full">Live data</span>';
  const logo = icons.placeholderLogo(stock.id.charAt(0));

  return `<article class="glass-card p-6 rounded-3xl border border-slate-700 ${directionClass}">
    <div class="flex items-center justify-between gap-4">
      <div class="flex items-center gap-4">
        ${logo}
        <div>
          <h2 class="text-xl font-semibold">${stock.name}</h2>
          <p class="text-sm text-slate-400">${stock.symbol}</p>
        </div>
      </div>
      <div class="text-right">
        ${statusBadge}
      </div>
    </div>

    <div class="mt-6 grid gap-4">
      <div class="rounded-3xl border border-slate-800 bg-slate-950/50 p-5">
        <div class="flex items-center justify-between gap-3">
          <div>
            <p class="text-sm text-slate-400">Current price</p>
            <p class="text-3xl font-semibold text-white">${formatCurrency(quote.c)}</p>
          </div>
          <div class="rounded-3xl bg-slate-950/80 p-3">
            ${directionIcon}
          </div>
        </div>
        <div class="mt-4 flex flex-wrap gap-2 text-sm text-slate-400">
          <span>Change: <strong class="text-white">${changeText}</strong></span>
          <span>Percent: <strong class="text-white">${quote.dp.toFixed(2)}%</strong></span>
          <span>Open: <strong class="text-white">${formatCurrency(quote.o)}</strong></span>
        </div>
      </div>

      <div class="grid gap-3 sm:grid-cols-2">
        <div class="rounded-3xl border border-slate-800 bg-slate-950/50 p-4">
          <p class="text-sm text-slate-400">Daily high</p>
          <p class="text-lg font-semibold text-white">${formatCurrency(quote.h)}</p>
        </div>
        <div class="rounded-3xl border border-slate-800 bg-slate-950/50 p-4">
          <p class="text-sm text-slate-400">Daily low</p>
          <p class="text-lg font-semibold text-white">${formatCurrency(quote.l)}</p>
        </div>
      </div>

      <div class="rounded-3xl border border-slate-800 bg-slate-950/50 p-4">
        <p class="text-sm text-slate-400">Dividend yield</p>
        <p class="text-lg font-semibold text-white">${stock.divYield}%</p>
      </div>

      <div class="rounded-3xl border border-slate-800 bg-slate-950/50 p-4 news-scroll max-h-72 overflow-y-auto">
        <div class="flex items-center justify-between mb-3">
          <p class="text-sm text-slate-400">Latest headlines</p>
          <span class="text-xs text-slate-500">Updated recently</span>
        </div>
        ${buildNewsItems(data.news)}
      </div>
    </div>
  </article>`;
}

let timerInterval = null;
let countdown = 60;
let isRefreshing = false; // Prevent concurrent refreshes

function startTimer() {
  clearInterval(timerInterval);
  countdown = 60;
  const timerDisplay = document.getElementById('countdown-timer');
  if (timerDisplay) timerDisplay.textContent = countdown.toString();

  timerInterval = setInterval(() => {
    countdown -= 1;
    if (timerDisplay) timerDisplay.textContent = countdown.toString();
    if (countdown <= 0) {
      refreshData();
    }
  }, 1000);
}

async function refreshData() {
  // Prevent concurrent refreshes
  if (isRefreshing) {
    console.warn('Data refresh already in progress');
    return;
  }

  isRefreshing = true;
  clearInterval(timerInterval);
  
  const grid = document.getElementById('dashboard-grid');
  const loader = document.getElementById('loading-container');
  const statusText = document.getElementById('market-status');
  const statusDot = document.getElementById('status-dot');
  const refreshBtn = document.getElementById('refresh-btn');

  if (!grid) {
    console.error('Dashboard grid element not found');
    isRefreshing = false;
    return;
  }

  // Update UI to show loading state
  if (statusText) statusText.textContent = 'Fetching new data...';
  if (statusDot) {
    statusDot.classList.remove('bg-emerald-400');
    statusDot.classList.add('bg-blue-400');
  }
  if (refreshBtn) {
    refreshBtn.disabled = true;
    refreshBtn.classList.add('opacity-70', 'cursor-wait');
    refreshBtn.innerHTML = '<div class="w-4 h-4 mr-2 border-2 border-white/30 border-t-white rounded-full animate-spin"></div> Updating...';
  }

  if (loader && grid.classList.contains('hidden')) {
    loader.classList.remove('hidden');
  } else if (grid) {
    grid.classList.add('opacity-60', 'pointer-events-none', 'transition-opacity');
  }

  try {
    const results = await Promise.all(stocksList.map(fetchStockData));
    
    // Ensure loader exists before manipulating it
    if (loader) loader.classList.add('hidden');
    
    grid.classList.remove('hidden');
    grid.innerHTML = '';
    
    // Only add cards with valid data
    results.forEach(data => {
      const card = createCard(data);
      if (card) {
        grid.innerHTML += card;
      }
    });
  } catch (error) {
    console.error('Critical error loading dashboard:', error);
    if (loader && grid.classList.contains('hidden')) {
      loader.innerHTML = '<div class="text-red-400 bg-red-900/20 p-4 rounded-lg border border-red-500/30">Failed to load market data. Please refresh to try again.</div>';
    } else if (grid) {
      grid.innerHTML = '<div class="text-red-400 bg-red-900/20 p-4 rounded-lg border border-red-500/30">Failed to load market data. Please refresh to try again.</div>';
    }
  } finally {
    grid.classList.remove('opacity-60', 'pointer-events-none');
    
    if (statusText) statusText.textContent = 'Market Active';
    if (statusDot) {
      statusDot.classList.remove('bg-blue-400');
      statusDot.classList.add('bg-emerald-400');
    }
    if (refreshBtn) {
      refreshBtn.disabled = false;
      refreshBtn.classList.remove('opacity-70', 'cursor-wait');
      refreshBtn.innerHTML = '<svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"></path></svg>Refresh (<span id="countdown-timer">60</span>s)';
    }
    
    isRefreshing = false;
    startTimer();
  }
}

function initDashboard() {
  const refreshBtn = document.getElementById('refresh-btn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      if (!refreshBtn.disabled && !isRefreshing) {
        refreshData();
      }
    });
  }
  refreshData();
}

document.addEventListener('DOMContentLoaded', initDashboard);