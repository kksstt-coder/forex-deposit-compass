CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  first_name text,
  middle_name text,
  last_name text,
  phone text,
  country text,
  invite_code text NOT NULL UNIQUE,
  referred_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  balance numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile read" ON public.profiles FOR SELECT TO authenticated USING ((select auth.uid()) = id);
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING ((select auth.uid()) = id) WITH CHECK ((select auth.uid()) = id);

CREATE OR REPLACE FUNCTION public.invite_code_exists(_code text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE invite_code = _code)
$$;
GRANT EXECUTE ON FUNCTION public.invite_code_exists(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.count_my_referrals()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*)::int FROM public.profiles WHERE referred_by = auth.uid()
$$;
GRANT EXECUTE ON FUNCTION public.count_my_referrals() TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _code text;
  _ref uuid;
  _given text := nullif(trim(NEW.raw_user_meta_data->>'invite_code'), '');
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
  INSERT INTO public.profiles (id, email, first_name, middle_name, last_name, phone, country, invite_code, referred_by)
  VALUES (NEW.id, NEW.email,
    NEW.raw_user_meta_data->>'first_name', NEW.raw_user_meta_data->>'middle_name',
    NEW.raw_user_meta_data->>'last_name', NEW.raw_user_meta_data->>'phone',
    NEW.raw_user_meta_data->>'country', _code, _ref);
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (first_name, middle_name, last_name, phone, country) ON public.profiles TO authenticated;
REVOKE EXECUTE ON FUNCTION public.count_my_referrals() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.count_my_referrals() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
CREATE TABLE public.kyc_submissions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 identity_path text NOT NULL,
 address_path text NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id)
);
GRANT SELECT ON public.kyc_submissions TO authenticated;
GRANT INSERT(user_id,identity_path,address_path) ON public.kyc_submissions TO authenticated;
GRANT ALL ON public.kyc_submissions TO service_role;
ALTER TABLE public.kyc_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own KYC" ON public.kyc_submissions FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY "Submit own KYC" ON public.kyc_submissions FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()) AND status='pending');
CREATE FUNCTION public.validate_kyc_submission() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p text; obj record;
BEGIN
 IF NEW.identity_path=NEW.address_path THEN RAISE EXCEPTION 'Two different documents are required'; END IF;
 FOREACH p IN ARRAY ARRAY[NEW.identity_path,NEW.address_path] LOOP
  IF split_part(p,'/',1)<>NEW.user_id::text THEN RAISE EXCEPTION 'Invalid document owner'; END IF;
  SELECT metadata INTO obj FROM storage.objects WHERE bucket_id='kyc-documents' AND name=p;
  IF NOT FOUND THEN RAISE EXCEPTION 'Document not uploaded'; END IF;
  IF COALESCE((obj.metadata->>'size')::bigint,0)<=0 OR (obj.metadata->>'size')::bigint>10485760 OR COALESCE(obj.metadata->>'mimetype','') NOT IN ('image/jpeg','image/png','application/pdf') THEN RAISE EXCEPTION 'Invalid document format or size'; END IF;
 END LOOP;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_kyc_before_insert BEFORE INSERT ON public.kyc_submissions FOR EACH ROW EXECUTE FUNCTION public.validate_kyc_submission();
CREATE POLICY "Upload own KYC files" ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='kyc-documents' AND (storage.foldername(name))[1]=(select auth.uid())::text AND lower(storage.extension(name)) IN ('jpg','jpeg','png','pdf') AND NOT EXISTS(SELECT 1 FROM public.kyc_submissions WHERE user_id=(select auth.uid())));
CREATE POLICY "Read own KYC files" ON storage.objects FOR SELECT TO authenticated USING(bucket_id='kyc-documents' AND (storage.foldername(name))[1]=(select auth.uid())::text);
CREATE POLICY "Remove unsubmitted own KYC files" ON storage.objects FOR DELETE TO authenticated USING(bucket_id='kyc-documents' AND (storage.foldername(name))[1]=(select auth.uid())::text AND NOT EXISTS(SELECT 1 FROM public.kyc_submissions WHERE user_id=(select auth.uid()) AND (identity_path=name OR address_path=name)));

