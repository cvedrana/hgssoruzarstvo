-- Dodatni probni podaci samo za lokalnu bazu "prirucnik" (snimke zaslona za priručnik). Sve je izmišljeno.
begin;
-- izmišljeni mali tlocrt (ilustracija, nije prava stanica)
update public.postavke set vrijednost = '{"vb":[0,0,600,380],"podovi":[[10,10,580,360]],
  "zidovi":[[10,10,590,10],[590,10,590,370],[590,370,10,370],[10,370,10,10]],
  "vrata":[{"x1":250,"y1":370,"x2":330,"y2":370,"n":"Ulaz","lx":290,"ly":355}],
  "prostorije":[{"n":"Oružarstvo (ilustracija)","x":300,"y":200}]}'::jsonb where kljuc = 'tlocrt';
update public.mjesta set oblik='[[20,20,260,40]]', natpis='[{"x":150,"y":40,"t":"Zid s užadi"}]', redoslijed=1 where id='R-UZE';
update public.mjesta set oblik='[[20,90,60,180]]', natpis='[{"x":50,"y":180,"t":"Tehnika","rot":-90}]', redoslijed=2 where id='R-RAS';
update public.mjesta set oblik='[[520,20,60,140]]', natpis='[{"x":550,"y":90,"t":"Akcija","rot":-90}]', redoslijed=5 where id='R-AKCIJA';
insert into public.mjesta (id, zona, naziv, vrsta, oblik, natpis, redoslijed) values
 ('R-PPO','Z2','Regal prva pomoć i transport','regal','[[300,20,200,40]]','[{"x":400,"y":40,"t":"Prva pomoć"}]',3),
 ('R-ZIMA','Z4','Ormar zima i voda','ormar','[[520,200,60,150]]','[{"x":550,"y":275,"t":"Zima, voda","rot":-90}]',6),
 ('R-ROBA','Z9','Regal s odjećom','regal','[[20,300,200,50]]','[{"x":120,"y":325,"t":"Odjeća"}]',7)
on conflict (id) do nothing;

update public.oprema set dobavljac='Planinarski centar d.o.o.', vrijednost=95, nabava='2023-03-10' where id='ZB-KAC-001';
update public.oprema set vrijednost=180, nabava='2023-04-01', mjesto='zid, kuka 2' where id in ('ZB-UZE-001','ZB-UZE-002');
update public.oprema set vrijednost=160, nabava='2023-02-01', mjesto='zid, kuka 3' where id='ZB-UZE-003';
update public.oprema set vrijednost=55, mjesto='polica 2' where id in ('ZB-RAS-001');
update public.oprema set vrijednost=55 where id in ('ZB-RAS-002');

insert into public.oprema (id, kat, naziv, proizvodac, model, zona, mjesto_id, mjesto, psa, norma, dat_proiz, vijek, vrijednost, nabava, servis_do, serijski, dobavljac) values
 ('ZB-KAR-003','KAR','Petzl Am''D Carabiner','Petzl','Am''D','Z1','R-UZE','kuka 5',true,'EN 362',  '2024-02-01',0,14,'2024-03-01',null,'',''),
 ('ZB-KAR-004','KAR','Petzl Am''D Carabiner','Petzl','Am''D','Z1','R-UZE','kuka 5',true,'EN 362',  '2024-02-01',0,14,'2024-03-01',null,'',''),
 ('ZB-KAR-005','KAR','Petzl Am''D Carabiner','Petzl','Am''D','Z1','R-UZE','kuka 5',true,'EN 362',  '2024-02-01',0,14,'2024-03-01',null,'',''),
 ('ZB-KAR-006','KAR','Petzl Am''D Carabiner','Petzl','Am''D','Z1','R-UZE','kuka 5',true,'EN 362',  '2024-02-01',0,14,'2024-03-01',null,'',''),
 ('ZB-KAR-007','KAR','Petzl Am''D Carabiner','Petzl','Am''D','Z1','R-UZE','kuka 5',true,'EN 362',  '2024-02-01',0,14,'2024-03-01',null,'',''),
 ('ZB-POJ-001','POJ','Petzl Falcon Harness','Petzl','Falcon','Z1','R-UZE','kuka 7',true,'EN 813, EN 358','2022-05-01',10,240,'2022-06-15',null,'21E0123',''),
 ('ZB-POJ-002','POJ','Petzl Falcon Harness','Petzl','Falcon','Z1','R-UZE','kuka 7',true,'EN 813, EN 358','2022-05-01',10,240,'2022-06-15',null,'21E0124',''),
 ('ZB-OSI-001','OSI','Petzl I''D S Descender','Petzl','I''D S','Z1','R-UZE','polica 1',true,'EN 12841 C','2021-09-01',0,290,'2021-10-01',null,'',''),
 ('ZB-OSI-002','OSI','Petzl I''D S Descender','Petzl','I''D S','Z1','R-UZE','polica 1',true,'EN 12841 C','2021-09-01',0,290,'2021-10-01',null,'',''),
 ('ZB-PPO-001','PPO','Philips HeartStart FRx AED','Philips','HeartStart FRx','Z2','R-PPO','polica 1',false,'',null,0,1450,'2022-01-20','2027-01-05','',''),
 ('ZB-PPO-002','PPO','First aid backpack, large','','','Z2','R-PPO','polica 2',false,'',null,0,210,'2023-05-01',null,'',''),
 ('ZB-IMO-001','IMO','Spencer Vacuum Mattress','Spencer','Vacuum Mattress','Z2','R-PPO','pod',false,'',null,0,620,'2021-04-01',null,'',''),
 ('ZB-AKI-001','AKI','Kong Lecco Stretcher','Kong','Lecco','Z2','R-PPO','pod',false,'',null,0,1900,'2020-09-01','2027-03-01','',''),
 ('ZB-ZIM-001','ZIM','Black Diamond Raven Ice Axe','Black Diamond','Raven','Z4','R-ZIMA','',false,'',null,0,85,'2023-11-01',null,'',''),
 ('ZB-ZIM-002','ZIM','Black Diamond Raven Ice Axe','Black Diamond','Raven','Z4','R-ZIMA','',false,'',null,0,85,'2023-11-01',null,'',''),
 ('ZB-VOD-001','VOD','Hiko Rescue Vest','Hiko','Rescue','Z3','R-ZIMA','',false,'',null,0,180,'2024-04-01',null,'',''),
 ('ZB-KOM-001','KOM','Motorola DP4400e Radio','Motorola','DP4400e','Z6','R-RAS','polica 3',false,'',null,0,650,'2023-01-10',null,'MT44-1',''),
 ('ZB-KOM-002','KOM','Motorola DP4400e Radio','Motorola','DP4400e','Z6','R-RAS','polica 3',false,'',null,0,650,'2023-01-10',null,'MT44-2',''),
 ('ZB-RAS-003','RAS','Petzl Duo S Headlamp','Petzl','Duo S','Z6','R-RAS','polica 2',false,'',null,0,55,'2024-01-01',null,'','')
