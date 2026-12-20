-- =====================================================================
-- SONAR — data simulasi untuk demo (Tembalang, Semarang)
--
-- Jalankan SETELAH setup.sql. PERINGATAN: menghapus SEMUA laporan yang ada
-- lalu mengisi ulang ±45 laporan simulasi (is_demo = true) dengan tanggal
-- mundur hingga 60 hari, supaya semua zona kedalaman terlihat.
-- Bisa dipakai juga untuk "reset demo" kapan saja.
-- =====================================================================

delete from public.reports;

do $$
declare
  center_lat constant double precision := -7.0525;
  center_lng constant double precision := 110.4378;
  officer    constant text := 'Petugas Demo · Unit Pemeliharaan Fasilitas';
  cats constant text[] := array[
    'jalan','jalan','jalan','jalan','kabel','pohon','drainase','drainase','drainase',
    'penerangan','penerangan','penerangan','sampah','sampah','fasum','fasum','fasum'
  ];
  -- Foto asli untuk data simulasi: berkas public/seed/<nama>.webp (+ public/seed/thumb/), dari Wikimedia
  -- Commons (kredit: src/lib/seed-photos.js dan README). Foto ke-n dipakai untuk keterangan ke-n di bawah;
  -- kalau fotonya lebih sedikit, urutannya berputar. Kategori tanpa foto memakai placeholder.
  photos constant jsonb := '{
    "jalan": ["jalan-lubang", "jalan-kerikil", "jalan-gorong"],
    "kabel": ["kabel-semrawut", "kabel-tiang-miring"],
    "pohon": ["pohon-tumbang"],
    "drainase": ["drainase-sampah", "drainase-genangan"],
    "penerangan": ["penerangan-lampu"],
    "sampah": ["sampah-liar", "sampah-bak-penuh"],
    "fasum": ["fasum-halte", "fasum-rambu", "fasum-trotoar"]
  }';
  -- Foto "sesudah perbaikan" untuk laporan yang selesai, menurut foto laporannya (kredit sama seperti di atas).
  -- Foto yang tidak ada di sini (rambu, trotoar, pohon, lampu) tetap selesai tanpa foto bukti.
  proofs constant jsonb := '{
    "jalan-lubang": "bukti-jalan", "jalan-kerikil": "bukti-jalan", "jalan-gorong": "bukti-jalan",
    "kabel-semrawut": "bukti-kabel", "kabel-tiang-miring": "bukti-kabel",
    "drainase-sampah": "bukti-drainase", "drainase-genangan": "bukti-drainase",
    "sampah-liar": "bukti-sampah", "sampah-bak-penuh": "bukti-sampah",
    "fasum-halte": "bukti-fasum"
  }';
  v_photo text;
  v_proof text;
  v_d int;
  descs text[];
  v_cat text;
  v_desc text;
  v_age double precision;
  v_created timestamptz;
  v_processed timestamptz;
  v_resolved timestamptz;
  v_status text;
  v_support int;
  v_id uuid;
  r double precision;
