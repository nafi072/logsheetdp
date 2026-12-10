import { questions } from '../_form.js';
export async function onRequestGet() {
  try {
    const q = await questions();
    return Response.json({ routes: q['Route No.'].options, depts: q['Department'].options });
  } catch (e) { return Response.json({ error: e.message }, { status: 500 }); }
}
