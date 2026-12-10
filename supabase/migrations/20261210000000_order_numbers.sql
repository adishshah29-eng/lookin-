-- Order numbers that can't be guessed: LI- and six random characters, like LI-7KX4PQ, instead of counting up
-- from LI-1001. A counted number plus a customer's known mobile number let anyone try nearby orders on the
-- track page. The letters leave out 0, O, 1, I and L so a number read aloud or typed is not mistaken, and so
-- no code starts with "LI". Orders placed before this keep their old numbers.
create function public.new_order_number() returns text
language plpgsql volatile set search_path = '' as $$
declare
  chars constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  bytes bytea;
  code text;
begin
  loop
    -- gen_random_uuid() is built in and cryptographically random; its first six bytes are all random
    bytes := pg_catalog.uuid_send(pg_catalog.gen_random_uuid());
    code := 'LI-';
    for i in 0..5 loop
      code := code || substr(chars, pg_catalog.get_byte(bytes, i) % 31 + 1, 1);
    end loop;
    -- about 887 million codes, so a repeat is rare; the unique constraint still catches a race
    exit when not exists (select 1 from public.orders where order_number = code);
  end loop;
  return code;
end $$;

revoke execute on function public.new_order_number() from public, anon, authenticated;
grant  execute on function public.new_order_number() to service_role;

alter table public.orders alter column order_number set default public.new_order_number();
drop sequence public.order_number_seq;
