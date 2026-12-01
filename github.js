(() => {
  const SUPABASE_URL = 'https://eerlifmgwpqrxyrftrsi.supabase.co';
  const SUPABASE_PUBLIC_KEY = 'sb_publishable_Xy0SB2y7K77Rhf9QSaqIMA_uCf5KbH1';
  const DEVICE_TOKEN = 'projectspace-github-device-token';
  let client = null;
  let data = { account: null, repositories: [], commits: [] };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const toast = message => {
    const node = document.querySelector('#toast');
    if (node) { node.textContent = message; node.classList.add('show'); setTimeout(() => node.classList.remove('show'), 3000); }
    else alert(message);
  };
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function readJson(response, label) {
    const raw = await response.text();
    try { return JSON.parse(raw); }
    catch (_) {
      const preview = raw.replace(/\\s+/g, ' ').slice(0, 180);
      throw new Error(label + ' returned a non-JSON page (HTTP ' + response.status + ', ' + (response.headers.get('content-type') || 'unknown content type') + '). ' + preview);
    }
  }
  function getClient() {
    const key = SUPABASE_PUBLIC_KEY;
    if (!window.supabase?.createClient) return null;
    if (!client) client = window.supabase.createClient(SUPABASE_URL, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce' } });
    return client;
  }
  async function getAccessToken() {
    const deviceToken = sessionStorage.getItem(DEVICE_TOKEN);
    if (deviceToken) return deviceToken;
    const c = getClient();
    if (!c) return null;
    const { data: sessionData } = await c.auth.getSession();
    return sessionData.session?.access_token || null;
  }
  function panel() {
    const repos = data.repositories || [];
    const commits = data.commits || [];
    return `<section class="setting-card github-integration" id="githubIntegration">
      <div class="github-panel-head"><div><span class="tag green">Webhook verified</span><h3>GitHub integration</h3><p>Connect your GitHub account, choose which repositories appear here, and view commit activity.</p></div><span class="github-mark">⌘</span></div>
      <div class="github-setup-note"><strong>Secure connection setup</strong><p>Your GitHub App private key stays in Supabase. This connection uses GitHub's device authorization; no GitHub password or client secret is entered here.</p></div>
      <div class="github-actions"><button type="button" class="btn" data-github-action="connect">Connect GitHub</button><button type="button" class="btn secondary" data-github-action="refresh">↻ Refresh repositories</button><button type="button" class="btn ghost" data-github-action="disconnect">Disconnect</button></div>
      <div class="github-status" id="githubStatus">${sessionStorage.getItem(DEVICE_TOKEN) ? 'GitHub device session saved on this device.' : 'Not connected yet'}</div>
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
    if (card) card.insertAdjacentHTML('beforebegin', panel());
    restoreSessionStatus();
  }
  async function restoreSessionStatus() {
    const status = document.querySelector('#githubStatus');
    if (!status) return;
    if (sessionStorage.getItem(DEVICE_TOKEN)) status.textContent = 'GitHub device authorization is saved for this browser session. Tap Refresh repositories.';
    else {
      const c = getClient();
      if (!c) return;
      const { data: result } = await c.auth.getSession();
      if (result.session) status.textContent = 'Signed in with GitHub. Tap Refresh repositories to load your repositories.';
    }
  }
  async function connect() {
    const key = SUPABASE_PUBLIC_KEY;
    const status = document.querySelector('#githubStatus');
    const button = document.querySelector('[data-github-action="connect"]');
    if (!key) return toast('Paste your Supabase anon / publishable key first.');
    client = null;
    if (button) { button.disabled = true; button.textContent = 'Preparing code…'; }
    if (status) status.textContent = 'Requesting a one-time GitHub device code…';
    try {
      const response = await fetch(SUPABASE_URL + '/functions/v1/github-data', {
        method: 'POST',
        headers: { apikey: key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'device_code' })
      });
      const rawDevice = await response.text();
      let device = {};
      try { device = JSON.parse(rawDevice); } catch (_) {}
      if (!response.ok || device.error || !device.device_code) {
        const detail = device.error_description || device.error || rawDevice.slice(0, 240) || 'Empty response';
        throw new Error('Device-code request returned HTTP ' + response.status + ': ' + detail);
      }
      const verificationUrl = String(device.verification_uri || 'https://github.com/login/device');
      if (!verificationUrl.startsWith('https://github.com/')) throw new Error('GitHub returned an unexpected verification address. Please try again.');
      const verifyLink = '<a class="btn" style="display:inline-block;margin:8px 0" href="' + esc(verificationUrl) + '" target="_blank" rel="noopener">Open GitHub authorization</a>';
      if (status) status.innerHTML = '<strong>Your GitHub authorization code: <span style="font-size:1.35em;letter-spacing:.12em">' + esc(device.user_code) + '</span></strong><br><small>Enter this exact 8-character code on GitHub. GitHub does not support a custom 2-digit code.</small><br>' + verifyLink + '<br><small>Approve Project Tracker on GitHub, then return here. Keep this page open.</small>';
      if (button) { button.disabled = true; button.textContent = 'Waiting for approval…'; }
      let interval = Math.max(5, Number(device.interval) || 5) * 1000;
      const expiresAt = Date.now() + (Number(device.expires_in) || 900) * 1000;
      while (Date.now() < expiresAt) {
        await wait(interval);
        const tokenResponse = await fetch(SUPABASE_URL + '/functions/v1/github-data', {
          method: 'POST',
          headers: { apikey: key, 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'device_token', device_code: device.device_code })
        });
        const tokenData = await readJson(tokenResponse, 'GitHub authorization check');
        if (tokenData.access_token) {
          sessionStorage.setItem(DEVICE_TOKEN, tokenData.access_token);
          if (status) status.textContent = 'GitHub approved! Loading your repositories…';
          if (button) { button.disabled = false; button.textContent = 'Connect GitHub'; }
          await refresh();
          return;
        }
        if (tokenData.error === 'authorization_pending') continue;
        if (tokenData.error === 'slow_down') { interval += 5000; continue; }
        if (tokenData.error === 'access_denied') throw new Error('You declined the GitHub authorization. Tap Connect GitHub to try again.');
        if (tokenData.error === 'expired_token') throw new Error('That code expired. Tap Connect GitHub to get a new one.');
        throw new Error(tokenData.error_description || tokenData.error || 'GitHub authorization failed.');
      }
      throw new Error('The device code expired. Tap Connect GitHub to get a new one.');
    } catch (error) {
      const message = 'Could not connect GitHub: ' + (error?.message || String(error));
      if (status) status.textContent = message;
      toast(message);
    } finally {
      if (button) { button.disabled = false; button.textContent = 'Connect GitHub'; }
    }
  }
  async function refresh() {
    const key = SUPABASE_PUBLIC_KEY;
    if (!getClient()) return toast('Connection service is not ready. Please refresh the app.');
    const accessToken = await getAccessToken();
    if (!accessToken) return toast('Connect your GitHub account first.');
    const status = document.querySelector('#githubStatus');
    if (status) status.textContent = 'Loading repositories…';
    try {
      const response = await fetch(SUPABASE_URL + '/functions/v1/github-data', { headers: { apikey: SUPABASE_PUBLIC_KEY, Authorization: 'Bearer ' + accessToken } });
      const result = await readJson(response, 'Repository sync');
      if (!response.ok) throw new Error(result.error || result.message || 'Repository sync failed');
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
    if (!getClient()) return toast('Connect your GitHub account first.');
    const accessToken = await getAccessToken();
    if (!accessToken) return toast('Connect your GitHub account first.');
    try {
      const response = await fetch(SUPABASE_URL + '/functions/v1/github-data', {
        method: 'POST',
        headers: { apikey: SUPABASE_PUBLIC_KEY, Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'track', repo_id: Number(repoId), is_tracked: checked })
      });
      const result = await readJson(response, 'Repository preference update');
      if (!response.ok) throw new Error(result.error || result.message || 'Could not update repository');
      const repo = data.repositories.find(r => String(r.repo_id) === String(repoId));
      if (repo) repo.is_tracked = checked;
      remount();
      toast(checked ? 'Repository added to tracker' : 'Repository hidden from tracker');
    } catch (error) { toast(error.message); }
  }
  document.addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest('[data-github-action]') : null;
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const action = button.dataset.githubAction;
    if (action === 'connect') connect();
    else if (action === 'refresh') refresh();
    else if (action === 'disconnect') {
      sessionStorage.removeItem(DEVICE_TOKEN);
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
})();
