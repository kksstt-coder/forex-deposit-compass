ALTER TABLE public.profiles ADD COLUMN wallet_address text UNIQUE;

CREATE TABLE public.wallet_login_challenges (
  nonce uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  address text NOT NULL,
  message text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.wallet_login_challenges FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.wallet_login_challenges TO service_role;
ALTER TABLE public.wallet_login_challenges ENABLE ROW LEVEL SECURITY;
CREATE INDEX wallet_login_challenges_expires_at_idx ON public.wallet_login_challenges (expires_at);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _code text;
  _ref uuid;
  _given text := nullif(trim(NEW.raw_user_meta_data->>'invite_code'), '');
  _wallet text := nullif(trim(NEW.raw_app_meta_data->>'wallet_address'), '');
BEGIN
  IF _given IS NOT NULL THEN
    SELECT id INTO _ref FROM public.profiles WHERE invite_code = _given;
    IF _ref IS NULL THEN
      RAISE EXCEPTION 'Invalid invite code';
    END IF;
  END IF;
  LOOP
    _code := lpad((floor(random() * 1000000))::int::text, 6, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE invite_code = _code);
  END LOOP;
  INSERT INTO public.profiles (id, email, first_name, middle_name, last_name, phone, country, invite_code, referred_by, wallet_address)
  VALUES (NEW.id, CASE WHEN _wallet IS NULL THEN NEW.email END,
    NEW.raw_user_meta_data->>'first_name', NEW.raw_user_meta_data->>'middle_name',
    NEW.raw_user_meta_data->>'last_name', NEW.raw_user_meta_data->>'phone',
    NEW.raw_user_meta_data->>'country', _code, _ref, _wallet);
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_admin_traders(_search text DEFAULT '',_offset integer DEFAULT 0)
RETURNS TABLE(user_id uuid,email text,first_name text,last_name text,mode text,pending_orders bigint,total_orders bigint,updated_at timestamptz,total_count bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 RETURN QUERY SELECT p.id,coalesce(p.email,p.wallet_address)::text,p.first_name::text,p.last_name::text,coalesce(s.mode,'always_lose'),
 (SELECT count(*) FROM public.trade_orders o WHERE o.user_id=p.id AND o.status='pending'),
 (SELECT count(*) FROM public.trade_orders o WHERE o.user_id=p.id),s.updated_at,count(*) OVER()
 FROM public.profiles p LEFT JOIN public.trader_trade_settings s ON s.user_id=p.id
 WHERE coalesce(p.email,p.wallet_address,'') ILIKE '%'||left(coalesce(_search,''),100)||'%' OR concat_ws(' ',p.first_name,p.last_name) ILIKE '%'||left(coalesce(_search,''),100)||'%' OR p.id::text=coalesce(_search,'')
 ORDER BY coalesce(p.email,p.wallet_address),p.id LIMIT 50 OFFSET greatest(coalesce(_offset,0),0);
END $$;
REVOKE ALL ON FUNCTION public.get_admin_traders(text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_admin_traders(text,integer) TO authenticated;