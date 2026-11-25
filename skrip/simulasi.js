// Mengirim kejadian hook PALSU ke server kantor, supaya kantor bisa dicoba tanpa sesi Claude sungguhan.
// Jalankan: npm run simulasi            (berulang terus, berhenti dengan Ctrl+C)
//           npm run simulasi -- --sekali (satu putaran, lalu kedua sesi pulang)

const ALAMAT = 'http://127.0.0.1:4195';
const sekali = process.argv.includes('--sekali');
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

const SESI = [
  { id: 'simulasi-operasional', cwd: 'C:\\projects\\boomboo-operations', nama: 'Operasional Boomboo' },
  { id: 'simulasi-eaats', cwd: 'C:\\projects\\EATS-DASHBOARD', nama: 'Eaats Dashboard' },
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

// Alur satu tugas: diberi tugas, membaca, mengetik, minta izin, menjalankan perintah, selesai.
const ALUR = {
  'simulasi-operasional': [
    [1500, 'UserPromptSubmit', { prompt: '(simulasi) tolong perbaiki laporan' }, 'diberi tugas -> berpikir'],
    [1500, 'PreToolUse', { tool_name: 'Read', tool_input: { file_path: 'C:\\projects\\boomboo-operations\\README.md' } }, 'membaca berkas'],
    [2000, 'PostToolUse', { tool_name: 'Read' }, null],
    [200, 'PreToolUse', { tool_name: 'Edit', tool_input: { file_path: 'C:\\projects\\boomboo-operations\\contoh.js' } }, 'mengetik (mengubah berkas)'],
    [4000, 'PostToolUse', { tool_name: 'Edit' }, null],
    [200, 'PermissionRequest', { tool_name: 'Bash', tool_input: { command: 'npm test' } }, 'menunggu izin Lutfi (!)'],
    [3000, 'PreToolUse', { tool_name: 'Bash', tool_input: { command: 'npm test' } }, 'diizinkan, menjalankan perintah'],
    [2000, 'PostToolUse', { tool_name: 'Bash' }, null],
    [200, 'Stop', {}, 'tugas selesai -> ke pojok santai'],
  ],
  'simulasi-eaats': [
    [2500, 'UserPromptSubmit', { prompt: '(simulasi) cek jurnal' }, 'diberi tugas -> berpikir'],
    [1500, 'PreToolUse', { tool_name: 'Grep', tool_input: { pattern: 'jurnal' } }, 'mencari di berkas'],
    [2500, 'PostToolUse', { tool_name: 'Grep' }, null],
    [200, 'PreToolUse', { tool_name: 'Write', tool_input: { file_path: 'C:\\projects\\EATS-DASHBOARD\\catatan.md' } }, 'mengetik (menulis berkas)'],
    [5000, 'PostToolUse', { tool_name: 'Write' }, null],
    [200, 'Stop', {}, 'tugas selesai -> ke pojok santai'],
  ],
};

async function jalankanAlur(sesi) {
  for (const [jeda, kejadian, tambahan, ket] of ALUR[sesi.id]) {
    await tunggu(jeda);
    await kirim(hook(sesi, kejadian, tambahan), ket ? `${sesi.nama}: ${ket}` : null);
  }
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
  await kirim(hook(terlarang, 'PreToolUse', { tool_name: 'Edit' }), null);
  await tunggu(300);
  const status = await (await fetch(`${ALAMAT}/status`)).json();
  const bocor = status.sesi.some((s) => s.id === terlarang.id);
  console.log(bocor ? '  GAGAL: sesi terlarang muncul di kantor!' : '  Berhasil: sesi terlarang dibuang, tidak muncul.');
  console.log('');
}

async function main() {
  await ujiKetahanan();

  console.log('Dua sesi palsu masuk kantor:');
  await kirim(hook(SESI[0], 'SessionStart', { source: 'startup' }), `${SESI[0].nama}: sesi dibuka -> jalan ke meja`);
  await tunggu(1200);
  await kirim(hook(SESI[1], 'SessionStart', { source: 'startup' }), `${SESI[1].nama}: sesi dibuka -> jalan ke meja`);

  // Ctrl+C: tutup kedua sesi dulu supaya karakter pulang, baru berhenti.
  process.on('SIGINT', () => { pulang().finally(() => process.exit(0)); });

  let putaran = 1;
  for (;;) {
    console.log(`\nPutaran ${putaran}:`);
    await Promise.all(SESI.map(jalankanAlur));
    if (sekali) break;
    await tunggu(6000);
    putaran++;
  }

  await tunggu(4000);
  await pulang();
  process.exit(0);
}

async function pulang() {
  console.log('\nSesi ditutup, karakter pulang lewat pintu.');
  for (const s of SESI) await kirim(hook(s, 'SessionEnd', { reason: 'other' }), null);
}

main();
