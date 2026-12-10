export const FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSfbQcXOc39WLw8p8nEHCJR8YgsWGprFn-_-6GGMZ39bimY77A';
export async function questions() {
  const html = await (await fetch(FORM + '/viewform')).text();
  const m = html.match(/FB_PUBLIC_LOAD_DATA_ = ([\s\S]*?);\s*<\/script>/);
  if (!m) throw new Error('Cannot read the Google Form. Check that it is public.');
  const out = {};
  for (const q of JSON.parse(m[1])[1][1]) if (q[4])
    out[q[1].trim()] = { id: 'entry.' + q[4][0][0], required: !!q[4][0][2], options: (q[4][0][1] || []).map(o => o[0]) };
  return out;
}
