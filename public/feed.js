const PAGE_SIZE = 10;

const state = {
  cursor: null,
  loading: false,
  hasMore: true,
};

async function loadFeed(append = false) {
  const list = document.getElementById('feed');
  const loading = document.getElementById('feed-loading');
  const empty = document.getElementById('feed-empty');
  const sentinel = document.getElementById('feed-sentinel');

  if (state.loading || !state.hasMore) return;
  state.loading = true;

  if (append) {
    sentinel.innerHTML = '<div class="spinner"></div>';
  }

  try {
    let url = '/api/feed';
    const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
    if (state.cursor) params.set('cursor', state.cursor);
    url += '?' + params.toString();

    const res = await fetch(url);
    if (!res.ok) throw new Error('feed failed');
    const data = await res.json();

    if (!append) {
      loading.remove();
    }

    if (!data.entries || data.entries.length === 0) {
      if (!append) {
        empty.classList.remove('hidden');
      }
      state.hasMore = false;
      return;
    }

    // Update cursor to the oldest entry in this batch
    const lastEntry = data.entries[data.entries.length - 1];
    state.cursor = lastEntry.createdAt;

    // If we got fewer than requested, there may be no more
    if (data.entries.length < PAGE_SIZE) {
      state.hasMore = false;
    }

    if (append) {
      list.insertAdjacentHTML('beforeend', data.entries.map(renderEntry).join(''));
    } else {
      list.innerHTML = data.entries.map(renderEntry).join('');
    }
  } catch (e) {
    console.error(e);
    if (!append) {
      loading.textContent = "couldn't load the feed.";
    }
  } finally {
    state.loading = false;
    if (append) {
      sentinel.innerHTML = '';
    }
  }
}

function renderEntry(e) {
  const when = relative(e.createdAt);
  return `
    <article class="feed-item">
      <p class="who"><span class="name">${escapeHtml(e.userDisplay)}</span> · ${when}</p>
      <p class="meta">☕ ${escapeHtml(e.coffeeSummary)}</p>
      <p class="meta">🎵 ${escapeHtml(e.vibeSummary)}</p>
      <div class="embed-wrap">
        <iframe src="https://open.spotify.com/embed/playlist/${encodeURIComponent(e.playlistId)}"
          allowtransparency="true" allow="encrypted-media" loading="lazy"></iframe>
      </div>
    </article>
  `;
}

function relative(unix) {
  const diff = Math.floor(Date.now() / 1000) - unix;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}d ago`;
  const d = new Date(unix * 1000);
  return d.toLocaleDateString();
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

// Infinite scroll via IntersectionObserver
const sentinelEl = document.getElementById('feed-sentinel');
const observer = new IntersectionObserver((entries) => {
  const first = entries[0];
  if (first.isIntersecting) {
    loadFeed(true);
  }
}, {
  rootMargin: '400px', // start loading before the user reaches the very bottom
});

observer.observe(sentinelEl);

loadFeed();
