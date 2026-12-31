// Sends one push to Willow's phone if mood.txt hasn't changed in the last 12 hours.
import { webcrypto } from 'node:crypto';
const { MOOD_PUSH, GH_TOKEN, FORCE, SCHEDULE } = process.env;
const now = new Date(process.env.TEST_NOW || Date.now());

// Two UTC times are scheduled, one for winter and one for summer. Only the right one goes on.
if (SCHEDULE) {
  const zone = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'shortOffset' }).format(now);
  const wanted = zone.includes('GMT-4') ? '17 0 * * *' : '17 1 * * *';
  if (SCHEDULE !== wanted) { console.log('Other half of the year. Skipping.'); process.exit(0); }
}
if (!MOOD_PUSH) { console.log('No MOOD_PUSH secret yet, so there is no phone to remind.'); process.exit(0); }

if (FORCE !== 'true') {
  const api = process.env.API || 'https://api.github.com';
  const r = await fetch(`${api}/repos/Salix-Science/PersonalWebsite/commits?path=mood.txt&per_page=1`, { headers: { Authorization: `Bearer ${GH_TOKEN}` } });
  if (!r.ok) throw new Error(`GitHub API answered ${r.status}`);
  const hours = (now - new Date((await r.json())[0].commit.committer.date)) / 36e5;
  if (hours < 12) { console.log(`Mood changed ${hours.toFixed(1)} hours ago. No reminder.`); process.exit(0); }
}

let phone;
try { phone = JSON.parse(Buffer.from(MOOD_PUSH.trim(), 'base64').toString()); }
catch { console.error('MOOD_PUSH is not a reminder code. Copy it again from the app.'); process.exit(1); }
const b64 = v => Buffer.from(v).toString('base64url');
const claims = { aud: new URL(phone.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://willowpichardo.com' };
const unsigned = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + b64(JSON.stringify(claims));
const key = await webcrypto.subtle.importKey('jwk', phone.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
const sig = await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, Buffer.from(unsigned));
const res = await fetch(phone.endpoint, { method: 'POST', headers: { TTL: '14400', Urgency: 'high', Authorization: `vapid t=${unsigned}.${b64(sig)}, k=${phone.pub}` } });
if (res.ok) console.log('Reminder sent.');
else {
  console.error(res.status === 404 || res.status === 410 ? 'The phone dropped this code. Turn reminders on again in the app and replace MOOD_PUSH.' : `The push service answered ${res.status}: ${await res.text()}`);
  process.exit(1);
}
