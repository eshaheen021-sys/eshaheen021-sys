const fs = require('node:fs');
const {execFileSync} = require('node:child_process');
const [em, glyphs] = require('./glyphs.json');
const owner = 'eshaheen021-sys';
const folder = 'assets/auto';
const start = '<!-- portfolio:start -->', end = '<!-- portfolio:end -->';
const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const clip = (v,n) => v.length > n ? v.slice(0,n-3)+'...' : v;

function list() {
  const repos = [];
  for(let page=1;;page++) {
    const args = ['-fsS','--retry','2','--max-time','30'];
    if(process.env.GH_TOKEN) args.push('-H','Authorization: Bearer '+process.env.GH_TOKEN);
    const data = JSON.parse(execFileSync('curl',[...args,
      'https://api.github.com/users/'+owner+'/repos?type=owner&sort=full_name&per_page=100&page='+page], {maxBuffer:8000000}));
    if(!Array.isArray(data) || data.some(r=>!Array.isArray(r.topics))) throw Error('Incomplete repository data');
    repos.push(...data);
    if(data.length<100) break;
  }
  if(!repos.some(r=>r.name===owner)) throw Error('Profile repository missing');
  return repos;
}

function selected(repos) {
  return repos.filter(r=>r.owner.login===owner && r.private===false && r.visibility==='public' &&
    r.topics.includes('portfolio') && /^[a-zA-Z0-9_.-]+$/.test(r.name) && Number.isSafeInteger(r.id) &&
    ![owner,'cloudpilot','carevo-project'].includes(r.name.toLowerCase()))
    .sort((a,b)=>b.id-a.id);
}
function cover(r) {
  const url='https://raw.githubusercontent.com/'+owner+'/'+r.name+'/HEAD/portfolio.png';
  const buf=execFileSync('curl',['-sS','--max-time','20','--max-filesize','5000000','-w','%{http_code}',url],{maxBuffer:5100000});
  const status=buf.subarray(-3).toString();
  if(status==='404') return '';
  if(status!=='200') throw Error('Preview request failed: '+status);
  if(buf.subarray(0,8).toString('hex')!=='89504e470d0a1a0a') return '';
  return buf.subarray(0,-3).toString('base64');
}
function title(name,x,size) {
  const letters=[...name].map((c,i)=>'<path transform="translate('+i*em+' 0)" d="'+glyphs[c]+'"/>').join('');
  return '<g transform="translate('+x+' 58) scale('+size/em+' '+(-size/em)+')" fill="#fff1d8">'+letters+'</g>';
}
function card(r,index,wide,png) {
  const w=wide?1120:560, left=index%2?8:20, x=left+24;
  const name=clip(r.name,wide?36:20);
  const desc=escape(clip((r.description||r.language||'GitHub project').replace(/[\x00-\x1f]/g,' '),wide?67:31));
  const preview=png?'<image x="0" y="0" width="484" height="295" xlink:href="data:image/png;base64,'+png+'"/>':
    '<rect width="484" height="295" fill="#191931"/><path fill="#d5a7fa" d="M34 32h12v12H34zM56 32h12v12H56zM78 32h12v12H78zM380 70h8v8h-8zM412 112h6v6h-6z"/><text x="242" y="158" text-anchor="middle" font-size="66" fill="#ffe9cf">&lt;/&gt;</text><text x="242" y="228" text-anchor="middle" fill="#cda9ff" font-size="26">'+escape(r.language||'GitHub')+'</text>';
  return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+w+'" height="437" viewBox="0 0 '+w+' 437" font-family="monospace">'+
    '<rect width="100%" height="100%" fill="#0e101a"/><rect x="'+left+'" y="7" width="'+(w-(wide?40:28))+'" height="417" rx="14" fill="#151322" stroke="#bd92e8" stroke-width="2"/>'+
    title(name,x,Math.min(26,(w-195)/name.length))+
    '<text x="'+x+'" y="94" font-size="23" fill="#e1ddea">'+desc+'</text><text x="'+(w-142)+'" y="57" fill="#d4a6ff" font-size="24">Code ↗</text>'+
    '<g transform="translate('+(wide?318:x)+' 113)">'+preview+'</g></svg>';
}
function build(repos,readme,load=cover) {
  if(readme.split(start).length!==2 || readme.split(end).length!==2 || readme.indexOf(end)<readme.indexOf(start)) throw Error('Check README markers');
  const files={}, items=selected(repos);
  const html=items.map((r,i)=>{
    const wide=i%2===0 && i===items.length-1;
    const path='repo-'+r.id+'.svg';
    let png='';
    try { png=load(r); } catch(e) {
      console.warn('Preview unavailable for '+r.name);
      if(fs.existsSync(folder+'/'+path)) png=fs.readFileSync(folder+'/'+path,'utf8').match(/base64,([A-Za-z0-9+/=]+)/)?.[1]||'';
    }
    files[path]=card(r,i,wide,png);
    return '<a href="https://github.com/'+owner+'/'+r.name+'"><img align="top" width="'+(wide?100:50)+'%" src="./'+folder+'/'+path+'" alt="'+r.name+' · View code"></a>';
  }).join('');
  return {files,md:readme.split(start)[0]+start+html+end+readme.split(end)[1]};
}
if(require.main===module){
  const repos=list();
  const {files,md}=build(repos,fs.readFileSync('README.md','utf8'));
  fs.mkdirSync(folder,{recursive:true});
  for(const [name,data] of Object.entries(files)) fs.writeFileSync(folder+'/'+name,data);
  for(const name of fs.readdirSync(folder)) if(/^repo-\d+\.svg$/.test(name)&&!files[name]) fs.unlinkSync(folder+'/'+name);
  fs.writeFileSync('README.md',md);
  console.log('Tagged:',repos.filter(r=>r.topics.includes('portfolio')).map(r=>r.name),'Automatic cards:',Object.keys(files).length);
}
module.exports={build,selected};
