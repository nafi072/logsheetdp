import { FORM, questions } from '../_form.js';
const FIELDS = {
  date: 'Date', start: 'Starting Time', close: 'Closing Time', total: 'Meter Closing (Total KM)',
  route: 'Route No.', person: 'Name', dept: 'Department', note: 'Notes'
};

export async function onRequestPost({ request, env }) {
  if (env.APP_PIN && request.headers.get('x-pin') !== env.APP_PIN)
    return Response.json({ error: 'Wrong PIN' }, { status: 401 });
  try {
    const data = await request.json();
    const form = await questions();
    const body = new URLSearchParams();
    for (const [key, title] of Object.entries(FIELDS)) {
      const id = form[title]?.id, v = String(data[key] ?? '').trim();
      if (!id) throw new Error(`Question "${title}" is missing from the form`);
      if (!v) { if (form[title].required) throw new Error(`${title} is empty`); continue; }
      if (key === 'date') {
        const [y, mo, d] = v.split('-');
        body.set(id + '_year', y); body.set(id + '_month', +mo); body.set(id + '_day', +d);
      } else if (key === 'start' || key === 'close') {
        const [h, min] = v.split(':');
        body.set(id + '_hour', +h); body.set(id + '_minute', min);
      } else body.set(id, v);
    }
    const r = await fetch(FORM + '/formResponse', { method: 'POST', body });
    if (!r.ok) throw new Error('Google Form rejected the entry (' + r.status + ')');
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
