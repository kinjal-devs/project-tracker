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
    if (!client) client = window.supabase.createClient(SUPABASE_URL, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce' } });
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
      <div class="github-actions"><button type="button" class="btn" data-github-action="connect">Connect GitHub</button><button type="button" class="btn secondary" data-github-action="refresh">↻ Refresh repositories</button><button type="button" class="btn ghost" data-github-action="disconnect">Disconnect</button></div>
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
    const button = document.querySelector('[data-github-action="connect"]');
    if (!key) return toast('Paste your Supabase anon / publishable key first.');
    localStorage.setItem(KEY, key);
    client = null;
    if (!window.supabase?.createClient) return toast('Supabase library did not load. Reload the page and try again.');
    if (button) { button.disabled = true; button.textContent = 'Preparing GitHub…'; }
    if (status) status.textContent = 'Contacting Supabase securely…';
    try {
      const c = getClient();
      if (!c) throw new Error('Supabase client did not initialize. Check the saved publishable key.');
      const { data: authData, error } = await c.auth.signInWithOAuth({
        provider: 'github',
        options: {
          redirectTo: 'https://kinjal-devs.github.io/project-tracker/?github_connect=1',
          skipBrowserRedirect: true,
          scopes: 'read:user user:email'
        }
      });
      if (error) throw error;
      if (!authData?.url) throw new Error('Supabase did not return a GitHub authorization URL.');
      if (status) status.innerHTML = 'Supabase is ready. <a class="btn" style="display:inline-block;margin:8px 0" href="' +
        esc(authData.url) + '" target="_self" rel="noopener">Continue to GitHub authorization</a><br><small>If the page does not move automatically, tap the button above.</small>';
      if (button) { button.disabled = false; button.textContent = 'Connect GitHub'; }
    } catch (error) {
      const message = 'Could not start GitHub sign-in: ' + (error?.message || String(error));
      if (status) status.textContent = message;
      if (button) { button.disabled = false; button.textContent = 'Connect GitHub'; }
      toast(message);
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
  // Capture the tap before any parent navigation or form handler can consume it.
  document.addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest('[data-github-action]') : null;
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const action = button.dataset.githubAction;
    if (action === 'connect') connect();
    else if (action === 'refresh') refresh();
    else if (action === 'disconnect') {
      const c = getClient();
      if (c) c.auth.signOut();
      data = { account: null, repositories: [], commits: [] };
      const status = document.querySelector('#githubStatus');
      if (status) status.textContent = 'Disconnected';
      toast('GitHub signed out on this device');
    }
  }, true);
  document.addEventListener('change', event => {
    const input = event.target.closest('[data-github-repo]');
    if (input) toggle(input.dataset.githubRepo, input.checked);
  });
  const observer = new MutationObserver(mount);
  observer.observe(document.querySelector('#content') || document.body, { childList: true, subtree: true });
  mount();

  // OAuth returns to the app root. Bring the user straight back to the
  // integration panel and finish the session/repository handshake automatically.
  async function finishOAuthReturn() {
    const params = new URLSearchParams(location.search);
    const callbackCode = params.get('code');
    const callbackError = params.get('error') || params.get('error_description');
    // Supabase may append the PKCE code while dropping the custom marker
    // from redirectTo. A code or OAuth error is sufficient to identify return.
    if (params.get('github_connect') !== '1' && !callbackCode && !callbackError) return;
    document.querySelector('[data-view="settings"]')?.click();
    const status = document.querySelector('#githubStatus');
    const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
    const oauthError = params.get('error_description') || params.get('error') ||
      hash.get('error_description') || hash.get('error');
    if (oauthError) {
      if (status) status.textContent = 'GitHub sign-in failed: ' + oauthError;
      toast('GitHub sign-in failed: ' + oauthError);
      return;
    }
    const c = getClient();
    if (!c) {
      if (status) status.textContent = 'Supabase client could not start. Check the saved publishable key and reload.';
      return;
    }
    // Complete the PKCE exchange explicitly. This avoids depending on the
    // browser SDK's automatic URL detection after a static-site redirect.
    const code = callbackCode;
    if (code) {
      const { error: exchangeError } = await c.auth.exchangeCodeForSession(code);
      if (exchangeError) {
        const message = 'GitHub sign-in callback failed: ' + exchangeError.message;
        const current = document.querySelector('#githubStatus');
        if (current) current.textContent = message;
        toast(message);
        return;
      }
    } else if (hash.get('access_token') && hash.get('refresh_token')) {
      const { error: tokenError } = await c.auth.setSession({
        access_token: hash.get('access_token'),
        refresh_token: hash.get('refresh_token')
      });
      if (tokenError) {
        const message = 'GitHub session could not be saved: ' + tokenError.message;
        const current = document.querySelector('#githubStatus');
        if (current) current.textContent = message;
        toast(message);
        return;
      }
    }
    const { data: sessionData, error: sessionError } = await c.auth.getSession();
    const current = document.querySelector('#githubStatus');
    if (sessionError) {
      if (current) current.textContent = 'Sign-in callback error: ' + sessionError.message;
      toast(sessionError.message);
      return;
    }
    if (sessionData.session) {
      if (current) current.textContent = 'GitHub sign-in successful. Loading repositories…';
      history.replaceState({}, document.title, location.pathname);
      await refresh();
    } else {
      if (current) current.textContent = 'GitHub returned without a session. No authorization code was received; check the GitHub OAuth app callback URL and Supabase provider settings.';
    }
  }
  finishOAuthReturn().catch(error => { const status = document.querySelector('#githubStatus'); if (status) status.textContent = 'OAuth callback error: ' + (error?.message || String(error)); });
})();