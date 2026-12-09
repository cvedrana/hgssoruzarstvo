-- Tko ima što (korak 47): vani() kaže i je li član javio povrat, pa ploča tableta za takav komad ne piše „kasni“.
select t.kao('oruzar@test.hr');
select public.zaduzi_vise(array['ZB-RAS-001'], t.id('clan@test.hr'), public.danas() + 3, 'Vježba');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('clan2@test.hr');
select t.ok((select not javljen from public.vani() where oprema_id = 'ZB-RAS-001'), 'dok povrat nije javljen, vani() to kaže');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('clan@test.hr');
select public.javi_povrat(array(select id from public.zaduzenja where oprema_id = 'ZB-RAS-001' and status = 'AKTIVNO'), 'Na polici');
reset role; select set_config('request.jwt.claims', '{}', true);
select t.kao('clan2@test.hr');
select t.ok((select javljen from public.vani() where oprema_id = 'ZB-RAS-001'), 'vani() kaže da je povrat javljen, i drugim članovima');
reset role; select set_config('request.jwt.claims', '{}', true);