begin
  perform setseed(0.27);

  for i in 1..42 loop
    v_cat := cats[1 + floor(random() * array_length(cats, 1))::int];
    descs := case v_cat
      when 'jalan' then array[
        'Lubang cukup dalam di lajur kiri, motor sering oleng saat hujan.',
        'Aspal mengelupas sepanjang ±10 meter, banyak kerikil lepas.',
        'Jalan amblas dekat gorong-gorong, sudah ada pengendara yang jatuh.',
        'Lubang besar tertutup genangan saat hujan, tidak kelihatan dari jauh.']
      when 'kabel' then array[
        'Kabel menjuntai rendah melintang jalan, hampir mengenai kepala pejalan kaki.',
        'Tiang miring setelah hujan deras, kabelnya terlihat tegang.']
      when 'pohon' then array[
        'Pohon tumbang menutup trotoar, pejalan kaki terpaksa turun ke jalan.',
        'Batang pohon patah setelah angin kencang, sebagian menghalangi trotoar.']
      when 'drainase' then array[
        'Selokan tersumbat sampah, air meluap ke jalan setiap hujan.',
        'Jalan tergenang setiap hujan deras, air baru surut berjam-jam kemudian.',
        'Saluran dipenuhi sampah plastik, airnya hitam dan berbau.']
      when 'penerangan' then array[
        'Lampu jalan mati lebih dari seminggu, jalan gelap total malam hari.',
        'Dua lampu jalan berkedip lalu mati, warga khawatir rawan kejahatan.',
        'Lampu di tikungan mati, pengendara sering kaget.']
      when 'sampah' then array[
        'Tumpukan sampah liar di lahan kosong, mulai berbau.',
        'Bak sampah penuh dan belum diangkut beberapa hari.']
      else array[
        'Kaca halte pecah berserakan, bangkunya tidak bisa dipakai.',
        'Rambu lalu lintas tertelan batang pohon, hampir tidak terlihat pengendara.',
        'Paving trotoar terangkat, membahayakan pejalan kaki dan pengguna kursi roda.']
    end;
    v_d := floor(random() * array_length(descs, 1))::int;
    v_desc := descs[1 + v_d];
    -- Foto mengikuti keterangannya. Tidak ada random() tambahan, jadi sebaran data tetap sama.
    v_photo := case when jsonb_array_length(coalesce(photos -> v_cat, '[]')) > 0
      then photos -> v_cat ->> (v_d % jsonb_array_length(photos -> v_cat)) end;

    -- Umur laporan 0,2–60 hari, lebih banyak yang baru.
    v_age := 0.2 + power(random(), 1.6) * 60;
    v_created := now() - make_interval(secs => v_age * 86400);

    r := random();
    if v_age > 20 then
      v_status := case when r < 0.5 then 'selesai' when r < 0.8 then 'diproses' else 'diterima' end;
    elsif v_age > 5 then
      v_status := case when r < 0.3 then 'selesai' when r < 0.7 then 'diproses' else 'diterima' end;
    else
      v_status := case when r < 0.15 then 'diproses' else 'diterima' end;
    end if;

    v_processed := case when v_status <> 'diterima'
      then v_created + make_interval(secs => v_age * 86400 * (0.05 + random() * 0.2)) end;
    v_resolved := case when v_status = 'selesai'
      then v_processed + (now() - v_processed) * (0.3 + random() * 0.6) end;
    v_support := floor(power(random(), 2.2) * 32)::int;
    v_proof := case when v_status = 'selesai' and proofs ? v_photo then '/seed/' || (proofs ->> v_photo) || '.webp' end;

    insert into public.reports (category, description, lat, lng, status, support_count,
                                created_at, processed_at, resolved_at, officer_note, is_demo,
                                photo_path, thumb_path, proof_path)
    values (v_cat, v_desc,
            center_lat + (random() - 0.5) * 0.02,
            center_lng + (random() - 0.5) * 0.024,
            v_status, v_support, v_created, v_processed, v_resolved,
            case when v_status = 'selesai' then 'Sudah diperbaiki tim lapangan.' end,
            true,
            '/seed/' || v_photo || '.webp', '/seed/thumb/' || v_photo || '.webp', v_proof)
    returning id into v_id;

    insert into public.status_events (report_id, status, note, actor_name, created_at)
    values (v_id, 'diterima', 'Laporan diterima sistem dan masuk antrean petugas.', 'Sistem Sonar', v_created);
    if v_processed is not null then
      insert into public.status_events (report_id, status, note, actor_name, created_at)
      values (v_id, 'diproses', 'Tim dijadwalkan meninjau lokasi.', officer, v_processed);
    end if;
    if v_resolved is not null then
      insert into public.status_events (report_id, status, note, photo_path, actor_name, created_at)
      values (v_id, 'selesai', 'Perbaikan selesai.', v_proof, officer, v_resolved);
    end if;
  end loop;

  -- Klaster untuk demo deteksi Sonar: tiga laporan berdekatan (< 60 m) di titik awal peta.
  insert into public.reports (category, description, lat, lng, status, support_count, created_at, is_demo)
  values ('jalan', 'Lubang besar di tengah lajur, sudah ada pengendara motor yang jatuh. Malam hari tidak terlihat.',
          -7.05250, 110.43780, 'diterima', 12, now() - interval '13 days', true)
  returning id into v_id;
  insert into public.status_events (report_id, status, note, actor_name, created_at)
  values (v_id, 'diterima', 'Laporan diterima sistem dan masuk antrean petugas.', 'Sistem Sonar', now() - interval '13 days');

  insert into public.reports (category, description, lat, lng, status, support_count, created_at, processed_at, is_demo)
  values ('drainase', 'Selokan di sisi jalan tersumbat, air meluap ke badan jalan saat hujan.',
          -7.05282, 110.43812, 'diproses', 5, now() - interval '6 days', now() - interval '2 days', true)
  returning id into v_id;
  insert into public.status_events (report_id, status, note, actor_name, created_at) values
    (v_id, 'diterima', 'Laporan diterima sistem dan masuk antrean petugas.', 'Sistem Sonar', now() - interval '6 days'),
    (v_id, 'diproses', 'Tim dijadwalkan membersihkan saluran.', officer, now() - interval '2 days');

  insert into public.reports (category, description, lat, lng, status, support_count, created_at, is_demo)
  values ('penerangan', 'Lampu jalan mati di dekat tikungan, gelap total malam hari.',
          -7.05221, 110.43749, 'diterima', 2, now() - interval '60 hours', true)
  returning id into v_id;
  insert into public.status_events (report_id, status, note, actor_name, created_at)
  values (v_id, 'diterima', 'Laporan diterima sistem dan masuk antrean petugas.', 'Sistem Sonar', now() - interval '60 hours');

  -- Contoh akuntabilitas: ditandai selesai, lalu dibuka kembali oleh warga.
  insert into public.reports (category, description, lat, lng, status, support_count, reopen_count,
                              created_at, processed_at, officer_note, is_demo)
  values ('jalan', 'Lubang di depan gang hanya ditimbun tanah, sekarang berlubang lagi setelah hujan.',
          -7.0561, 110.4402, 'diproses', 7, 1, now() - interval '24 days', now() - interval '20 days',
          'Lubang sudah ditimbun.', true)
  returning id into v_id;
  insert into public.status_events (report_id, status, note, actor_name, created_at) values
    (v_id, 'diterima', 'Laporan diterima sistem dan masuk antrean petugas.', 'Sistem Sonar', now() - interval '24 days'),
    (v_id, 'diproses', 'Tim dijadwalkan meninjau lokasi.', officer, now() - interval '20 days'),
    (v_id, 'selesai', 'Lubang sudah ditimbun.', officer, now() - interval '15 days'),
    (v_id, 'dibuka_kembali', 'Hanya ditimbun tanah, setelah hujan berlubang lagi.', 'Warga', now() - interval '9 days');

  -- Laporan tetap di atas (klaster demo & contoh dibuka kembali) memakai foto pertama kategorinya.
  -- Laporan hasil perulangan sudah berfoto bila kategorinya punya foto, jadi hanya laporan tetap yang kena.
  update public.reports r
  set photo_path = '/seed/' || (photos -> r.category ->> 0) || '.webp',
      thumb_path = '/seed/thumb/' || (photos -> r.category ->> 0) || '.webp'
  where r.photo_path is null
    and jsonb_array_length(coalesce(photos -> r.category, '[]')) > 0;
end;
$$;

select zona, count(*) as jumlah
from (
  select case
           when status = 'selesai' then '— selesai'
           when depth_m < 200 then '1 cahaya'
           when depth_m < 1000 then '2 senja'
           when depth_m < 4000 then '3 tengah malam'
           else '4 abisal'
         end as zona
  from public.report_feed
) z
group by zona
order by zona;
