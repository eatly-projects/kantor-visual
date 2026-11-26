// Mengirim kejadian hook PALSU ke server kantor, supaya kantor bisa dicoba tanpa sesi Claude sungguhan.
// Jalankan: npm run simulasi            (berulang terus, berhenti dengan Ctrl+C)
//           npm run simulasi -- --sekali (satu putaran, lalu semua sesi pulang)

const ALAMAT = 'http://127.0.0.1:4195';
const sekali = process.argv.includes('--sekali');
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

const SESI = [
  { id: 'simulasi-operasional', cwd: 'C:\\projects\\boomboo-operations', nama: 'Operasional Boomboo' },
  { id: 'simulasi-eaats', cwd: 'C:\\projects\\EATS-DASHBOARD', nama: 'Eaats Dashboard' },
  { id: 'simulasi-asisten', cwd: 'C:\\projects\\kantor-digital\\asisten', nama: 'Asisten Pribadi' },
];

function hook(sesi, kejadian, tambahan = {}) {
  return {
    session_id: sesi.id,
    transcript_path: `C:\\Users\\contoh\\.claude\\projects\\simulasi\\${sesi.id}.jsonl`,
    cwd: sesi.cwd,
    permission_mode: 'default',
    hook_event_name: kejadian,
    ...tambahan,
  };
}

async function kirim(isi, keterangan) {
  try {
    await fetch(`${ALAMAT}/kejadian`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: typeof isi === 'string' ? isi : JSON.stringify(isi),
    });
    if (keterangan) console.log(`  ${keterangan}`);
    return true;
  } catch {
    console.error('\nServer kantor belum jalan. Buka terminal lain lalu ketik: npm run server\n');
    process.exit(1);
  }
}

const OPS = 'C:\\projects\\boomboo-operations';
const EATS = 'C:\\projects\\EATS-DASHBOARD';
const alat = (nama, input = {}) => ({ tool_name: nama, tool_input: input });

// [jeda ms, kejadian, data tambahan, keterangan]
const ALUR = {
  'simulasi-operasional': [
    [1500, 'UserPromptSubmit', { prompt: '(simulasi) tambah laporan stok' }, 'tugas masuk -> Manajer Proyek berpikir'],
    [1500, 'PreToolUse', alat('TodoWrite'), 'Manajer Proyek menyusun rencana di papan tulis'],
    [4000, 'PostToolUse', alat('TodoWrite'), null],
    [200, 'PreToolUse', alat('Read', { file_path: `${OPS}\\src\\laporan.jsx` }), 'Engineer membaca berkas'],
    [2500, 'PostToolUse', alat('Read'), null],
    [200, 'PreToolUse', alat('Edit', { file_path: `${OPS}\\src\\laporan.jsx` }), 'Engineer mengetik kode'],
    [3000, 'SubagentStart', { agent_id: 'bantu-1', agent_type: 'general-purpose' }, 'dua subagent mulai -> engineer tambahan duduk'],
    [200, 'SubagentStart', { agent_id: 'bantu-2', agent_type: 'Explore' }, null],
    [400, 'PreToolUse', { ...alat('Edit', { file_path: `${OPS}\\src\\api.js` }), agent_id: 'bantu-1', agent_type: 'general-purpose' }, null],
    [300, 'PreToolUse', { ...alat('Grep', { pattern: 'stok' }), agent_id: 'bantu-2', agent_type: 'Explore' }, null],
    [3500, 'PreToolUse', alat('Edit', { file_path: `${OPS}\\src\\gaya.css` }), 'Desainer merapikan tampilan (berkas CSS)'],
    [3500, 'PostToolUse', alat('Edit'), null],
    [200, 'PermissionRequest', alat('Bash', { command: 'npm test' }), 'Tester minta izin menjalankan tes (!)'],
    [3500, 'PreToolUse', alat('Bash', { command: 'npm test' }), 'diizinkan -> Tester menguji'],
    [4000, 'PostToolUse', alat('Bash'), null],
    [200, 'SubagentStop', { agent_id: 'bantu-1', agent_type: 'general-purpose' }, null],
    [200, 'SubagentStop', { agent_id: 'bantu-2', agent_type: 'Explore' }, null],
    [300, 'Stop', {}, 'tugas selesai -> Manajer Proyek memberi centang'],
  ],
  'simulasi-eaats': [
    [3000, 'UserPromptSubmit', { prompt: '(simulasi) rancang halaman jurnal', permission_mode: 'plan' }, 'mode rencana -> Manajer Proyek ke papan tulis'],
    [4500, 'PreToolUse', alat('Write', { file_path: `${EATS}\\public\\ikon-jurnal.svg` }), 'Desainer menggambar ikon'],
    [4000, 'PostToolUse', alat('Write'), null],
    [200, 'PreToolUse', alat('Edit', { file_path: `${EATS}\\tailwind.config.js` }), 'Desainer mengatur warna'],
    [3500, 'PostToolUse', alat('Edit'), null],
    [200, 'PreToolUse', alat('Bash', { command: 'npm run build' }), 'Tester mencoba build'],
    [3500, 'PostToolUse', alat('Bash'), null],
    [300, 'Stop', {}, 'tugas selesai'],
  ],
  'simulasi-asisten': [
    [2000, 'UserPromptSubmit', { prompt: '(simulasi) ringkas pesan masuk' }, 'Asisten berpikir'],
    [3000, 'PreToolUse', alat('Read', { file_path: 'C:\\projects\\kantor-digital\\asisten\\data\\antrean.json' }), 'Asisten membaca antrean'],
    [3000, 'PreToolUse', alat('Write', { file_path: 'C:\\projects\\kantor-digital\\asisten\\data\\balasan.json' }), 'Asisten mengetik balasan'],
    [4000, 'PostToolUse', alat('Write'), null],
    [300, 'Stop', {}, 'Asisten selesai'],
  ],
};

