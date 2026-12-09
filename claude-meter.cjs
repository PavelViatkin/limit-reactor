// Claude Code invokes this status line with its session snapshot on stdin.
const fs = require('node:fs');
const path = require('node:path');
const target = path.join(__dirname, 'claude-reading.json');
let input = '';
process.stdin.setEncoding('utf8').on('data', chunk => input += chunk).on('end', () => {
  try {
    const snapshot = JSON.parse(input);
    const windows = Object.entries(snapshot.rate_limits || {}).flatMap(([key, w]) =>
      typeof w?.used_percentage === 'number' && w.resets_at > Date.now() / 1000
        ? [{label: ({five_hour:'5 ч', seven_day:'7 дней', spend_limit:'Бюджет'})[key] || key,
            used:w.used_percentage, reset:w.resets_at}] : []);
    if (windows.length) {
      const temporary = target + '.' + process.pid;
      fs.writeFileSync(temporary, JSON.stringify({time:Date.now(), windows}));
      fs.renameSync(temporary, target);
    }
    process.stdout.write(windows.map(w => w.label + ' ' + Math.round(w.used) + '%').join(' · ') || 'Claude');
  } catch { process.stdout.write('Claude'); }
});
