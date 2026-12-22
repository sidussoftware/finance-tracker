-- Sample transactions for local development (profile dev only).
insert into tags (id, name) values
  ('019b6000-0000-7000-8000-000000000001', 'Vacanza Grecia'),
  ('019b6000-0000-7000-8000-000000000002', 'Auto');

-- Every month from July to December 2026: salary, rent, groceries, insurance, fuel.
insert into transactions (id, booking_date, amount, currency, category_id, note)
select ('019b6000-0001-7000-8000-' || lpad((m.i * 10 + t.n)::text, 12, '0'))::uuid,
       (m.month + make_interval(days => t.day - 1))::date,
       t.amount + m.i * t.step, t.currency,
       ('019b5000-0000-7000-8000-' || lpad(t.category::text, 12, '0'))::uuid, t.note
  from (select i, (date '2026-06-01' + make_interval(months => i))::date as month
          from generate_series(1, 6) as i) as m
 cross join (values
   (1, 1, 1850.00, 0, 'CHF', 1, 'Affitto'),
   (2, 5, 312.40, 4.35, 'CHF', 2, 'Spesa grande'),
   (3, 12, 84.20, 2.10, 'EUR', 2, 'Spesa oltre confine'),
   (4, 10, 386.90, 0, 'CHF', 5, 'Cassa malati'),
   (5, 15, 71.50, 1.20, 'CHF', 3, 'Benzina'),
   (6, 20, 6200.00, 0, 'CHF', 12, 'Stipendio')
 ) as t (n, day, amount, step, currency, category, note);

insert into transactions (id, booking_date, amount, currency, category_id, note) values
  ('019b6000-0002-7000-8000-000000000001', '2026-08-03', 428.00, 'EUR', '019b5000-0000-7000-8000-000000000008', 'Volo Atene'),
  ('019b6000-0002-7000-8000-000000000002', '2026-08-14', 690.00, 'EUR', '019b5000-0000-7000-8000-000000000008', 'Hotel Naxos'),
  ('019b6000-0002-7000-8000-000000000003', '2026-08-16', 54.80, 'EUR', '019b5000-0000-7000-8000-000000000007', 'Taverna'),
  ('019b6000-0002-7000-8000-000000000004', '2026-09-02', 120.00, 'EUR', '019b5000-0000-7000-8000-000000000013', 'Rimborso assicurazione viaggio'),
  ('019b6000-0002-7000-8000-000000000005', '2026-10-08', 640.00, 'CHF', '019b5000-0000-7000-8000-000000000003', 'Tagliando'),
  ('019b6000-0002-7000-8000-000000000006', '2026-11-27', 89.00, 'USD', '019b5000-0000-7000-8000-000000000007', null),
  ('019b6000-0002-7000-8000-000000000007', '2026-12-15', 42.18, 'USD', '019b5000-0000-7000-8000-000000000014', 'Dividendo Apple');

insert into transaction_tags (transaction_id, tag_id)
select id, '019b6000-0000-7000-8000-000000000001'::uuid from transactions
 where id::text like '019b6000-0002-%' and booking_date between '2026-08-01' and '2026-09-30';
insert into transaction_tags (transaction_id, tag_id)
select id, '019b6000-0000-7000-8000-000000000002'::uuid from transactions
 where category_id = '019b5000-0000-7000-8000-000000000003';