async function jalankanAlur(sesi) {
  for (const [jeda, kejadian, tambahan, ket] of ALUR[sesi.id]) {
    await tunggu(jeda);
    await kirim(hook(sesi, kejadian, tambahan), ket ? `${sesi.nama}: ${ket}` : null);
  }
}

// Kabar dari program asisten (format yang nanti dikirim program asisten sungguhan).
const kabar = (jenis, proyekFolder, ringkas) => ({ sumber: 'asisten', jenis, proyek_folder: proyekFolder, ringkas });
const CABIN = 'C:\\projects\\1O1 Cabin Sales Pickup';

async function alurAsisten() {
  await tunggu(4000);
  await kirim(kabar('kirim_tugas', EATS, 'Tambah laporan jurnal harian'), 'Asisten: antar tugas ke Eaats Dashboard (turun lift, jalan ke pintu)');
  await tunggu(30000);
  await kirim(kabar('tugas_selesai', OPS, 'Laporan stok sudah bisa diunduh'), 'Asisten: tugas di Operasional selesai (Manajer Proyek memberi centang)');
  await tunggu(2000);
  await kirim(kabar('tanya_lutfi', '', 'Boleh saya kirim balasan ke grup sekarang?'), 'Asisten: ada pertanyaan untuk Lutfi (ikon telepon "?")');
  await tunggu(2000);
  await kirim(kabar('kirim_tugas', CABIN, 'Cek data booking minggu ini'), 'Asisten: antar tugas ke 1O1 Cabin Sales Pickup (ruangan kosong)');
}

async function ujiKetahanan() {
  console.log('Uji ketahanan (server tidak boleh mati):');
  await kirim('{ini bukan json', 'data rusak dikirim');
  await kirim({ hook_event_name: 'PreToolUse' }, 'data tanpa id sesi dikirim');
  await kirim({ session_id: 12345, cwd: null }, 'data dengan tipe salah dikirim');
  await kirim([], 'data berupa daftar kosong dikirim');
  // Saringan wajib: sesi dari folder bekal dulu harus dibuang dan tidak pernah tampil.
  const terlarang = { id: 'simulasi-folder-terlarang', cwd: 'C:\\projects\\bekal-dulu', nama: '-' };
  await kirim(hook(terlarang, 'SessionStart', { source: 'startup' }), 'sesi dari folder yang dilarang dikirim (harus dibuang)');
  await kirim(hook(terlarang, 'PreToolUse', alat('Edit')), null);
  // kabar asisten yang salah atau terlarang: harus dilewati tanpa membuat server mati
  await kirim({ sumber: 'asisten', jenis: 'hapus_semua', proyek_folder: OPS }, 'kabar asisten dengan jenis tak dikenal dikirim');
  await kirim({ sumber: 'asisten', jenis: 'kirim_tugas', proyek_folder: 42, ringkas: {} }, 'kabar asisten dengan tipe salah dikirim');
  await kirim(kabar('kirim_tugas', 'C:\\projects\\bekal-dulu', 'menu besok'), 'kabar asisten untuk folder yang dilarang dikirim (harus dibuang)');
  await tunggu(300);
  const status = await (await fetch(`${ALAMAT}/status`)).json();
  const bocor = status.sesi.some((s) => s.id === terlarang.id) || JSON.stringify(status.asisten || {}).toLowerCase().includes('bekal');
  console.log(bocor ? '  GAGAL: sesi/kabar terlarang muncul di kantor!' : '  Berhasil: sesi dan kabar terlarang dibuang, tidak muncul.');
  console.log('');
}

async function pulang() {
  console.log('\nSesi ditutup, tim pulang lewat pintu.');
  for (const s of SESI) await kirim(hook(s, 'SessionEnd', { reason: 'other' }), null);
}

async function main() {
  await ujiKetahanan();
  console.log('Sesi palsu dibuka:');
  for (const s of SESI) {
    await kirim(hook(s, 'SessionStart', { source: 'startup' }), `${s.nama}: sesi dibuka -> tim masuk ruangan`);
    await tunggu(600);
  }
  process.on('SIGINT', () => { pulang().finally(() => process.exit(0)); });

  let putaran = 1;
  for (;;) {
    console.log(`\nPutaran ${putaran}:`);
    await Promise.all([...SESI.map(jalankanAlur), alurAsisten()]);
    if (sekali) break;
    await tunggu(8000);
    putaran++;
  }
  await tunggu(5000);
  await pulang();
  process.exit(0);
}

main();
