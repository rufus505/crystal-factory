import "jsr:@supabase/functions-js/edge-runtime.d.ts";

type LeaderboardRow = {
  player_name: string;
  total_crystals: number | string;
};

const jsonHeaders = { "Content-Type": "application/json" };

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: jsonHeaders,
  });
}

function escapeMarkdown(value: string) {
  return value
    .replace(/[\\`*_{}\[\]()#+.!|>~-]/g, "\\$&")
    .replace(/@/g, "@\u200b")
    .slice(0, 80);
}

function formatScore(value: number | string) {
  const score = Number(value);
  if (!Number.isSafeInteger(score) || score < 0) return "0";
  return new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(score);
}

function getConfig() {
  const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
  return {
    supabaseUrl: Deno.env.get("SUPABASE_URL") || "",
    serviceKey: secretKeys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "",
    webhookUrl: Deno.env.get("DISCORD_WEBHOOK_URL") || "",
    cronSecret: Deno.env.get("DISCORD_CRON_SECRET") || "",
  };
}

async function databaseRequest(path: string, init: RequestInit = {}) {
  const { supabaseUrl, serviceKey } = getConfig();
  const response = await fetch(supabaseUrl + "/rest/v1/" + path, {
    ...init,
    headers: {
      apikey: serviceKey,
      Authorization: "Bearer " + serviceKey,
      ...init.headers,
    },
  });
  if (!response.ok) {
    throw new Error("Supabase request failed (" + response.status + ").");
  }
  return response;
}

function validateWebhookUrl(value: string) {
  const url = new URL(value);
  const validHost = url.hostname === "discord.com" || url.hostname === "discordapp.com";
  const validPath = /^\/api\/webhooks\/\d+\/[^/]+$/.test(url.pathname);
  if (url.protocol !== "https:" || !validHost || !validPath) {
    throw new Error("DISCORD_WEBHOOK_URL is not a valid Discord webhook URL.");
  }
  return url;
}

async function postOrUpdateMessage(webhookUrl: URL, messageId: string | null, payload: unknown) {
  if (messageId) {
    const editUrl = new URL(webhookUrl.toString());
    editUrl.pathname += "/messages/" + encodeURIComponent(messageId);
    const update = await fetch(editUrl, {
      method: "PATCH",
      headers: jsonHeaders,
      body: JSON.stringify(payload),
    });
    if (update.ok) return messageId;
    if (update.status !== 404) {
      throw new Error("Discord message update failed (" + update.status + ").");
    }
  }

  const createUrl = new URL(webhookUrl.toString());
  createUrl.searchParams.set("wait", "true");
  const create = await fetch(createUrl, {
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify(payload),
  });
  if (!create.ok) {
    throw new Error("Discord message creation failed (" + create.status + ").");
  }
  const message = await create.json();
  if (typeof message.id !== "string") {
    throw new Error("Discord did not return a message ID.");
  }
  return message.id as string;
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  const config = getConfig();
  if (!config.supabaseUrl || !config.serviceKey || !config.webhookUrl || !config.cronSecret) {
    return jsonResponse({ error: "Discord leaderboard function is not configured." }, 500);
  }

  const suppliedSecret = request.headers.get("x-cron-secret") || "";
  if (suppliedSecret.length !== config.cronSecret.length || suppliedSecret !== config.cronSecret) {
    return jsonResponse({ error: "Unauthorized." }, 401);
  }

  try {
    const webhookUrl = validateWebhookUrl(config.webhookUrl);
    const leaderboardResponse = await databaseRequest(
      "leaderboard_players?select=player_name,total_crystals&order=total_crystals.desc,updated_at.asc&limit=10",
    );
    const rows = await leaderboardResponse.json() as LeaderboardRow[];

    const stateResponse = await databaseRequest(
      "discord_leaderboard_state?select=message_id&id=eq.1&limit=1",
    );
    const stateRows = await stateResponse.json() as Array<{ message_id: string }>;
    const previousMessageId = stateRows[0]?.message_id || null;

    const description = rows.length
      ? rows.map((row, index) =>
        `**${index + 1}.** ${escapeMarkdown(String(row.player_name))} — **${formatScore(row.total_crystals)}**`
      ).join("\n")
      : "まだランキングデータがありません。";

    const payload = {
      embeds: [{
        title: "🏆 CRYSTAL FACTORY | 総合ランキング TOP 10",
        description,
        color: 0x5865f2,
        footer: { text: "CRYSTAL FACTORY Official • 5分ごとに自動更新" },
        timestamp: new Date().toISOString(),
      }],
      allowed_mentions: { parse: [] },
    };

    const messageId = await postOrUpdateMessage(webhookUrl, previousMessageId, payload);
    await databaseRequest(
      "discord_leaderboard_state?on_conflict=id",
      {
        method: "POST",
        headers: { ...jsonHeaders, Prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ id: 1, message_id: messageId, updated_at: new Date().toISOString() }),
      },
    );

    return jsonResponse({ ok: true, updated: true, entries: rows.length });
  } catch (error) {
    console.error("Discord leaderboard update failed:", error);
    return jsonResponse({ error: "Discord leaderboard update failed." }, 500);
  }
});
