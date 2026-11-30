(() => {
  const SUPABASE_URL = 'https://eerlifmgwpqrxyrftrsi.supabase.co';
  const KEY = 'projectspace-supabase-anon-key';
  let client = null;
  let data = { account: null, repositories: [], commits: [] };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const toast = message => {
    const node = document.querySelector('#toast');
    if (node) { node.textContent = message; node.classList.add('show'); setTimeout(() => node.classList.remove('show'), 3000); }
    else alert(message);
  };
  function getClient() {
    const key = localStorage.getItem(KEY);
    if (!key || !window.supabase?.createClient) return null;
    if (!client) client = window.supabase.createClient(SUPABASE_URL, key);
    return client;
  }
  function panel() {
    const key = localStorage.getItem(KEY) || '';
    const repos = data.repositories || [];
    const commits = data.commits || [];
    return `<section class="setting-card github-integration" id="githubIntegration">
      <div class="github-panel-head"><div><span class="tag green">Webhook verified</span><h3>GitHub integration</h3><p>Connect your GitHub account, choose which repositories appear here, and view commit activity.</p></div><span class="github-mark">⌘</span></div>
      <div class="github-setup-note"><strong>Secure connection setup</strong><p>Use the Supabase public anon/publishable key below. Your GitHub App private key is stored only in Supabase, never in this browser.</p></div>
      <div class="field"><label for="githubAnonKey">Supabase anon / publishable key</label><input id="githubAnonKey" type="password" autocomplete="off" placeholder="Paste the public key from Supabase" value="${esc(key)}"></div>
      <div class="github-actions"><button class="btn" data-github-action="connect">Connect GitHub</button><button class="btn secondary" data-github-action="refresh">↻ Refresh repositories</button><button class="btn ghost" data-github-action="disconnect">Disconnect</button></div>
      <div class="github-status" id="githubStatus">Not connected yet</div>
      <div class="github-repo-list">${repos.length ? repos.map(r => `<div class="github-repo-row"><div><strong>${esc(r.full_name)}</strong><small>${r.is_private ? 'Private' : 'Public'} · ${esc(r.default_branch || 'default branch')}</small></div><label class="github-track"><input type="checkbox" data-github-repo="${r.repo_id}" ${r.is_tracked ? 'checked' : ''}><span>Show in tracker</span></label></div>`).join('') : '<p class="muted small">Your repositories will appear here after setup and connection.</p>'}</div>
      <div class="github-commits"><h4>Recent commits ${commits.length ? '(' + commits.length + ')' : ''}</h4>${commits.length ? commits.slice(0,20).map(c => {const repo = repos.find(r => String(r.repo_id) === String(c.repo_id)); return `<a class="github-commit-row" href="${esc(c.commit_url || '#')}" target="_blank" rel="noopener"><strong>${esc(repo?.full_name || 'Repository')}</strong><span>${esc(c.message || 'Commit')}</span><small>${esc(c.author_name || 'Unknown')} · ${c.committed_at ? new Date(c.committed_at).toLocaleString() : ''}</small></a>`;}).join('') : '<p class="muted small">Commits from selected repositories will appear here.</p>'}</div>
      <p class="muted small">Turning a repository off only hides it from Project Tracker. It does not remove it from GitHub or revoke the GitHub App installation.</p>
    </section>`;
  }
  function remount() { document.querySelector('#githubIntegration')?.remove(); mount(); }
  function mount() {
    const content = document.querySelector('#content');
    if (!content || !content.querySelector('h1')?.textContent.includes('Settings & backup')) return;
    if (content.querySelector('#githubIntegration')) return;
    const card = content.querySelector('.setting-card');
    if (card) {
      card.insertAdjacentHTML('beforebegin', panel());
      const integration = content.querySelector('#githubIntegration');
      integration?.querySelectorAll('[data-github-action]').forEach(button => {
        button.addEventListener('click', event => {
          event.preventDefault();
          event.stopPropagation();
          const action = button.dataset.githubAction;
          if (action === 'connect') connect();
          if (action === 'refresh') refresh();
          if (action === 'disconnect') {
            const c = getClient();
            if (c) c.auth.signOut();
            data = { account: null, repositories: [], commits: [] };
            const status = document.querySelector('#githubStatus');
            if (status) status.textContent = 'Disconnected';
            toast('GitHub signed out on this device');
          }
        });
      });
    }
    restoreSessionStatus();
  }
  async function restoreSessionStatus() {
    const c = getClient();
    if (!c) return;
    const { data: result } = await c.auth.getSession();
    const status = document.querySelector('#githubStatus');
    if (status && result.session) status.textContent = 'Signed in with GitHub. Tap Refresh repositories to load your repositories.';
  }
  async function connect() {
    const key = document.querySelector('#githubAnonKey')?.value.trim();
    const status = document.querySelector('#githubStatus');
    if (!key) return toast('Paste your Supabase anon / publishable key first.');
    localStorage.setItem(KEY, key);
    client = null;
    const c = getClient();
    if (!c) return toast('Could not initialise Supabase. Check the public key and reload the app.');
    const button = document.querySelector('[data-github-action="connect"]');
    if (button) { button.disabled = true; button.textContent = 'Opening GitHub…'; }
    if (status) status.textContent = 'Starting secure GitHub sign-in…';
    try {
      const { data: result, error } = await c.auth.signInWithOAuth({
        provider: 'github',
        options: { redirectTo: location.origin + location.pathname, skipBrowserRedirect: true }
      });
      if (error) throw error;
      if (!result?.url) throw new Error('Supabase did not return a GitHub sign-in URL. Check that the GitHub provider is enabled and saved in Supabase.');
      if (status) status.textContent = 'Opening GitHub authorization…';
      location.assign(result.url);
    } catch (error) {
      const message = error?.message || 'Could not start GitHub sign-in.';
      if (status) status.textContent = message;
      toast(message);
      if (button) { button.disabled = false; button.textContent = 'Connect GitHub'; }
    }
  }
  async function refresh() {
    const key = document.querySelector('#githubAnonKey')?.value.trim();
    if (key) { localStorage.setItem(KEY, key); client = null; }
    const c = getClient();
    if (!c) return toast('Add your Supabase anon / publishable key first.');
    const { data: sessionData, error: sessionError } = await c.auth.getSession();
    if (sessionError || !sessionData.session) return toast('Connect your GitHub account first.');
    const status = document.querySelector('#githubStatus');
    if (status) status.textContent = 'Loading repositories…';
    try {
      const response = await fetch(SUPABASE_URL + '/functions/v1/github-data', { headers: { Authorization: 'Bearer ' + sessionData.session.access_token } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Repository sync failed');
      data = result;
      remount();
      const s = document.querySelector('#githubStatus');
      if (s) s.textContent = 'Connected as @' + result.account + ' · ' + result.repositories.length + ' repositories found';
    } catch (error) {
      if (status) status.textContent = error.message;
      toast(error.message);
    }
  }
  async function toggle(repoId, checked) {
    const c = getClient();
    if (!c) return toast('Connect your GitHub account first.');
    const { data: sessionData } = await c.auth.getSession();
    if (!sessionData.session) return toast('Connect your GitHub account first.');
    try {
      const response = await fetch(SUPABASE_URL + '/functions/v1/github-data', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + sessionData.session.access_token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'track', repo_id: Number(repoId), is_tracked: checked })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not update repository');
      const repo = data.repositories.find(r => String(r.repo_id) === String(repoId));
      if (repo) repo.is_tracked = checked;
      remount();
      toast(checked ? 'Repository added to tracker' : 'Repository hidden from tracker');
    } catch (error) { toast(error.message); }
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-github-action]');
    if (!button) return;
    if (button.dataset.githubAction === 'connect') connect();
    if (button.dataset.githubAction === 'refresh') refresh();
    if (button.dataset.githubAction === 'disconnect') {
      const c = getClient();
      if (c) c.auth.signOut();
      data = { account: null, repositories: [], commits: [] };
      const status = document.querySelector('#githubStatus');
      if (status) status.textContent = 'Disconnected';
      toast('GitHub signed out on this device');
    }
  });
  document.addEventListener('change', event => {
    const input = event.target.closest('[data-github-repo]');
    if (input) toggle(input.dataset.githubRepo, input.checked);
  });
  const observer = new MutationObserver(mount);
  observer.observe(document.querySelector('#content') || document.body, { childList: true, subtree: true });
  mount();
})();