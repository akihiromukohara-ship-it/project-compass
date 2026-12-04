// 選んでいるプロジェクトのToDoについて、本文の作業手順(チェックボックス)を返す
import { readStepsMany, json, errorResponse } from '../../lib/notion.js';

export async function onRequestGet({ request, env }) {
  const ids = (new URL(request.url).searchParams.get('ids') || '')
    .split(',').map((s) => s.trim()).filter((s) => /^[0-9a-f-]{32,36}$/.test(s));
  if (!ids.length) return json({ steps: {} });
  try {
    return json({ steps: await readStepsMany(env, ids) });
  } catch (e) {
    return errorResponse(e);
  }
}
