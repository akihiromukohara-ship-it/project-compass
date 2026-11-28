import { setTodo, json, errorResponse } from '../../../../lib/notion.js';

export async function onRequestPost({ request, env, params }) {
  const id = String(params.id || '');
  const action = String(params.action || '');
  if (!/^[0-9a-f-]{32,36}$/.test(id) || !['toggle', 'approve', 'reject'].includes(action)) {
    return json({ error: 'bad request' }, 400);
  }
  // 同じサイトの画面からの操作だけ受け付ける
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return json({ error: 'forbidden' }, 403);
  let body = {};
  try { body = await request.json(); } catch (e) {}
  try {
    return json(await setTodo(env, id, action, body));
  } catch (e) {
    return errorResponse(e);
  }
}
