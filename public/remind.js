// A calendar reminder to look at the work before paying for it. The file is made on the phone, so no server is involved.
// It leaves out the price, because calendars are often shared.
const Remind = (() => {
  const two = n => String(n).padStart(2, '0');
  const local = t => `${t.getFullYear()}${two(t.getMonth() + 1)}${two(t.getDate())}T${two(t.getHours())}${two(t.getMinutes())}00`;
  const text = s => String(s).replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[\u0000-\u001f\u007f]/g, '').replace(/([;,])/g, '\\$1');
  // Calendar files allow 75 bytes a line. Longer ones carry on after a space, and a letter must not be cut in half.
  function fold(line) {
    const enc = new TextEncoder(), out = []; let now = '', size = 0;
    for (const ch of line) { const n = enc.encode(ch).length; if (size + n > 74) { out.push(now); now = ''; size = 0; } now += ch; size += n; }
    return [...out, now].join('\r\n ');
  }
  // 9am the day before the payment, or 9am on the day when that has already gone. Nothing if both have.
  function when(day, now = new Date()) {
    const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(day); if (!m) return null;
    const at = back => new Date(+m[1], m[2] - 1, m[3] - back, 9), due = at(0); if (due.getDate() !== +m[3] || due.getMonth() !== m[2] - 1) return null;
    return [at(1), due].find(t => t > now) || null;
  }
  // The clock time has no time zone, so it stays 9am wherever the phone is.
  function file({ name, at, points = [], link = '', id = crypto.randomUUID(), now = new Date() }) {
    const what = `Before you pay${name ? ' for ' + name : ''}, look at the work`, end = new Date(at.getTime() + 15 * 60e3);
    const body = [points.length ? 'Not ticked yet:\n' + points.map(p => '- ' + p).join('\n') : 'You had ticked everything on the list. Check that nothing has changed.', link && 'Check the payment: ' + link].filter(Boolean).join('\n\n');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Work plan//Payment reminder//EN', 'BEGIN:VEVENT', 'UID:' + id, 'DTSTAMP:' + now.toISOString().replace(/[-:]|\.\d+/g, ''), 'DTSTART:' + local(at), 'DTEND:' + local(end), 'SUMMARY:' + text(what), 'DESCRIPTION:' + text(body),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', 'DESCRIPTION:' + text(what), 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
  }
  return { when, file };
})();
if (typeof module === 'object') module.exports = Remind;
