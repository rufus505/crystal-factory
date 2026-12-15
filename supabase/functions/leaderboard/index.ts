import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  createFixedWindowRateLimiter,
  isUuid,
  validatePlayerName,
  validateScore,
} from "../../../src/leaderboard-validation.js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function getKeys() {
  const publishableKeys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}");
  const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
  return {
    publishableKey: publishableKeys.default || Deno.env.get("SUPABASE_ANON_KEY") || "",
    secretKey: secretKeys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "",
    url: Deno.env.get("SUPABASE_URL") || "",
  };
}

async function databaseRequest(path: string, init: RequestInit = {}) {
  const { url, secretKey } = getKeys();
  const response = await fetch(url + "/rest/v1/" + path, {
    ...init,
    headers: {
      apikey: secretKey,
      Authorization: "Bearer " + secretKey,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  if (!response.ok) {
    const message = await response.text();
    throw new Error("Database request failed: " + response.status + " " + message.slice(0, 200));
  }
  return response;
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function validateName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name.length >= 1 && name.length <= 20 ? name : null;
}

async function syncPlayer(body: Record<string, unknown>) {
  const guestId = body.guestId;
  const playerName = validateName(body.playerName);
  const totalCrystals = body.totalCrystals;
  if (!isUuid(guestId) || !playerName ||
      !Number.isSafeInteger(totalCrystals) || Number(totalCrystals) < 0) {
    return jsonResponse({ error: "Invalid player data." }, 400);
  }

  const encodedId = encodeURIComponent(guestId);
  const currentResponse = await databaseRequest(
    "leaderboard_players?select=id,total_crystals&guest_id=eq." + encodedId + "&limit=1",
  );
  const currentRows = await currentResponse.json();

  if (currentRows.length === 0) {
    const insertResponse = await fetch(getKeys().url + "/rest/v1/leaderboard_players", {
      method: "POST",
      headers: {
        apikey: getKeys().secretKey,
        Authorization: "Bearer " + getKeys().secretKey,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        guest_id: guestId,
        player_name: playerName,
        total_crystals: totalCrystals,
      }),
    });
    if (insertResponse.ok) return jsonResponse({ ok: true });
    if (insertResponse.status !== 409) {
      return jsonResponse({ error: "Could not register player." }, 500);
    }
    const retryResponse = await databaseRequest(
      "leaderboard_players?select=id,total_crystals&guest_id=eq." + encodedId + "&limit=1",
    );
    currentRows.push(...await retryResponse.json());
  }

  const updateName = await databaseRequest(
    "leaderboard_players?guest_id=eq." + encodedId,
    {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ player_name: playerName }),
    },
  );

  const currentScore = Number(currentRows[0]?.total_crystals ?? -1);
  if (Number(totalCrystals) > currentScore) {
    await databaseRequest(
      "leaderboard_players?guest_id=eq." + encodedId + "&total_crystals=lt." + Number(totalCrystals),
      {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ total_crystals: totalCrystals, updated_at: new Date().toISOString() }),
      },
    );
  }
  return jsonResponse({ ok: true });
}


async function getLeaderboard(body: Record<string, unknown>) {
  const guestId = isUuid(body.guestId) ? body.guestId : null;
  const topResponse = await databaseRequest(
    "leaderboard_players?select=guest_id,player_name,total_crystals&order=total_crystals.desc,updated_at.asc&limit=50",
  );
  const topRows = await topResponse.json();
  let self: { rank: number; totalCrystals: number } | null = null;

  if (guestId) {
    const selfResponse = await databaseRequest(
      "leaderboard_players?select=total_crystals&guest_id=eq." + encodeURIComponent(guestId) + "&limit=1",
    );
    const selfRows = await selfResponse.json();
    if (selfRows.length > 0) {
      const score = Number(selfRows[0].total_crystals);
      const rankResponse = await databaseRequest(
        "leaderboard_players?select=id&total_crystals=gt." + score,
        { headers: { Prefer: "count=exact", Range: "0-0" } },
      );
      const contentRange = rankResponse.headers.get("content-range") || "*/0";
      const count = Number(contentRange.split("/")[1]);
      self = { rank: (Number.isFinite(count) ? count : 0) + 1, totalCrystals: score };
    }
  }

  const champion = topRows[0] ?? null;
  return jsonResponse({
    top: topRows.map((row: Record<string, unknown>) => ({
      playerName: row.player_name,
      totalCrystals: Number(row.total_crystals),
      isYou: guestId !== null && row.guest_id === guestId,
    })),
    self,
    worldChampion: champion ? {
      playerName: champion.player_name,
      totalCrystals: Number(champion.total_crystals),
    } : null,
    isWorldChampion: guestId !== null && champion?.guest_id === guestId,
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  const keys = getKeys();
  if (!keys.url || !keys.secretKey || !keys.publishableKey) {
    return jsonResponse({ error: "Server configuration is incomplete." }, 500);
  }
  if (request.headers.get("apikey") !== keys.publishableKey) {
    return jsonResponse({ error: "Invalid API key." }, 401);
  }

  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonResponse({ error: "Invalid request body." }, 400);
    }
    if (body.action === "sync") return await syncPlayer(body);
    if (body.action === "leaderboard") return await getLeaderboard(body);
    return jsonResponse({ error: "Unknown action." }, 400);
  } catch (error) {
    console.error("Leaderboard request failed:", error);
    return jsonResponse({ error: "Leaderboard service is temporarily unavailable." }, 500);
  }
});