CREATE TYPE public.app_role AS ENUM ('admin','user');
CREATE TABLE public.user_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, role public.app_role NOT NULL, UNIQUE(user_id, role));
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role) $$;

CREATE TABLE public.deposit_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount_usd numeric(14,2) NOT NULL CHECK (amount_usd > 0),
  currency text NOT NULL CHECK (currency IN ('USD','MMK')),
  method text NOT NULL,
  amount_paid numeric(18,2) NOT NULL CHECK (amount_paid > 0),
  payer_name text NOT NULL CHECK (length(payer_name) BETWEEN 1 AND 100),
  payer_account text NOT NULL CHECK (length(payer_account) BETWEEN 1 AND 200),
  reference text NOT NULL CHECK (length(reference) BETWEEN 1 AND 200),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  admin_note text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT deposit_method_matches CHECK (
    (currency='USD' AND method IN ('USDT-TRC20','USDT-ERC20','USDT-BEP20','BTC','ETH')) OR
    (currency='MMK' AND method IN ('KBZPay','KBZ Bank','AYA Pay','AYA Bank','CB Pay','CB Bank','Wave Money','A Bank','Yoma Bank','UAB Pay'))
  )
);
GRANT SELECT, INSERT ON public.deposit_orders TO authenticated;
GRANT ALL ON public.deposit_orders TO service_role;
ALTER TABLE public.deposit_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own deposits" ON public.deposit_orders FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "admin read deposits" ON public.deposit_orders FOR SELECT TO authenticated USING (public.has_role((select auth.uid()),'admin'));
CREATE POLICY "submit own deposit" ON public.deposit_orders FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) AND status='pending' AND admin_note IS NULL AND reviewed_at IS NULL);
CREATE POLICY "admin read profiles" ON public.profiles FOR SELECT TO authenticated USING (public.has_role((select auth.uid()),'admin'));
CREATE INDEX deposit_orders_status_idx ON public.deposit_orders(status, created_at DESC);
CREATE OR REPLACE FUNCTION public.review_deposit(_id uuid, _approve boolean, _note text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.deposit_orders;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  SELECT * INTO o FROM public.deposit_orders WHERE id=_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF o.status <> 'pending' THEN RAISE EXCEPTION 'Order already reviewed'; END IF;
  UPDATE public.deposit_orders SET status = CASE WHEN _approve THEN 'approved' ELSE 'rejected' END, admin_note=_note, reviewed_at=now() WHERE id=_id;
  IF _approve THEN UPDATE public.profiles SET balance = balance + o.amount_usd WHERE id=o.user_id; END IF;
END $$;
REVOKE ALL ON FUNCTION public.review_deposit(uuid,boolean,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.review_deposit(uuid,boolean,text) TO authenticated;
CREATE TABLE public.trade_orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 request_id uuid NOT NULL,
 symbol text NOT NULL CHECK (symbol IN ('EURUSD','GBPUSD','USDJPY','USDCHF','AUDUSD','USDCAD','NZDUSD','XAUUSD','XAGUSD')),
 side text NOT NULL CHECK (side IN ('long','short')),
 amount numeric(14,2) NOT NULL CHECK (amount >= 1),
 duration integer NOT NULL CHECK (duration IN (60,120,180,300)),
 profit_rate integer NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','won','lost')),
 outcome text CHECK (outcome IN ('win','loss')),
 payout numeric(14,2) NOT NULL DEFAULT 0,
 decided_by uuid,
 decided_at timestamptz,
 settled_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL,
 UNIQUE (user_id,request_id),
 CHECK (profit_rate = CASE duration WHEN 60 THEN 15 WHEN 120 THEN 20 WHEN 180 THEN 25 WHEN 300 THEN 30 END)
);
GRANT SELECT (id,user_id,symbol,side,amount,duration,profit_rate,status,payout,created_at,expires_at,settled_at) ON public.trade_orders TO authenticated;
GRANT ALL ON public.trade_orders TO service_role;
ALTER TABLE public.trade_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own trade orders" ON public.trade_orders FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
CREATE INDEX trade_orders_pending_idx ON public.trade_orders(user_id,expires_at) WHERE status='pending';
CREATE OR REPLACE FUNCTION public.place_trade(_symbol text,_side text,_amount numeric,_duration integer,_request_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE b numeric; existing public.trade_orders; new_id uuid; r integer;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
 IF _symbol IS NULL OR _symbol NOT IN ('EURUSD','GBPUSD','USDJPY','USDCHF','AUDUSD','USDCAD','NZDUSD','XAUUSD','XAGUSD') OR _side IS NULL OR _side NOT IN ('long','short') THEN RAISE EXCEPTION 'Invalid trade'; END IF;
 IF _amount IS NULL OR _amount::text IN ('NaN','Infinity','-Infinity') OR _amount < 1 OR _amount > 999999999999.99 OR _amount <> round(_amount,2) OR _request_id IS NULL THEN RAISE EXCEPTION 'Invalid amount'; END IF;
 r := CASE _duration WHEN 60 THEN 15 WHEN 120 THEN 20 WHEN 180 THEN 25 WHEN 300 THEN 30 END;
 IF r IS NULL THEN RAISE EXCEPTION 'Invalid duration'; END IF;
 SELECT balance INTO b FROM public.profiles WHERE id=auth.uid() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Account not found'; END IF;
 SELECT * INTO existing FROM public.trade_orders WHERE user_id=auth.uid() AND request_id=_request_id;
 IF FOUND THEN
  IF existing.symbol<>_symbol OR existing.side<>_side OR existing.amount<>_amount OR existing.duration<>_duration THEN RAISE EXCEPTION 'Request already used'; END IF;
  RETURN existing.id;
 END IF;
 IF b IS NULL OR b < _amount THEN RAISE EXCEPTION 'Insufficient balance'; END IF;
 UPDATE public.profiles SET balance=balance-_amount WHERE id=auth.uid();
 INSERT INTO public.trade_orders(user_id,request_id,symbol,side,amount,duration,profit_rate,expires_at)
 VALUES(auth.uid(),_request_id,_symbol,_side,_amount,_duration,r,clock_timestamp()+make_interval(secs=>_duration)) RETURNING id INTO new_id;
 RETURN new_id;
END $$;
REVOKE ALL ON FUNCTION public.place_trade(text,text,numeric,integer,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.place_trade(text,text,numeric,integer,uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.settle_trade_internal(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.trade_orders; paid numeric;
BEGIN
 SELECT * INTO o FROM public.trade_orders WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR o.status<>'pending' OR o.outcome IS NULL OR o.expires_at>clock_timestamp() THEN RETURN; END IF;
 paid := CASE WHEN o.outcome='win' THEN o.amount+round(o.amount*o.profit_rate/100,2) ELSE 0 END;
 IF paid>0 THEN UPDATE public.profiles SET balance=balance+paid WHERE id=o.user_id; END IF;
 UPDATE public.trade_orders SET status=CASE WHEN o.outcome='win' THEN 'won' ELSE 'lost' END,payout=paid,settled_at=clock_timestamp() WHERE id=o.id;
END $$;
REVOKE ALL ON FUNCTION public.settle_trade_internal(uuid) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.settle_my_trades()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t record;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
 FOR t IN SELECT id FROM public.trade_orders WHERE user_id=auth.uid() AND status='pending' AND outcome IS NOT NULL AND expires_at<=clock_timestamp() ORDER BY id LOOP
  PERFORM public.settle_trade_internal(t.id);
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.settle_my_trades() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.settle_my_trades() TO authenticated;
CREATE OR REPLACE FUNCTION public.set_trade_outcome(_id uuid,_outcome text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.trade_orders;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF _outcome IS NULL OR _outcome NOT IN ('win','loss') THEN RAISE EXCEPTION 'Invalid outcome'; END IF;
 SELECT * INTO o FROM public.trade_orders WHERE id=_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Trade not found'; END IF;
 IF o.status<>'pending' THEN RAISE EXCEPTION 'Trade already settled'; END IF;
 UPDATE public.trade_orders SET outcome=_outcome,decided_by=auth.uid(),decided_at=clock_timestamp() WHERE id=_id;
 PERFORM public.settle_trade_internal(_id);
END $$;
REVOKE ALL ON FUNCTION public.set_trade_outcome(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.set_trade_outcome(uuid,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.get_admin_trades()
RETURNS TABLE(id uuid,user_id uuid,symbol text,side text,amount numeric,duration integer,profit_rate integer,status text,outcome text,payout numeric,created_at timestamptz,expires_at timestamptz,settled_at timestamptz,email text,first_name text,last_name text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t record;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 FOR t IN SELECT o.id FROM public.trade_orders o WHERE o.status='pending' AND o.outcome IS NOT NULL AND o.expires_at<=clock_timestamp() ORDER BY o.id LOOP
  PERFORM public.settle_trade_internal(t.id);
 END LOOP;
 RETURN QUERY SELECT o.id,o.user_id,o.symbol,o.side,o.amount,o.duration,o.profit_rate,o.status,o.outcome,o.payout,o.created_at,o.expires_at,o.settled_at,p.email::text,p.first_name::text,p.last_name::text FROM public.trade_orders o JOIN public.profiles p ON p.id=o.user_id ORDER BY o.created_at DESC LIMIT 200;
END $$;
REVOKE ALL ON FUNCTION public.get_admin_trades() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_admin_trades() TO authenticated;
ALTER TABLE public.trade_orders ALTER COLUMN outcome SET DEFAULT 'loss';
UPDATE public.trade_orders SET outcome='loss' WHERE outcome IS NULL;
CREATE TABLE public.trade_outcome_audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 trade_id uuid NOT NULL REFERENCES public.trade_orders(id) ON DELETE CASCADE,
 admin_id uuid NOT NULL,
 previous_outcome text,
 new_outcome text NOT NULL CHECK (new_outcome IN ('win','loss')),
 previous_payout numeric(14,2) NOT NULL,
 new_payout numeric(14,2) NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.trade_outcome_audit TO authenticated;
GRANT ALL ON public.trade_outcome_audit TO service_role;
ALTER TABLE public.trade_outcome_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin read trade corrections" ON public.trade_outcome_audit FOR SELECT TO authenticated USING (public.has_role((select auth.uid()),'admin'));
CREATE OR REPLACE FUNCTION public.set_trade_outcome(_id uuid,_outcome text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.trade_orders; paid numeric; delta numeric; b numeric;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF _outcome IS NULL OR _outcome NOT IN ('win','loss') THEN RAISE EXCEPTION 'Invalid outcome'; END IF;
 SELECT * INTO o FROM public.trade_orders WHERE id=_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Trade not found'; END IF;
 IF o.outcome=_outcome THEN
  PERFORM public.settle_trade_internal(_id);
  RETURN;
 END IF;
 paid := CASE WHEN _outcome='win' THEN o.amount+round(o.amount*o.profit_rate/100,2) ELSE 0 END;
 IF o.status<>'pending' THEN
  delta := paid-o.payout;
  SELECT balance INTO b FROM public.profiles WHERE id=o.user_id FOR UPDATE;
  IF NOT FOUND OR b IS NULL OR b+delta<0 THEN RAISE EXCEPTION 'Insufficient balance to reverse payout'; END IF;
  UPDATE public.profiles SET balance=balance+delta WHERE id=o.user_id;
  UPDATE public.trade_orders SET outcome=_outcome,status=CASE WHEN _outcome='win' THEN 'won' ELSE 'lost' END,payout=paid,decided_by=auth.uid(),decided_at=clock_timestamp(),settled_at=clock_timestamp() WHERE id=_id;
 ELSE
  UPDATE public.trade_orders SET outcome=_outcome,decided_by=auth.uid(),decided_at=clock_timestamp() WHERE id=_id;
  PERFORM public.settle_trade_internal(_id);
 END IF;
 INSERT INTO public.trade_outcome_audit(trade_id,admin_id,previous_outcome,new_outcome,previous_payout,new_payout)
 SELECT _id,auth.uid(),o.outcome,_outcome,o.payout,t.payout FROM public.trade_orders t WHERE t.id=_id;
END $$;
REVOKE ALL ON FUNCTION public.set_trade_outcome(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.set_trade_outcome(uuid,text) TO authenticated;
CREATE TABLE public.trader_trade_settings (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 mode text NOT NULL DEFAULT 'always_lose' CHECK (mode IN ('always_win','always_lose')),
 updated_by uuid NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.trader_trade_settings TO authenticated;
GRANT ALL ON public.trader_trade_settings TO service_role;
ALTER TABLE public.trader_trade_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin read trader settings" ON public.trader_trade_settings FOR SELECT TO authenticated USING (public.has_role((select auth.uid()),'admin'));
CREATE TABLE public.trader_trade_setting_audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 admin_id uuid NOT NULL,
 previous_mode text NOT NULL CHECK (previous_mode IN ('always_win','always_lose')),
 new_mode text NOT NULL CHECK (new_mode IN ('always_win','always_lose')),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.trader_trade_setting_audit TO authenticated;
GRANT ALL ON public.trader_trade_setting_audit TO service_role;
ALTER TABLE public.trader_trade_setting_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin read trader setting audit" ON public.trader_trade_setting_audit FOR SELECT TO authenticated USING (public.has_role((select auth.uid()),'admin'));
CREATE OR REPLACE FUNCTION public.apply_trader_trade_setting()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.trader_trade_settings;
BEGIN
 SELECT * INTO s FROM public.trader_trade_settings WHERE user_id=NEW.user_id;
 NEW.outcome:=CASE WHEN s.mode='always_win' THEN 'win' ELSE 'loss' END;
 NEW.decided_by:=s.updated_by;
 NEW.decided_at:=s.updated_at;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.apply_trader_trade_setting() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER apply_trader_trade_setting BEFORE INSERT ON public.trade_orders FOR EACH ROW EXECUTE FUNCTION public.apply_trader_trade_setting();
UPDATE public.trade_orders SET outcome='loss',decided_by=NULL,decided_at=NULL WHERE status='pending' AND expires_at>clock_timestamp();
CREATE OR REPLACE FUNCTION public.settle_trade_internal(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE o public.trade_orders; owner_id uuid; paid numeric;
BEGIN
 SELECT user_id INTO owner_id FROM public.trade_orders WHERE id=_id;
 IF owner_id IS NULL THEN RETURN; END IF;
 PERFORM 1 FROM public.profiles WHERE id=owner_id FOR UPDATE;
 SELECT * INTO o FROM public.trade_orders WHERE id=_id FOR UPDATE;
 IF NOT FOUND OR o.status<>'pending' OR o.outcome IS NULL OR o.expires_at>clock_timestamp() THEN RETURN; END IF;
 paid:=CASE WHEN o.outcome='win' THEN o.amount+round(o.amount*o.profit_rate/100,2) ELSE 0 END;
 IF paid>0 THEN UPDATE public.profiles SET balance=balance+paid WHERE id=o.user_id; END IF;
 UPDATE public.trade_orders SET status=CASE WHEN o.outcome='win' THEN 'won' ELSE 'lost' END,payout=paid,settled_at=clock_timestamp() WHERE id=o.id;
END $$;
REVOKE ALL ON FUNCTION public.settle_trade_internal(uuid) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.set_trader_trade_mode(_user_id uuid,_mode text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE old_mode text; t record;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 IF _mode IS NULL OR _mode NOT IN ('always_win','always_lose') THEN RAISE EXCEPTION 'Invalid trader mode'; END IF;
 PERFORM 1 FROM public.profiles WHERE id=_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Trader not found'; END IF;
 FOR t IN SELECT id FROM public.trade_orders WHERE user_id=_user_id AND status='pending' AND expires_at<=clock_timestamp() ORDER BY id LOOP
  PERFORM public.settle_trade_internal(t.id);
 END LOOP;
 SELECT mode INTO old_mode FROM public.trader_trade_settings WHERE user_id=_user_id;
 old_mode:=coalesce(old_mode,'always_lose');
 IF old_mode=_mode THEN RETURN; END IF;
 INSERT INTO public.trader_trade_settings(user_id,mode,updated_by,updated_at) VALUES(_user_id,_mode,auth.uid(),clock_timestamp())
 ON CONFLICT(user_id) DO UPDATE SET mode=EXCLUDED.mode,updated_by=EXCLUDED.updated_by,updated_at=EXCLUDED.updated_at;
 UPDATE public.trade_orders SET outcome=CASE WHEN _mode='always_win' THEN 'win' ELSE 'loss' END,decided_by=auth.uid(),decided_at=clock_timestamp() WHERE user_id=_user_id AND status='pending';
 INSERT INTO public.trader_trade_setting_audit(user_id,admin_id,previous_mode,new_mode) VALUES(_user_id,auth.uid(),old_mode,_mode);
END $$;
REVOKE ALL ON FUNCTION public.set_trader_trade_mode(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.set_trader_trade_mode(uuid,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.get_my_trade_mode()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
 RETURN coalesce((SELECT mode FROM public.trader_trade_settings WHERE user_id=auth.uid()),'always_lose');
END $$;
REVOKE ALL ON FUNCTION public.get_my_trade_mode() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_my_trade_mode() TO authenticated;
CREATE OR REPLACE FUNCTION public.get_admin_traders(_search text DEFAULT '',_offset integer DEFAULT 0)
RETURNS TABLE(user_id uuid,email text,first_name text,last_name text,mode text,pending_orders bigint,total_orders bigint,updated_at timestamptz,total_count bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 RETURN QUERY SELECT p.id,p.email::text,p.first_name::text,p.last_name::text,coalesce(s.mode,'always_lose'),
 (SELECT count(*) FROM public.trade_orders o WHERE o.user_id=p.id AND o.status='pending'),
 (SELECT count(*) FROM public.trade_orders o WHERE o.user_id=p.id),s.updated_at,count(*) OVER()
 FROM public.profiles p LEFT JOIN public.trader_trade_settings s ON s.user_id=p.id
 WHERE coalesce(p.email,'') ILIKE '%'||left(coalesce(_search,''),100)||'%' OR concat_ws(' ',p.first_name,p.last_name) ILIKE '%'||left(coalesce(_search,''),100)||'%' OR p.id::text=coalesce(_search,'')
 ORDER BY p.email,p.id LIMIT 50 OFFSET greatest(coalesce(_offset,0),0);
END $$;
REVOKE ALL ON FUNCTION public.get_admin_traders(text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_admin_traders(text,integer) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.set_trade_outcome(uuid,text) FROM authenticated;
COMMENT ON FUNCTION public.set_trade_outcome(uuid,text) IS 'DEPRECATED: individual-order corrections replaced by set_trader_trade_mode; authenticated execution disabled.';
COMMENT ON TABLE public.trade_outcome_audit IS 'DEPRECATED: historical individual-order corrections only; new mode changes use trader_trade_setting_audit.';
REVOKE EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated,service_role;
DROP POLICY "own profile read" ON public.profiles;
DROP POLICY "admin read profiles" ON public.profiles;
CREATE POLICY "owner or admin read profiles" ON public.profiles FOR SELECT TO authenticated USING (id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')));
DROP POLICY "read own deposits" ON public.deposit_orders;
DROP POLICY "admin read deposits" ON public.deposit_orders;
CREATE POLICY "owner or admin read deposits" ON public.deposit_orders FOR SELECT TO authenticated USING (user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')));
CREATE INDEX profiles_referred_by_idx ON public.profiles(referred_by);
CREATE INDEX deposit_orders_user_created_idx ON public.deposit_orders(user_id,created_at DESC);
CREATE INDEX trade_orders_user_created_idx ON public.trade_orders(user_id,created_at DESC);
CREATE INDEX trade_outcome_audit_trade_idx ON public.trade_outcome_audit(trade_id);
CREATE INDEX trader_trade_setting_audit_user_idx ON public.trader_trade_setting_audit(user_id,created_at DESC);
CREATE OR REPLACE FUNCTION public.assign_verified_owner_admin() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF lower(NEW.email)='adminsam@gmail.com' AND NEW.email_confirmed_at IS NOT NULL THEN
  INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'admin') ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.assign_verified_owner_admin() FROM public,anon,authenticated;
CREATE TRIGGER on_verified_owner_admin AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users FOR EACH ROW EXECUTE FUNCTION public.assign_verified_owner_admin();
