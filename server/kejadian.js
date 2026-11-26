// Mengubah kejadian hook Claude Code menjadi status + peran sederhana.
// Hanya METADATA yang diambil. Isi pesan, prompt, perintah, dan isi berkas TIDAK pernah disimpan:
// input alat hanya dilihat sekilas untuk menentukan kategori (misalnya "berkas desain" atau "perintah tes").
//
// ATURAN PERAN (mudah diubah di sini):
// - merencanakan (TodoWrite, daftar tugas, mode rencana)     -> pm, status 'planning' (jalan ke papan tulis)
// - mengubah kode                                             -> engineer, 'typing'
// - menjalankan tes / build / lint, atau alat browser        -> tester, 'testing'
// - mengubah berkas CSS / tampilan / gambar                  -> designer, 'typing'
// - membaca / mencari                                         -> engineer (atau designer untuk berkas desain), 'reading'
// - menunggu izin                                             -> gelembung "!" pada peran yang sedang bekerja
// - subagent                                                  -> engineer tambahan (atau peran sesuai jenis subagent)

export const STATUS = ['idle', 'thinking', 'planning', 'typing', 'testing', 'reading', 'waiting-permission', 'done'];
export const PERAN = ['pm', 'engineer', 'tester', 'designer'];

const ALAT_RENCANA = new Set(['TodoWrite', 'TaskCreate', 'TaskUpdate', 'TaskList', 'EnterPlanMode']);
const ALAT_TANYA = new Set(['AskUserQuestion', 'ExitPlanMode']);
const ALAT_DELEGASI = new Set(['Task', 'Agent', 'Skill', 'SendMessage']);
const ALAT_BACA = new Set([
  'Read', 'Grep', 'Glob', 'LS', 'WebFetch', 'WebSearch', 'NotebookRead', 'ToolSearch',
  'ListMcpResourcesTool', 'ReadMcpResourceTool',
]);
const ALAT_UBAH = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const ALAT_PERINTAH = new Set(['Bash', 'PowerShell']);

const POLA_UJI = /\b(test|tests|testing|jest|vitest|mocha|pytest|playwright|cypress|lint|eslint|prettier|tsc|typecheck|build|uji|cek)\b/i;
const POLA_ALAT_BROWSER = /playwright|chrome|browser/i;
const EKS_DESAIN = /\.(css|scss|sass|less|styl|svg|png|jpe?g|gif|webp|ico|avif|fig|sketch)$/i;
const PATH_DESAIN = /(^|[\\/])(styles?|assets?|images?|img|icons?|ui)[\\/]|tailwind\.config/i;

const NOTIF_MENUNGGU = new Set([
  'permission_prompt', 'elicitation_dialog', 'elicitation_url_dialog', 'agent_needs_input',
]);

function teks(v, maks = 200) {
  return typeof v === 'string' && v.length > 0 && v.length <= maks ? v : null;
}

function berkasDesain(berkas) {
  return typeof berkas === 'string' && (EKS_DESAIN.test(berkas) || PATH_DESAIN.test(berkas));
}

// Tentukan peran dan status dari satu pemakaian alat. input hanya dibaca, tidak disimpan.
export function klasifikasiAlat(alat, input) {
  if (!alat) return { peran: null, status: 'thinking' };
  const i = input && typeof input === 'object' ? input : {};
  const berkas = typeof i.file_path === 'string' ? i.file_path : typeof i.notebook_path === 'string' ? i.notebook_path : typeof i.path === 'string' ? i.path : '';
  if (ALAT_RENCANA.has(alat)) return { peran: 'pm', status: 'planning' };
  if (ALAT_TANYA.has(alat)) return { peran: 'pm', status: 'waiting-permission' };
  if (ALAT_DELEGASI.has(alat)) return { peran: 'pm', status: 'thinking' };
  if (ALAT_BACA.has(alat)) return { peran: berkasDesain(berkas) ? 'designer' : 'engineer', status: 'reading' };
  if (ALAT_PERINTAH.has(alat)) {
    const perintah = typeof i.command === 'string' ? i.command.slice(0, 500) : '';
    return POLA_UJI.test(perintah) ? { peran: 'tester', status: 'testing' } : { peran: 'engineer', status: 'typing' };
  }
  if (ALAT_UBAH.has(alat)) return { peran: berkasDesain(berkas) ? 'designer' : 'engineer', status: 'typing' };
  if (alat.startsWith('mcp__') && POLA_ALAT_BROWSER.test(alat)) return { peran: 'tester', status: 'testing' };
  return { peran: 'engineer', status: 'typing' };
}

export function peranSubagent(jenis) {
  if (typeof jenis !== 'string') return 'engineer';
  if (/plan|arsitek|architect/i.test(jenis)) return 'pm';
  if (/design|desain|ui|ux/i.test(jenis)) return 'designer';
  if (/test|qa|review|uji|verif/i.test(jenis)) return 'tester';
  return 'engineer';
}

// Ambil hanya field yang aman. Semua field lain (prompt, tool_input, last_assistant_message, dll.) dibuang.
export function ringkasHook(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const alat = teks(body.tool_name, 120);
  const kelas = alat ? klasifikasiAlat(alat, body.tool_input) : null;
  return {
    sessionId: teks(body.session_id),
    cwd: teks(body.cwd, 1000),
    kejadian: teks(body.hook_event_name, 60),
    alat,
    peranAlat: kelas ? kelas.peran : null,
    statusAlat: kelas ? kelas.status : null,
    jenisNotifikasi: teks(body.notification_type, 60),
    modeRencana: body.permission_mode === 'plan',
    agentId: teks(body.agent_id, 120),
    agentType: teks(body.agent_type, 120),
    waktu: Date.now(),
  };
}

// Hasil: { status, peran } (null = tidak berubah), { pergi: true }, { subagen: 'mulai'|'selesai' }, atau null.
export function tafsirkan(r) {
  const sedang = r.modeRencana ? 'planning' : 'thinking';
  switch (r.kejadian) {
    case 'SessionStart': return { status: 'idle', peran: 'pm' };
    case 'UserPromptSubmit': return { status: sedang, peran: 'pm' };
    case 'PreToolUse': return { status: r.statusAlat || 'thinking', peran: r.peranAlat };
    case 'PostToolUse':
    case 'PostToolUseFailure':
    case 'PostToolBatch':
    case 'PermissionDenied':
    case 'PreCompact':
    case 'PostCompact':
      return { status: sedang, peran: null };
    case 'PermissionRequest': return { status: 'waiting-permission', peran: r.peranAlat };
    case 'Notification':
      if (NOTIF_MENUNGGU.has(r.jenisNotifikasi)) return { status: 'waiting-permission', peran: null };
      if (r.jenisNotifikasi === 'idle_prompt') return { status: 'done', peran: 'pm' };
      return null;
    case 'Stop':
    case 'StopFailure':
      return { status: 'done', peran: 'pm' };
    case 'SubagentStart': return { subagen: 'mulai' };
    case 'SubagentStop': return { subagen: 'selesai' };
    case 'SessionEnd': return { pergi: true };
    default: return null;
  }
}
