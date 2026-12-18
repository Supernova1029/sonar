// Foto data simulasi (public/seed) berasal dari Wikimedia Commons dengan lisensi bebas.
// Urutan foto per kategori sama dengan urutan keterangan di supabase/seed.sql.
const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/'
const BY = (v) => `https://creativecommons.org/licenses/by/${v}/`
const BY_SA = (v) => `https://creativecommons.org/licenses/by-sa/${v}/`

// nama berkas: [pembuat, lisensi, tautan lisensi, nama berkas di Commons]
const CREDITS = {
  'jalan-lubang': ['Mallikarjunasj', 'CC0', CC0, 'Potholes_in_Bengaluru_road.jpg'],
  'jalan-kerikil': ['Lance Cpl. Trent A. Henry (U.S. Marine Corps)', 'Domain publik', null, 'KM23-_Weno_Road_Restoration_Project_(7988039).jpg'],
  'jalan-gorong': ['Cpl. Lilly Ekberg (U.S. Army)', 'Domain publik', null, 'Alliance_Enables_Local_Solution_for_Critical_Culvert_Repair_(9613616).jpg'],
  'kabel-semrawut': ['TanvirSdq', 'CC BY-SA 4.0', BY_SA('4.0'), 'Pole-mounted_electrical_transformers_and_tangle_of_wires_Khulna.jpg'],
  'kabel-tiang-miring': ['B137', 'CC0', CC0, 'Leaning_pylon_soggy_ground_wind.jpg'],
  'pohon-tumbang': ['Vauxford', 'CC BY-SA 4.0', BY_SA('4.0'), 'Fallen_Tree_in_Dormer_Place,_Leamington_Spa_(1).jpg'],
  'drainase-sampah': ['SuSanA Secretariat', 'CC BY 2.0', BY('2.0'), 'Dirty_estero_(drain)_in_Manila,_Philippines_(3486251054).jpg'],
  'drainase-genangan': ['VOA Indonesian Service', 'Domain publik', null, 'VOA_A_car_tries_to_drive_through_Jakarta%27s_flooded_streets.jpg'],
  'penerangan-lampu': ['SATELIT BM9', 'CC BY-SA 4.0', BY_SA('4.0'), 'Lampu_Penerangan_Jalan_Umum_Atau_LPJU_Dengan_Listrik_Solar_Sel_Dari_Panas_Matahari_Dengan_Lampu_LED.jpg'],
  'sampah-liar': ['Muhammad Cordiaz', 'CC BY-SA 3.0', BY_SA('3.0'), 'Tempat_Pembuangan_Sampah_-_panoramio.jpg'],
  'sampah-bak-penuh': ['DARMAS SB 9', 'CC BY-SA 4.0', BY_SA('4.0'), 'Tempat_Sampah_UPTD_PALS_Wil_Timur_DLHKP_Kab.Kebumen_Jateng_Indonesia.jpg'],
  'fasum-halte': ['Coastal Elite from Halifax, Canada', 'CC BY-SA 2.0', BY_SA('2.0'), 'Damaged_Bus_Stop_Shelter_-_Montreal_(26358725406).jpg'],
  'fasum-rambu': ['Cjp24', 'CC BY-SA 4.0', BY_SA('4.0'), 'Road_sign_in_tree,_France.jpg'],
  'fasum-trotoar': [
    'Marek Ślusarczyk (Tupungato)',
    'CC BY 3.0',
    BY('3.0'),
    '031_Sidewalk_environmental_damage_-_dangerous_sidewalk_with_concrete_paving_tiles,_Bytom,_Poland.jpg',
  ],
}

// Kredit untuk path foto laporan, atau null kalau bukan foto data simulasi.
export function seedCredit(path) {
  const name = /^\/seed\/(?:thumb\/)?([a-z-]+)\.webp$/.exec(String(path ?? ''))?.[1]
  const c = name ? CREDITS[name] : null
  return c ? { author: c[0], license: c[1], licenseUrl: c[2], page: `https://commons.wikimedia.org/wiki/File:${c[3]}` } : null
}
