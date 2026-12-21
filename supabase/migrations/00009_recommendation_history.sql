-- The authenticated Edge Function persists validated results with its service client.
-- Keep app roles read-only and owner-scoped.
grant select,insert on public.ai_recommendations to service_role;
