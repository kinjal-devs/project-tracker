// Authenticated GitHub App data API for Project Tracker.
// Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GITHUB_APP_PRIVATE_KEY
import { createClient } from "npm:@supabase/supabase-js@2";
import { importPKCS8, SignJWT } from "npm:jose@5";

const cors = {
  // This endpoint is called by the public GitHub Pages frontend.
  // Authentication is still enforced by the GitHub access token in the handler.
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin",
};
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { ...cors, "Content-Type": "application/json" },
});
function derLength(length: number): Uint8Array {
  if (length < 128) return Uint8Array.of(length);
  const bytes: number[] = [];
  let n = length;
  while (n > 0) {
    bytes.unshift(n & 0xff);
    n >>>= 8;
  }
  return Uint8Array.of(0x80 | bytes.length, ...bytes);
}
function derTlv(tag: number, value: Uint8Array): Uint8Array {
  return new Uint8Array([tag, ...derLength(value.length), ...value]);
}
function pkcs1ToPkcs8(pem: string): string {
  const base64 = pem.replace(/-----BEGIN RSA PRIVATE KEY-----|-----END RSA PRIVATE KEY-----|\\s/g, "");
  const binary = atob(base64);
  const pkcs1 = Uint8Array.from(binary, c => c.charCodeAt(0));
  const version = Uint8Array.of(0x02, 0x01, 0x00);
  const algorithm = Uint8Array.of(0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00);
  const privateKey = derTlv(0x04, pkcs1);
  const body = new Uint8Array([...version, ...algorithm, ...privateKey]);
  const wrapped = derTlv(0x30, body);
  let encoded = "";
  for (const byte of wrapped) encoded += String.fromCharCode(byte);
  const lines = btoa(encoded).match(/.{1,64}/g) || [];
  return "-----BEGIN PRIVATE KEY-----\\n" + lines.join("\\n") + "\\n-----END PRIVATE KEY-----";
}
async function appJwt(appId: string, pem: string) {
  const normalizedPem = pem.includes("BEGIN RSA PRIVATE KEY") ? pkcs1ToPkcs8(pem) : pem;
  const key = await importPKCS8(normalizedPem, "RS256");
  const now = Math.floor(Date.now() / 1000);
  return await new SignJWT({})
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuedAt(now - 30)
    .setExpirationTime(now + 8 * 60)
    .setIssuer(appId)
    .sign(key);
}
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "GET" && req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  // Proxy GitHub Device Flow through this edge function to avoid browser CORS failures.
  if (req.method === "POST") {
    const body = await req.clone().json().catch(() => ({}));
    if (body.action === "device_code") {
      const response = await fetch("https://github.com/login/device/code", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: "Ov23lizIuocxIrqWCmIq", scope: "read:user" }),
      });
      const result = await response.json().catch(() => ({}));
      return json(result, response.ok ? 200 : response.status);
    }
    if (body.action === "device_token") {
      if (!body.device_code) return json({ error: "missing_device_code", error_description: "The device code is missing." }, 400);
      const response = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: "Ov23lizIuocxIrqWCmIq",
          device_code: String(body.device_code),
          grant_type: "urn:ietf:params:oauth:grant-type:device_code",
        }),
      });
      const result = await response.json().catch(() => ({}));
      return json(result, response.ok ? 200 : response.status);
    }
  }
  const privateKey = Deno.env.get("GITHUB_APP_PRIVATE_KEY");
  if (!privateKey) return json({ error: "GitHub App private key is not configured in Supabase yet." }, 503);
  const auth = req.headers.get("authorization") || "";
  const accessToken = auth.replace(/^Bearer\s+/i, "");
  if (!accessToken) return json({ error: "Please connect your GitHub account first." }, 401);
  const db = createClient(url, serviceKey, { auth: { persistSession: false } });
  let login = "";
  const { data: userData } = await db.auth.getUser(accessToken);
  if (userData?.user) {
    const meta = userData.user.user_metadata || {};
    login = String(meta.user_name || meta.preferred_username || meta.login || "").toLowerCase();
  } else {
    const ghUserRes = await fetch("https://api.github.com/user", {
      headers: { Authorization: "Bearer " + accessToken, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    });
    if (!ghUserRes.ok) return json({ error: "GitHub authorization token is invalid. Please reconnect." }, 401);
    const ghUser = await ghUserRes.json();
    login = String(ghUser.login || "").toLowerCase();
  }
  if (!login) return json({ error: "Could not identify your GitHub username." }, 403);
  const { data: install, error: installError } = await db.from("github_installations").select("installation_id,account_login").ilike("account_login", login).maybeSingle();
  if (installError || !install) return json({ error: "No GitHub App installation was found for @" + login + ". Check that the app is installed on this account." }, 404);
  const jwt = await appJwt("5994777", privateKey);
  const tokenResponse = await fetch("https://api.github.com/app/installations/" + install.installation_id + "/access_tokens", {
    method: "POST", headers: { Authorization: "Bearer " + jwt, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (!tokenResponse.ok) return json({ error: "GitHub could not create an installation token.", detail: await tokenResponse.text() }, 502);
  const tokenData = await tokenResponse.json();
  const gh = tokenData.token as string;

  if (req.method === "POST") {
    const body = await req.json().catch(() => ({}));
    if (body.action !== "track" || !Number.isFinite(Number(body.repo_id)) || typeof body.is_tracked !== "boolean") return json({ error: "Invalid repository update." }, 400);
    const { data: repo, error: repoError } = await db.from("github_repositories").select("repo_id").eq("repo_id", Number(body.repo_id)).eq("installation_id", install.installation_id).maybeSingle();
    if (repoError || !repo) return json({ error: "Repository not found for this installation." }, 404);
    const { error } = await db.from("github_repositories").update({ is_tracked: body.is_tracked }).eq("repo_id", Number(body.repo_id));
    if (error) return json({ error: "Could not update tracking preference.", detail: error.message }, 500);
    return json({ ok: true });
  }

  const headers = { Authorization: "Bearer " + gh, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  const ghRepos: any[] = [];
  for (let page = 1; page <= 10; page++) {
    const response = await fetch("https://api.github.com/installation/repositories?per_page=100&page=" + page, { headers });
    if (!response.ok) return json({ error: "Could not list GitHub repositories.", detail: await response.text() }, 502);
    const data = await response.json();
    ghRepos.push(...(data.repositories || []));
    if (!data.repositories || data.repositories.length < 100) break;
  }
  if (ghRepos.length) {
    const { data: priorRows } = await db.from("github_repositories").select("repo_id,is_tracked").eq("installation_id", install.installation_id);
    const tracked = new Map((priorRows || []).map((r: any) => [r.repo_id, r.is_tracked]));
    const rows = ghRepos.map(r => ({ repo_id: r.id, installation_id: install.installation_id, full_name: r.full_name, is_private: !!r.private, default_branch: r.default_branch || null, html_url: r.html_url || null, is_tracked: tracked.get(r.id) ?? false }));
    const { error } = await db.from("github_repositories").upsert(rows, { onConflict: "repo_id", ignoreDuplicates: false });
    if (error) return json({ error: "Could not sync repository list.", detail: error.message }, 500);
  }
  const { data: repos, error: listError } = await db.from("github_repositories").select("repo_id,full_name,is_private,default_branch,html_url,is_tracked,added_at").eq("installation_id", install.installation_id).order("full_name");
  if (listError) return json({ error: listError.message }, 500);
  const trackedIds = (repos || []).filter(r => r.is_tracked).map(r => r.repo_id);
  let commits: any[] = [];
  if (trackedIds.length) {
    const { data, error } = await db.from("github_commits").select("repo_id,sha,message,author_name,author_login,committed_at,commit_url").in("repo_id", trackedIds).order("committed_at", { ascending: false }).limit(100);
    if (error) return json({ error: error.message }, 500);
    commits = data || [];
  }
  return json({ ok: true, account: login, repositories: repos || [], commits });
});
