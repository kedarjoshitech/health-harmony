import { createClient } from "npm:@supabase/supabase-js@2";
import {
  BACKUP_TABLES,
  PURGEABLE_TABLES,
  PURGE_THRESHOLD_BYTES,
  backupFileSlug,
  backupMonthLabel,
  purgeCutoff,
  shouldPurge,
} from "../_shared/backupPolicy.ts";

// Monthly full backup of every person's health data into a PRIVATE GitHub
// repository, then (only if the database is near full) trims log entries
// older than 12 months. Triggered by cron (x-cron-secret) for everyone, or by
// a signed-in user from Settings for their own data.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-cron-secret, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const REPO_NAME = "health-dashboard-backups";
const GATEWAY_URL = "https://connector-gateway.lovable.dev/github";

class GitHubError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function makeGitHub() {
  const lovableKey = Deno.env.get("LOVABLE_API_KEY");
  const githubKey = Deno.env.get("GITHUB_API_KEY");
  if (!lovableKey) throw new Error("LOVABLE_API_KEY is not configured");
  if (!githubKey) throw new Error("GITHUB_API_KEY is not configured");

  // deno-lint-ignore no-explicit-any
  return async function gh(path: string, method = "GET", body?: unknown): Promise<any> {
    const res = await fetch(`${GATEWAY_URL}/${path}`, {
      method,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": githubKey,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      console.error(`GitHub ${method} ${path} failed [${res.status}]: ${text}`);
      throw new GitHubError(res.status, `GitHub ${method} ${path} failed [${res.status}]: ${text.slice(0, 400)}`);
    }
    return res.status === 204 ? null : res.json();
  };
}

// deno-lint-ignore no-explicit-any
async function fetchAllRows(sb: any, table: string, userId: string): Promise<unknown[]> {
  const pageSize = 1000;
  let from = 0;
  let all: unknown[] = [];
  while (true) {
    const { data, error } = await sb
      .from(table)
      .select("*")
      .eq("user_id", userId)
      .order("id")
      .range(from, from + pageSize - 1);
    if (error) throw new Error(`Reading ${table} failed: ${error.message}`);
    if (!data || data.length === 0) break;
    all = all.concat(data);
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return all;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const sb = createClient(supabaseUrl, serviceKey);

  // ---- Who is asking? cron = everyone, signed-in user = only themselves ----
  const cronSecret = Deno.env.get("CRON_SECRET");
  let onlyUserId: string | null = null;
  const isCron = !!cronSecret && req.headers.get("x-cron-secret") === cronSecret;
  if (!isCron) {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data, error } = await userClient.auth.getClaims(authHeader.replace("Bearer ", ""));
    if (error || !data?.claims?.sub) return json({ error: "Unauthorized" }, 401);
    onlyUserId = data.claims.sub as string;
  }

  const now = new Date();
  const month = backupMonthLabel(now);

  let profilesQuery = sb.from("profiles").select("user_id, display_name");
  if (onlyUserId) profilesQuery = profilesQuery.eq("user_id", onlyUserId);
  const { data: profiles, error: profErr } = await profilesQuery;
  if (profErr) return json({ error: profErr.message }, 500);
  if (!profiles || profiles.length === 0) return json({ error: "No profiles to back up" }, 404);

  // ---- Build each person's snapshot ----
  const snapshots: {
    userId: string;
    slug: string;
    content: string;
    counts: Record<string, number>;
    total: number;
  }[] = [];
  try {
    for (const p of profiles) {
      const data: Record<string, unknown[]> = {};
      const counts: Record<string, number> = {};
      for (const table of BACKUP_TABLES) {
        const rows = await fetchAllRows(sb, table, p.user_id);
        data[table] = rows;
        counts[table] = rows.length;
      }
      const total = Object.values(counts).reduce((s, n) => s + n, 0);
      const backup = {
        generatedAt: now.toISOString(),
        source: "github-monthly",
        userId: p.user_id,
        displayName: p.display_name,
        counts,
        data,
      };
      snapshots.push({
        userId: p.user_id,
        slug: backupFileSlug(p.display_name, p.user_id),
        content: JSON.stringify(backup, null, 1),
        counts,
        total,
      });
    }
  } catch (e) {
    console.error("snapshot error:", e);
    return json({ error: (e as Error).message }, 500);
  }

  // ---- Commit everything to the private repo in a single commit ----
  let repoFullName = "";
  let commitSha = "";
  const filePaths: Record<string, string> = {};
  try {
    const gh = makeGitHub();
    const me = await gh("user");
    const owner = me.login as string;
    repoFullName = `${owner}/${REPO_NAME}`;

    // deno-lint-ignore no-explicit-any
    let repo: any;
    try {
      repo = await gh(`repos/${owner}/${REPO_NAME}`);
    } catch (e) {
      if (!(e instanceof GitHubError) || e.status !== 404) throw e;
      repo = await gh("user/repos", "POST", {
        name: REPO_NAME,
        private: true,
        auto_init: true,
        description: "Private monthly backups of Health n Harmony data. Do not make public.",
      });
      await sleep(2500); // give GitHub a moment to create the first commit
    }
    if (!repo.private) {
      throw new Error(`Refusing to back up: ${repoFullName} is PUBLIC. Make it private first.`);
    }
    const branch = repo.default_branch || "main";

    // deno-lint-ignore no-explicit-any
    let ref: any = null;
    for (let i = 0; i < 4 && !ref; i++) {
      try {
        ref = await gh(`repos/${owner}/${REPO_NAME}/git/ref/heads/${branch}`);
      } catch (e) {
        if (i === 3) throw e;
        await sleep(2000);
      }
    }
    const headSha = ref.object.sha as string;
    const headCommit = await gh(`repos/${owner}/${REPO_NAME}/git/commits/${headSha}`);

    const tree: { path: string; mode: string; type: string; sha: string }[] = [];
    const manifest: Record<string, unknown> = { month, generatedAt: now.toISOString(), people: [] };
    for (const s of snapshots) {
      const blob = await gh(`repos/${owner}/${REPO_NAME}/git/blobs`, "POST", {
        content: s.content,
        encoding: "utf-8",
      });
      const monthPath = `backups/${month}/${s.slug}.json`;
      tree.push({ path: monthPath, mode: "100644", type: "blob", sha: blob.sha });
      tree.push({ path: `latest/${s.slug}.json`, mode: "100644", type: "blob", sha: blob.sha });
      filePaths[s.userId] = monthPath;
      (manifest.people as unknown[]).push({ file: monthPath, totalRecords: s.total, counts: s.counts });
    }
    const manifestBlob = await gh(`repos/${owner}/${REPO_NAME}/git/blobs`, "POST", {
      content: JSON.stringify(manifest, null, 2),
      encoding: "utf-8",
    });
    tree.push({ path: `backups/${month}/manifest.json`, mode: "100644", type: "blob", sha: manifestBlob.sha });

    const newTree = await gh(`repos/${owner}/${REPO_NAME}/git/trees`, "POST", {
      base_tree: headCommit.tree.sha,
      tree,
    });
    const commit = await gh(`repos/${owner}/${REPO_NAME}/git/commits`, "POST", {
      message: `Health backup ${month} (${isCron ? "automatic" : "manual"}) — ${snapshots.reduce((s, x) => s + x.total, 0)} records`,
      tree: newTree.sha,
      parents: [headSha],
    });
    await gh(`repos/${owner}/${REPO_NAME}/git/refs/heads/${branch}`, "PATCH", { sha: commit.sha });
    commitSha = commit.sha;
  } catch (e) {
    const message = (e as Error).message;
    console.error("GitHub backup failed:", message);
    await sb.from("backup_runs").insert(
      snapshots.map((s) => ({
        user_id: s.userId,
        run_month: month,
        status: "failed",
        repo: repoFullName || null,
        total_records: s.total,
        counts: s.counts,
        error: message.slice(0, 1000),
      })),
    );
    return json({ error: "GitHub backup failed", details: message }, 502);
  }

  // ---- Space safety: only trim when the database is near full ----
  let dbSize = 0;
  const { data: sizeData, error: sizeErr } = await sb.rpc("get_database_size_bytes");
  if (sizeErr) console.error("db size check failed:", sizeErr.message);
  else dbSize = Number(sizeData) || 0;

  const purge = !sizeErr && shouldPurge(dbSize, true);
  const cutoff = purgeCutoff(now);
  const purgedByUser: Record<string, number> = {};
  if (purge) {
    for (const s of snapshots) {
      let purged = 0;
      for (const t of PURGEABLE_TABLES) {
        const cut = t.isDate ? cutoff.toISOString().slice(0, 10) : cutoff.toISOString();
        const { count, error } = await sb
          .from(t.table)
          .delete({ count: "exact" })
          .eq("user_id", s.userId)
          .lt(t.column, cut);
        if (error) console.error(`purge ${t.table} failed:`, error.message);
        else purged += count ?? 0;
      }
      purgedByUser[s.userId] = purged;
    }
  }

  await sb.from("backup_runs").insert(
    snapshots.map((s) => ({
      user_id: s.userId,
      run_month: month,
      status: "success",
      repo: repoFullName,
      file_path: filePaths[s.userId],
      commit_sha: commitSha,
      total_records: s.total,
      counts: s.counts,
      db_size_bytes: dbSize || null,
      purged_records: purgedByUser[s.userId] ?? 0,
    })),
  );

  return json({
    ok: true,
    month,
    repo: repoFullName,
    commit: commitSha,
    people: snapshots.map((s) => ({ file: filePaths[s.userId], records: s.total })),
    databaseBytes: dbSize,
    purgeThresholdBytes: PURGE_THRESHOLD_BYTES,
    purged: purge,
  });
});
