// Supabase Edge Function: github-sync
// Receives GitHub App webhooks and stores repository/commit activity.
// Required Supabase function secrets:
//   SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY
//   GITHUB_WEBHOOK_SECRET
//
// Deploy this file as: supabase/functions/github-sync/index.ts

import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-github-event, x-github-delivery, x-hub-signature-256",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function hex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifySignature(rawBody: string, signature: string, secret: string): Promise<boolean> {
  if (!signature.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody));
  const expected = `sha256=${hex(digest)}`;
  if (expected.length !== signature.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) mismatch |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return mismatch === 0;
}

function repositoryRow(repo: any, installationId: number) {
  return {
    repo_id: repo.id,
    installation_id: installationId,
    full_name: repo.full_name,
    is_private: Boolean(repo.private),
    default_branch: repo.default_branch ?? null,
    html_url: repo.html_url ?? null,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method === "GET") {
    return json({ ok: true, service: "github-sync", message: "GitHub webhook endpoint is ready." });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const webhookSecret = Deno.env.get("GITHUB_WEBHOOK_SECRET");
  if (!supabaseUrl || !serviceRoleKey || !webhookSecret) {
    return json({ error: "Server secrets are not configured." }, 500);
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256") ?? "";
  const valid = await verifySignature(rawBody, signature, webhookSecret);
  if (!valid) return json({ error: "Invalid webhook signature." }, 401);

  const event = req.headers.get("x-github-event") ?? "unknown";
  const deliveryId = req.headers.get("x-github-delivery");
  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return json({ error: "Invalid JSON payload." }, 400);
  }

  const db = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (deliveryId) {
    const { error } = await db.from("github_webhook_deliveries").upsert(
      { delivery_id: deliveryId, event_type: event },
      { onConflict: "delivery_id", ignoreDuplicates: true },
    );
    if (error) return json({ error: "Could not record webhook delivery.", detail: error.message }, 500);
  }

  const installationId = Number(payload.installation?.id);
  const account = payload.installation?.account;

  if (event === "installation" && payload.action === "deleted") {
    if (Number.isFinite(installationId) && installationId > 0) {
      const { error } = await db.from("github_repositories")
        .update({ is_tracked: false })
        .eq("installation_id", installationId);
      if (error) return json({ error: error.message }, 500);
    }
    return json({ ok: true, event, action: payload.action });
  }

  if (Number.isFinite(installationId) && installationId > 0 && account) {
    const { error } = await db.from("github_installations").upsert({
      installation_id: installationId,
      account_login: account.login,
      account_type: account.type ?? null,
    }, { onConflict: "installation_id" });
    if (error) return json({ error: "Could not save installation.", detail: error.message }, 500);
  }

  const repositories: any[] = [];
  if (event === "installation" && payload.action === "created") {
    repositories.push(...(payload.repositories ?? []));
  }
  if (event === "installation_repositories") {
    repositories.push(...(payload.repositories_added ?? []));
    const removed = payload.repositories_removed ?? [];
    for (const repo of removed) {
      const { error } = await db.from("github_repositories")
        .update({ is_tracked: false })
        .eq("repo_id", repo.id);
      if (error) return json({ error: "Could not update removed repository.", detail: error.message }, 500);
    }
  }

  if (repositories.length && Number.isFinite(installationId) && installationId > 0) {
    const { error } = await db.from("github_repositories").upsert(
      repositories.map((repo) => repositoryRow(repo, installationId)),
      { onConflict: "repo_id", ignoreDuplicates: false },
    );
    if (error) return json({ error: "Could not save repositories.", detail: error.message }, 500);
  }

  if (event === "push" && payload.repository && Number.isFinite(installationId) && installationId > 0) {
    const repo = payload.repository;
    const { data: priorRepo } = await db.from("github_repositories").select("is_tracked").eq("repo_id", repo.id).maybeSingle();
    const { error: repoError } = await db.from("github_repositories").upsert(
      [{ ...repositoryRow(repo, installationId), is_tracked: priorRepo?.is_tracked ?? false }],
      { onConflict: "repo_id", ignoreDuplicates: false },
    );
    if (repoError) return json({ error: "Could not save pushed repository.", detail: repoError.message }, 500);

    const commits = (payload.commits ?? []).map((item: any) => ({
      repo_id: repo.id,
      sha: item.id,
      message: item.message ?? "",
      author_name: item.author?.name ?? item.committer?.name ?? "Unknown",
      author_login: item.author?.username ?? null,
      committed_at: item.timestamp ?? null,
      commit_url: item.url ?? null,
    })).filter((item: any) => item.sha);

    if (commits.length) {
      const { error } = await db.from("github_commits").upsert(commits, {
        onConflict: "repo_id,sha",
        ignoreDuplicates: false,
      });
      if (error) return json({ error: "Could not save commits.", detail: error.message }, 500);
    }
  }

  return json({ ok: true, event, action: payload.action ?? null, savedRepositories: repositories.length });
});
