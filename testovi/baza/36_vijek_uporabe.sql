-- Vijek od prve uporabe (korak 62): vrijedi raniji od dva roka.

update public.oprema set dat_proiz = date '2023-01-01', vijek = 10, prva_uporaba = null, vijek_uporabe = 0 where id = 'ZB-UZE-001';
select t.ok((select rok_rashoda = date '2033-01-01' from public.oprema_stanje where id = 'ZB-UZE-001'), 'samo od proizvodnje: proizvodnja + vijek');
update public.oprema set prva_uporaba = date '2024-06-01', vijek_uporabe = 5 where id = 'ZB-UZE-001';
select t.ok((select rok_rashoda = date '2029-06-01' from public.oprema_stanje where id = 'ZB-UZE-001'), 'raniji je rok od prve uporabe');
update public.oprema set vijek_uporabe = 12 where id = 'ZB-UZE-001';
select t.ok((select rok_rashoda = date '2033-01-01' from public.oprema_stanje where id = 'ZB-UZE-001'), 'raniji je rok od proizvodnje');
update public.oprema set dat_proiz = null where id = 'ZB-UZE-001';
select t.ok((select rok_rashoda = date '2036-06-01' from public.oprema_stanje where id = 'ZB-UZE-001'), 'bez datuma proizvodnje vrijedi rok od prve uporabe');
select t.ok((select coalesce(psa_razlog, '') <> 'Nema datuma proizvodnje' from public.oprema_stanje where id = 'ZB-UZE-001'),
  's rokom od prve uporabe komad bez datuma proizvodnje nije zapriječen');
update public.oprema set vijek_uporabe = 0 where id = 'ZB-UZE-001';
select t.ok((select psa_razlog = 'Nema datuma proizvodnje' from public.oprema_stanje where id = 'ZB-UZE-001'), 'bez ijednog roka i dalje vrijedi Nema datuma proizvodnje');
select t.greska($$ update public.oprema set vijek_uporabe = 51 where id = 'ZB-UZE-001' $$, 'vijek_uporabe_check', 'vijek od prve uporabe najviše 50 godina');
