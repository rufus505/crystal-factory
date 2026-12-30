# Discord Leaderboard Setup

This integration posts the overall crystal leaderboard (Top 10) to one Discord channel every five minutes. It edits the same Discord message on later runs instead of posting a new message each time.

## 1. Create a Discord webhook

In the target channel, open **Edit Channel → Integrations → Webhooks**, create a webhook, and copy its URL. Keep the URL private.

## 2. Deploy the Edge Function

Deploy `supabase/functions/discord-leaderboard/index.ts` as the Supabase Edge Function named `discord-leaderboard` with JWT verification disabled. The function performs its own shared-secret check.

In **Supabase Dashboard → Edge Functions → Secrets**, add:

- `DISCORD_WEBHOOK_URL`: the webhook URL from step 1
- `DISCORD_CRON_SECRET`: a newly generated, long random secret (at least 32 characters)

Do not put either value in GitHub or commit them to the repository.

## 3. Apply the database migration

Apply `20261230100000_create_discord_leaderboard_state.sql` to create the private table that stores the Discord message ID. The table is restricted to `service_role`.

## 4. Enable the scheduler and store the cron secret

Run the following in the Supabase SQL Editor. Replace the placeholder with the exact same value used for `DISCORD_CRON_SECRET` in step 2. This stores the value encrypted in Supabase Vault for the scheduled request.

```sql
select vault.create_secret(
  'REPLACE_WITH_THE_SAME_DISCORD_CRON_SECRET',
  'crystal_factory_discord_cron_secret'
);
```

Enable the required extensions if they are not already enabled:

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
```

Then schedule the five-minute job:

```sql
select cron.schedule(
  'crystal-factory-discord-leaderboard',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://hprfqlgbcnothpuroltd.supabase.co/functions/v1/discord-leaderboard',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'crystal_factory_discord_cron_secret'
      )
    ),
    body := '{}'::jsonb
  );
  $$
);
```

Run the scheduling statement only once. To remove the job later:

```sql
select cron.unschedule('crystal-factory-discord-leaderboard');
```

## 5. Verify

Invoke the Edge Function once with a POST request and the `x-cron-secret` header, or wait for the first scheduled run. The function returns an entry count and updates the same Discord message on each run.

Check **Database → Cron → Jobs** and the Edge Function logs if the message does not appear.

## Security notes

- The webhook URL and cron secret are server-side secrets only.
- The function accepts requests only when the shared cron secret matches.
- The message contains public display names and lifetime crystal totals already present on the public leaderboard.
- The leaderboard is not proof of achievement; scores remain client-submitted as documented in the main README.
