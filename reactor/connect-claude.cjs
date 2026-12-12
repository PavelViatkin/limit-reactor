const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const file = path.join(os.homedir(),'.claude','settings.json');
const settings = JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const command = '"'+process.execPath.replaceAll('\\','/')+'" "'+path.join(__dirname,'..','claude-meter.cjs').replaceAll('\\','/')+'"';
if (settings.statusLine && settings.statusLine.command !== command) throw Error('Уже настроена другая строка состояния Claude');
if (!settings.statusLine) {
  settings.statusLine = {type:'command',command};
  const temp=file+'.reactor-'+process.pid;
  fs.writeFileSync(temp,JSON.stringify(settings,null,2)+'\n',{flag:'wx'});
  fs.renameSync(temp,file);
}
