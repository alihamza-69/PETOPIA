-- =============================================================================
-- PETOPIA — Safe Demonstration Seed Data (Categories)
-- Run AFTER migrations 00001–00004. Safe to re-run (uses ON CONFLICT DO NOTHING).
-- Note: Vendor products, pets, and admin account should be created through real
-- Auth signups so UUIDs stay linked to auth.users.
-- =============================================================================

insert into public.categories (name, description)
values
  ('Dog Dry Food', 'Organic kibble and balanced dry meals formulated for dogs.'),
  ('Cat Dry Food', 'Nutrient-rich dry kibble tailored for feline dietary needs.'),
  ('Wet Food', 'Moisture-rich organic cans and pouches for cats and dogs.'),
  ('Organic Treats', 'Limited-ingredient natural snacks and training treats.'),
  ('Sensitive Stomach', 'Gentle, easily digestible formulas free from common irritants.'),
  ('Puppy & Kitten', 'Growth-focused nutrition for young puppies and kittens.')
on conflict (name) do nothing;

-- -----------------------------------------------------------------------------
-- HOW TO PROMOTE YOUR FIRST ADMIN USER (run manually once after signing up):
--
-- update public.profiles
-- set role = 'admin'
-- where email = 'your-admin-email@example.com';
-- -----------------------------------------------------------------------------
