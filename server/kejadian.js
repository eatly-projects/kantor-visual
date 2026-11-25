// Mengubah kejadian hook Claude Code menjadi status sederhana.
// Hanya METADATA yang diambil. Isi pesan, prompt, perintah, dan isi berkas TIDAK pernah disimpan.

export const STATUS = ['idle', 'thinking', 'typing', 'reading', 'waiting-permission', 'done'];

const ALAT_BACA = new Set([
  'Read', 'Grep', 'Glob', 'LS', 'WebFetch', 'WebSearch', 'NotebookRead', 'ToolSearch',
  'ListMcpResourcesTool', 'ReadMcpResourceTool',
]);
const ALAT_TANYA = new Set(['AskUserQuestion', 'ExitPlanMode']);
const ALAT_PIKIR = new Set(['Task', 'Agent', 'TodoWrite', 'TaskCreate', 'TaskUpdate', 'TaskList', 'Skill']);

const NOTIF_MENUNGGU = new Set([
  'permission_prompt', 'elicitation_dialog', 'elicitation_url_dialog', 'agent_needs_input',
]);

function teks(v, maks = 200) {
  return typeof v === 'string' && v.length > 0 && v.length <= maks ? v : null;
}

// Ambil hanya field yang aman. Semua field lain (prompt, tool_input, last_assistant_message, dll.) dibuang.
export function ringkasHook(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  return {
    sessionId: teks(body.session_id),
    cwd: teks(body.cwd, 1000),
    kejadian: teks(body.hook_event_name, 60),
    alat: teks(body.tool_name, 120),
    jenisNotifikasi: teks(body.notification_type, 60),
    waktu: Date.now(),
  };
}

export function statusAlat(alat) {
  if (!alat) return 'thinking';
  if (ALAT_BACA.has(alat)) return 'reading';
  if (ALAT_TANYA.has(alat)) return 'waiting-permission';
  if (ALAT_PIKIR.has(alat)) return 'thinking';
  return 'typing'; // Edit, Write, Bash, PowerShell, alat MCP, dll.
}

// Hasil: salah satu STATUS, 'pergi' (sesi ditutup), atau null (tidak mengubah status).
export function statusDariKejadian(r) {
  switch (r.kejadian) {
    case 'SessionStart': return 'idle';
    case 'UserPromptSubmit': return 'thinking';
    case 'PreToolUse': return statusAlat(r.alat);
    case 'PostToolUse':
    case 'PostToolUseFailure':
    case 'PostToolBatch':
    case 'PermissionDenied':
    case 'SubagentStart':
    case 'SubagentStop':
    case 'PreCompact':
    case 'PostCompact':
      return 'thinking';
    case 'PermissionRequest': return 'waiting-permission';
    case 'Notification':
      if (NOTIF_MENUNGGU.has(r.jenisNotifikasi)) return 'waiting-permission';
      if (r.jenisNotifikasi === 'idle_prompt') return 'done';
      return null;
    case 'Stop':
    case 'StopFailure':
      return 'done';
    case 'SessionEnd': return 'pergi';
    default: return null;
  }
}
