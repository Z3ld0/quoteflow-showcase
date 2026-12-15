-- LOCAL/ISOLATED DEMO ONLY. No shared administrator password is created.
-- `supabase db reset` loads this seed locally after applying migrations.
-- Each anonymous Auth visitor calls qf_bootstrap_demo() through the BFF; the
-- seed transaction creates two organizations, four customers, ten opportunities
-- in the visible organization, six quotes plus a revised version and one
-- generated synthetic attachment. Dates are relative to the seed instant.
-- The function refuses activation if an actual service organization exists.
select public.qf_configure_environment(true);
