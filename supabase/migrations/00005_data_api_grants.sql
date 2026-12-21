-- =============================================================================
-- PETOPIA — Migration 00005: Explicit Data API Role Grants (Least Privilege)
-- RLS policies continue to enforce row-level access control on every table.
-- =============================================================================

-- Anonymous (public marketplace browsing only)
grant select on table public.categories to anon;
grant select on table public.vendor_profiles to anon;
grant select on table public.products to anon;

-- Authenticated users (scoped strictly by RLS policies)
grant select, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.vendor_profiles to authenticated;
grant select, insert, update, delete on table public.pets to authenticated;
grant select, insert, update, delete on table public.categories to authenticated;
grant select, insert, update, delete on table public.products to authenticated;
grant select, update on table public.orders to authenticated;
grant select on table public.order_items to authenticated;
grant select on table public.ai_recommendations to authenticated;
