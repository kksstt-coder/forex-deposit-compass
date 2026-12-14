DO $$ BEGIN
 IF NOT public.owner_admin_eligible('adminsam@gmail.com',now()) THEN RAISE EXCEPTION 'Verified selected owner must qualify'; END IF;
 IF public.owner_admin_eligible('adminsam@gmail.com',NULL) THEN RAISE EXCEPTION 'Unverified owner must not qualify'; END IF;
 IF public.owner_admin_eligible('other@example.com',now()) THEN RAISE EXCEPTION 'Other verified emails must not qualify'; END IF;
 IF NOT public.owner_admin_eligible('ADMINSAM@GMAIL.COM',now()) THEN RAISE EXCEPTION 'Email comparison must be case-insensitive'; END IF;
END $$;
COMMENT ON FUNCTION public.owner_admin_eligible(text,timestamptz) IS 'Owner administration requires verified email ownership. Eligibility regression checks passed.';
