const {test}=require('node:test'),assert=require('node:assert/strict');
const {build}=require('./portfolio.cjs');
const md='before<!-- portfolio:start --><!-- portfolio:end -->after';
const sample={owner:{login:'eshaheen021-sys'},private:false,visibility:'public',id:12,name:'server-monitor',topics:['portfolio'],description:'Test <tag> & text',language:'Bash'};
const render=(repos,source=md)=>build(repos,source,()=> '');
test('public tagged repositories only, no duplicate featured cards',()=>{
  const filtered=[{private:true},{visibility:'private'},{topics:[]},{name:'CloudPilot'},{name:'Carevo-Project'},{name:'eshaheen021-sys'},{owner:{login:'other'}}];
  assert.equal(render(filtered.map(v=>({...sample,...v}))).md,md);
});
test('add, repeat and remove without changing surrounding content',()=>{
  const one=render([sample]);
  assert.match(one.md,/width="100%"/);
  assert.match(one.files['repo-12.svg'],/&lt;tag&gt; &amp;/);
  assert.deepEqual(render([sample],one.md),one);
  assert.deepEqual(render([],one.md),{files:{},md});
});
test('full-width numbered monochrome cards and image support',()=>{
  const three=build([sample,{...sample,id:13,name:'alpha'},{...sample,id:14,name:'beta'}],md,()=>'AAAA');
  assert.equal(three.md.match(/100%/g).length,3);
  assert.match(three.files["repo-14.svg"],/>04<\/text>/);
  assert.match(three.files['repo-13.svg'],/base64,AAAA/);
  assert.throws(()=>render([],'No markers'));
});
