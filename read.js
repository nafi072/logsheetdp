const PROMPT = `This is a handwritten Bangladeshi vehicle logsheet. Return JSON only:
{"date":"YYYY-MM-DD","start":"HH:MM","close":"HH:MM","readings":[numbers]}
date: ডিউটি শুরুর তারিখ, written as DD-MM-YY.
start: যাত্রা শুরু সময় of the FIRST filled row, 24-hour.
close: যাত্রা শেষ সময় of the LAST filled row, 24-hour. A duty day usually starts in the morning and ends in the afternoon or evening.
readings: every value in the রিডিং শেষ column, top to bottom, one per filled row. Ignore crossed-out digits and the "Km" text. Do not include any total.
Use "" for anything unreadable.`;

export async function onRequestPost({ request, env }) {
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