on conflict (id) do nothing;

insert into public.pregledi (oprema_id, datum, pregledao, nalaz, napomena) values
 ('ZB-KAR-003','2026-06-10','Ivo Oružar','ISPRAVNO',''),('ZB-KAR-004','2026-06-10','Ivo Oružar','ISPRAVNO',''),
 ('ZB-KAR-005','2026-06-10','Ivo Oružar','ISPRAVNO',''),('ZB-KAR-006','2026-06-10','Ivo Oružar','ISPRAVNO',''),
 ('ZB-KAR-007','2026-06-10','Ivo Oružar','ISPRAVNO',''),
 ('ZB-POJ-001','2026-01-12','Ivo Oružar','ISPRAVNO',''),('ZB-POJ-002','2026-09-20','Ivo Oružar','ISPRAVNO',''),
 ('ZB-OSI-001','2026-03-02','Ivo Oružar','ISPRAVNO',''),('ZB-OSI-002','2026-03-02','Ivo Oružar','ISPRAVNO S NAPOMENOM','istrošena ručka');

insert into public.potrosno (id, naziv, jed, kol, min_kol, zona, mjesto) values
 ('ZB-POT-001','Baterije AA','kom',6,12,'Z8','ladica 1'),
 ('ZB-POT-002','Nitrilne rukavice, M','par',40,20,'Z2','polica 3'),
 ('ZB-POT-003','Elastični zavoj 8 cm','kom',5,5,'Z2','polica 3')
on conflict (id) do nothing;
insert into public.rokovi (id, naziv, vrsta, kol, rok, zona, oprema_id) values
 ('ZB-ROK-001','Elektrode za AED','sanitetski materijal',2,'2027-01-25','Z2','ZB-PPO-001'),
 ('ZB-ROK-002','Fiziološka otopina 500 ml','sanitetski materijal',4,'2026-12-01','Z2','ZB-PPO-002'),
 ('ZB-ROK-003','Registracija vozila','vozila',1,'2027-06-30','Z10',null)
on conflict (id) do nothing;

update public.roba_artikli set mjesto_id='R-ROBA', polica='1', min_kol=2 where id=1;
insert into public.roba_artikli (id, naziv, mjera, velicine, min_kol, aktivan, redoslijed, kroj, mjesto_id, polica) values
 (2,'ORT jakna','jakna','{XS,S,M,L,XL,2XL}',1,true,1,null,'R-ROBA','2'),
 (3,'Planinarske cipele','obuca','{38,39,40,41,42,43,44,45}',0,true,2,null,'R-ROBA','3')
on conflict (id) do nothing;
select setval(pg_get_serial_sequence('public.roba_artikli','id'), 10);
insert into public.roba_zaliha (artikl, velicina, kolicina) values (1,'S',4),(1,'M',6),(1,'L',3),(1,'XL',1),(2,'S',1),(2,'M',2),(2,'L',0),(2,'XL',1),(3,'40',1),(3,'42',2),(3,'43',1)
on conflict (artikl, velicina) do update set kolicina = excluded.kolicina;
update public.clanovi set velicine='{"kroj":"Z","majica":"M","jakna":"M","hlace":"M","obuca":"39"}' where email='clan@test.hr';
update public.clanovi set velicine='{"kroj":"M","majica":"L","jakna":"L","hlace":"L","obuca":"43"}' where email='clan2@test.hr';

insert into public.dezurstva (datum, naziv, sudionici, trosak, napomena, placeno, placeno_dana, upisao) values
 ('2026-10-04','Dežurstvo na trail utrci','Ana Članica, Marko Član',120,'',true,'2026-10-20','Petra Pročelnik'),
 ('2026-11-15','Dežurstvo na skijalištu','Ivo Oružar, Marko Član',160,'dva dana',false,null,'Petra Pročelnik');
commit;
