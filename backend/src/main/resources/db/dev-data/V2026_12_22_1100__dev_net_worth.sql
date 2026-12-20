-- Sample net worth for local development (profile dev only).
insert into positions (id, name, type, currency) values
  ('019b4000-0000-7000-8000-000000000001', 'UBS privato', 'CONTO', 'CHF'),
  ('019b4000-0000-7000-8000-000000000002', 'VWCE', 'ETF', 'EUR'),
  ('019b4000-0000-7000-8000-000000000003', 'Apple', 'AZIONI', 'USD'),
  ('019b4000-0000-7000-8000-000000000004', '3a VIAC', 'PREVIDENZA_3A', 'CHF');

insert into position_values (id, position_id, month, quantity, price, value)
select ('019b4000-0001-7000-8000-' || lpad((p.n * 10 + m.i)::text, 12, '0'))::uuid,
       p.id, m.month, p.quantity[m.i], p.price[m.i],
       coalesce(round(p.quantity[m.i] * p.price[m.i], 4), p.value[m.i])
  from (select i, (date '2026-06-01' + make_interval(months => i))::date as month
          from generate_series(1, 5) as i) as m
 cross join (values
   (1, '019b4000-0000-7000-8000-000000000001'::uuid, null::numeric[], null::numeric[],
    array[11800, 11950, 12050, 12050, 12400]::numeric[]),
   (2, '019b4000-0000-7000-8000-000000000002'::uuid, array[40, 40, 42, 45, 45]::numeric[],
    array[110.50, 112.30, 115.00, 116.40, 118.20]::numeric[], null::numeric[]),
   (3, '019b4000-0000-7000-8000-000000000003'::uuid, array[10, 10, 10, 10, 10]::numeric[],
    array[215.30, 220.10, 225.80, 233.40, 231.50]::numeric[], null::numeric[]),
   (4, '019b4000-0000-7000-8000-000000000004'::uuid, null::numeric[], null::numeric[],
    array[30200, 30650, 30900, 31400, 31800]::numeric[])
 ) as p (n, id, quantity, price, value);
