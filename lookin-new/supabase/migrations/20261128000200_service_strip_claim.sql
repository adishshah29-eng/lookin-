-- "Dispatch in 48 hours" was an unconfirmed promise. Only replaces the untouched default.
alter table public.settings alter column service_strip set default
  '["Track your order online","Size exchange","COD on select styles","WhatsApp support"]';
update public.settings set service_strip = default
  where service_strip = '["Dispatch in 48 hours","Size exchange","COD on select styles","WhatsApp support"]';
