ALTER TABLE public.signup_reg_checks
  ADD COLUMN attempt_no integer,
  ADD COLUMN duration_ms integer;

ALTER TABLE public.registration_attempts
  ADD COLUMN attempt_no integer,
  ADD COLUMN duration_ms integer;

ALTER TABLE public.signup_reg_prechecks
  ADD COLUMN check_row_ids uuid[];

ALTER TABLE public.signup_reg_checks
  ADD CONSTRAINT signup_reg_checks_attempt_no_valid CHECK (attempt_no IS NULL OR attempt_no BETWEEN 1 AND 3),
  ADD CONSTRAINT signup_reg_checks_duration_valid CHECK (duration_ms IS NULL OR duration_ms >= 0);

ALTER TABLE public.registration_attempts
  ADD CONSTRAINT registration_attempts_attempt_no_valid CHECK (attempt_no IS NULL OR attempt_no BETWEEN 1 AND 3),
  ADD CONSTRAINT registration_attempts_duration_valid CHECK (duration_ms IS NULL OR duration_ms >= 0);

COMMENT ON COLUMN public.signup_reg_checks.attempt_no IS 'DBD lookup try within this user action: 1, 2 or 3.';
COMMENT ON COLUMN public.signup_reg_checks.duration_ms IS 'Elapsed milliseconds for this DBD lookup try.';
COMMENT ON COLUMN public.registration_attempts.attempt_no IS 'DBD lookup try within this user action: 1, 2 or 3; cached results use 1 with zero duration.';
COMMENT ON COLUMN public.registration_attempts.duration_ms IS 'Elapsed milliseconds for this DBD lookup try; cached results use zero.';
COMMENT ON COLUMN public.signup_reg_prechecks.check_row_ids IS 'Server-only diagnostic log rows belonging to this held background check.';