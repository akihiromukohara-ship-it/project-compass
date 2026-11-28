// Notion とのやりとり(サーバー側だけで動く。トークンはブラウザに渡らない)

const NOTION_VERSION = '2025-09-03';
const DEFAULT_PROJECT_DS = 'dbb82386-cb93-4d24-9617-21fcbc9d2719';
const DEFAULT_TODO_DS = '21c99dc8-6397-810f-a447-000b840c7e86';

export class HttpError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}

async function notion(env, method, apiPath, body) {
  const res = await fetch('https://api.notion.com/v1' + apiPath, {
    method,
    headers: {
      Authorization: 'Bearer ' + env.NOTION_TOKEN,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new HttpError(res.status, data.message || ('Notion API エラー ' + res.status), data.code);
  return data;
}

async function queryAll(env, ds, filter) {
  const results = [];
  let cursor;
  do {
    const body = { page_size: 100 };
    if (filter) body.filter = filter;
    if (cursor) body.start_cursor = cursor;
    const r = await notion(env, 'POST', '/data_sources/' + ds + '/query', body);
    results.push(...r.results);
    cursor = r.has_more ? r.next_cursor : null;
  } while (cursor);
  return results;
}

const P = {
  text: (p) => (p && (p.title || p.rich_text) || []).map((t) => t.plain_text).join(''),
  status: (p) => (p && p.status ? p.status.name : ''),
  select: (p) => (p && p.select ? p.select.name : ''),
  date: (p) => (p && p.date ? p.date.start : null),
  relation: (p) => (p && p.relation ? p.relation.map((r) => r.id) : [])
};

export function parseSteps(text) {
  return text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.match(/^\[(x|X|>| )\]\s*(.+)$/);
    if (!m) return { name: l, st: 'next' };
    return { name: m[2], st: m[1] === '>' ? 'now' : m[1] === ' ' ? 'next' : 'done' };
  });
}

const splitPeople = (t) => t.split(/[、,，\n]/).map((s) => s.trim()).filter(Boolean);
const todayJST = () => new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);

export async function buildData(env) {
  const projectDs = env.NOTION_PROJECT_DATA_SOURCE_ID || DEFAULT_PROJECT_DS;
  const todoDs = env.NOTION_TODO_DATA_SOURCE_ID || DEFAULT_TODO_DS;
  const [projects, todos] = await Promise.all([
    queryAll(env, projectDs, { property: 'ステータス', status: { does_not_equal: '完了' } }),
    queryAll(env, todoDs, { property: 'プロジェクト', relation: { is_not_empty: true } })
  ]);

  const byProject = new Map();
  for (const t of todos) {
    const pr = t.properties;
    const item = {
      id: t.id,
      text: P.text(pr['タスク名']),
      status: P.status(pr['ステータス']),
      src: P.select(pr['出どころ']) || '指示',
      due: P.date(pr['期限']),
      doneAt: P.date(pr['完了日']) || (t.last_edited_time || '').slice(0, 10),
      why: P.text(pr['説明'])
    };
    for (const pid of P.relation(pr['プロジェクト'])) {
      if (!byProject.has(pid)) byProject.set(pid, []);
      byProject.get(pid).push(item);
    }
  }

  const OPEN = ['未着手', '対応待', '対応中'];
  const out = projects.map((p) => {
    const pr = p.properties;
    const list = byProject.get(p.id) || [];
    return {
      id: p.id,
      url: p.url,
      name: P.text(pr['プロジェクト名']),
      status: P.status(pr['ステータス']),
      category: P.select(pr['大区分']),
      goal: P.text(pr['ゴール']),
      doneDef: P.text(pr['完了の目安']),
      nextAction: P.text(pr['次の一手']),
      people: splitPeople(P.text(pr['関係者'])),
      steps: parseSteps(P.text(pr['ステップ'])),
      obsidian: null,
      open: list.filter((t) => OPEN.includes(t.status)).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')),
      done: list.filter((t) => t.status === '完了').sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || '')),
      pending: list.filter((t) => t.status === '承認待ち')
    };
  }).sort((a, b) => a.name.localeCompare(b.name, 'ja'));

  return { projects: out, obsidianStatus: 'web', syncedAt: new Date().toISOString() };
}

export async function setTodo(env, id, action, body) {
  let props;
  if (action === 'toggle') {
    const done = !!body.done;
    props = {
      'ステータス': { status: { name: done ? '完了' : '未着手' } },
      'チェックボックス': { checkbox: done },
      '完了日': { date: done ? { start: todayJST() } : null }
    };
  } else if (action === 'approve') {
    props = { 'ステータス': { status: { name: '未着手' } }, '出どころ': { select: { name: 'AI提案' } } };
  } else if (action === 'reject') {
    props = { 'ステータス': { status: { name: '見送り' } } };
  } else {
    throw new HttpError(400, '不明な操作です');
  }
  await notion(env, 'PATCH', '/pages/' + id, { properties: props });
  return { ok: true };
}

export function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

export function errorResponse(e) {
  let msg = e.message;
  if (e.status === 401) msg = 'Notionのトークンが正しくありません(Cloudflareの環境変数 NOTION_TOKEN を確認)';
  if (e.code === 'object_not_found') msg = 'Notionのデータベースが見つかりません。インテグレーションの接続を確認してください';
  return json({ error: msg }, e.status && e.status < 500 ? e.status : 500);
}
