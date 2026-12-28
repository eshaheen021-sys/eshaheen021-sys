const fs = require('node:fs');
const {execFileSync} = require('node:child_process');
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
function card(r,number,preview,mime='png') {
  const name=escape(clip(r.name,30));
  const size=Math.min(52,Math.max(23,320/(name.length*.59)));
  const description=escape(clip(r.description||r.language||'GitHub project',26));
  const media=preview?
    `<image x="568" y="18" width="526" height="320" preserveAspectRatio="xMidYMid meet" xlink:href="data:image/${mime};base64,${preview}"/>`:
    `<rect x="568" y="18" width="526" height="320" rx="9" fill="#111"/>
    <text x="831" y="169" text-anchor="middle" font-family="monospace" font-size="64" fill="white">&lt;/&gt;</text>
    <text x="831" y="235" text-anchor="middle" font-size="32" fill="#ccc">${escape(r.language||'GitHub')}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1120" height="356" viewBox="0 0 1120 356" font-family="Arial, sans-serif">
  <defs><linearGradient id="panel" x2="1" y2="1"><stop stop-color="#696969"/><stop offset="1" stop-color="#191919"/></linearGradient></defs>
  <rect width="1120" height="356" fill="#fafafa"/>
  <path d="M28 1H1100M164 20V335" stroke="#333" stroke-width="1.6"/>
  <path d="M555 2H1120V341H425Z" fill="url(#panel)"/>
  <text x="28" y="135" font-size="100" textLength="111" lengthAdjust="spacingAndGlyphs" stroke="#fafafa" stroke-width="4">${String(number).padStart(2,'0')}</text>
  <text x="186" y="135" font-weight="700" font-size="${size}" letter-spacing="-1.2"${name.length>21?' textLength="304" lengthAdjust="spacingAndGlyphs"':''}>${name}</text>
  <text x="187" y="184" fill="#404040" font-size="23"${description.length>21?' textLength="280" lengthAdjust="spacingAndGlyphs"':''}>${description}</text>
  <path d="M187 221h82v51h-82z"/>
  <path d="M206 246h43m-14-14 14 14-14 14" fill="none" stroke="#fff" stroke-width="2.5"/>
  ${media}</svg>`;
}
function build(repos,readme,load=cover) {
  if(readme.split(start).length!==2 || readme.split(end).length!==2 || readme.indexOf(end)<readme.indexOf(start)) throw Error('Check README markers');
  const files={}, items=selected(repos);
  const html=items.map((r,i)=>{
    const path='repo-'+r.id+'.svg';
    let png='';
    try { png=load(r); } catch(e) {
      console.warn('Preview unavailable for '+r.name);
      if(fs.existsSync(folder+'/'+path)) png=fs.readFileSync(folder+'/'+path,'utf8').match(/base64,([A-Za-z0-9+/=]+)/)?.[1]||'';
    }
    files[path]=card(r,i+4,png);
    return '<a href="https://github.com/'+owner+'/'+r.name+'"><img align="top" width="100%" src="./'+folder+'/'+path+'" alt="'+r.name+' · View code"></a>';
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
module.exports={build,selected,card};
