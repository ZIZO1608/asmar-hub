CREATE TABLE public.car_year_ranges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  car_id uuid NOT NULL REFERENCES public.cars(id) ON DELETE CASCADE,
  start_year integer NOT NULL,
  end_year integer NOT NULL,
  label text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.car_year_ranges TO anon, authenticated;
GRANT ALL ON public.car_year_ranges TO service_role;
ALTER TABLE public.car_year_ranges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "open access" ON public.car_year_ranges FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.validate_year_range() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.end_year < NEW.start_year THEN RAISE EXCEPTION 'إلى سنة يجب أن تكون أكبر أو تساوي من سنة'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_validate_year_range BEFORE INSERT OR UPDATE ON public.car_year_ranges FOR EACH ROW EXECUTE FUNCTION public.validate_year_range();

CREATE TABLE public.part_year_ranges (
  part_id uuid NOT NULL REFERENCES public.parts(id) ON DELETE CASCADE,
  year_range_id uuid NOT NULL REFERENCES public.car_year_ranges(id) ON DELETE CASCADE,
  PRIMARY KEY (part_id, year_range_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.part_year_ranges TO anon, authenticated;
GRANT ALL ON public.part_year_ranges TO service_role;
ALTER TABLE public.part_year_ranges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "open access" ON public.part_year_ranges FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);