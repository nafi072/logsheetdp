const FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSfbQcXOc39WLw8p8nEHCJR8YgsWGprFn-_-6GGMZ39bimY77A';
let cache, cachedAt = 0;
async function questions() {
  if (cache && Date.now() - cachedAt < 600000) return cache;
  const html = await (await fetch(FORM + '/viewform')).text();
  const m = html.match(/FB_PUBLIC_LOAD_DATA_ = ([\s\S]*?);\s*<\/script>/);
  if (!m) throw new Error('Cannot read the Google Form. Check that it is public.');
  const out = {};
  for (const q of JSON.parse(m[1])[1][1]) if (q[4])
    out[q[1].trim()] = { id: 'entry.' + q[4][0][0], required: !!q[4][0][2], options: (q[4][0][1] || []).map(o => o[0]) };
  cache = out; cachedAt = Date.now();
  return out;
}

const PROMPT = `This is a handwritten Bangladeshi vehicle logsheet. Return JSON only:
{"date":"YYYY-MM-DD","start":"HH:MM","close":"HH:MM","readings":[numbers]}
date: ডিউটি শুরুর তারিখ, written as DD-MM-YY.
start: যাত্রা শুরু সময় of the FIRST filled row, 24-hour.
close: যাত্রা শেষ সময় of the LAST filled row, 24-hour. A duty day usually starts in the morning and ends in the afternoon or evening.
readings: every value in the রিডিং শেষ column, top to bottom, one per filled row. Ignore crossed-out digits and the "Km" text. Do not include any total.
Use "" for anything unreadable.`;
const FIELDS = {
  date: 'Date', start: 'Starting Time', close: 'Closing Time', total: 'Meter Closing (Total KM)',
  route: 'Route No.', person: 'Name', dept: 'Department', note: 'Notes'
};
async function configApi() {
  try {
    const q = await questions();
    return Response.json({ routes: q['Route No.'].options, depts: q['Department'].options });
  } catch (e) { return Response.json({ error: e.message }, { status: 500 }); }
}
async function readApi({ request, env }) {
  if (env.APP_PIN && request.headers.get('x-pin') !== env.APP_PIN)
    return Response.json({ error: 'Wrong PIN' }, { status: 401 });
  try {
    const { image } = await request.json();
    const model = env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: 'image/jpeg', data: image } }] }],
        generationConfig: { responseMimeType: 'application/json', thinkingConfig: { thinkingLevel: model.includes('lite') ? 'minimal' : 'low' } }
      })
    });
    const d = await r.json();
    if (!r.ok) return Response.json({ error: d.error?.message || 'Gemini error' }, { status: r.status });
    return Response.json(JSON.parse(d.candidates[0].content.parts.map(p => p.text || '').join('')));
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
async function submitApi({ request, env }) {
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

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/api/config') return configApi({ request, env });
    if (path === '/api/read' && request.method === 'POST') return readApi({ request, env });
    if (path === '/api/submit' && request.method === 'POST') return submitApi({ request, env });
    return env.ASSETS.fetch(request);
  }
};
