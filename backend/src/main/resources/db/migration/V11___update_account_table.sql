ALTER TABLE public.account
ADD CONSTRAINT account_number_digits_only CHECK (account_number ~ '^[0-9]+$');