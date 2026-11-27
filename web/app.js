import {patches} from './patches.js';
const $=id=>document.getElementById(id);
const settings={rate:8,output:-15,probability:1,burst:16,rest:0,sieveOn:false,channel:0,center:1,
  steps:Array(16).fill(true),groups:[180,360,720].map((fd,i)=>({fd,amp:[.85,.48,.3][i],pan:[0,-.5,.5][i],offset:0,on:true}))};
let ctx,node,playing=false;
const tables={};
const refreshControls=[],editors={};
const patchMenu=$('patch');
patchMenu.add(new Option('Edited',''));
patchMenu.options[0].disabled=true;
for(const patch of patches)patchMenu.add(new Option(patch.name,patch.name));
let revision=0;
function edited(){revision++;patchMenu.value='';}
function send(){edited();node?.port.postMessage({settings});}
async function readTable(file){
  const response=await fetch('/api/table/'+encodeURIComponent(file));
  if(!response.ok)throw Error('Table unavailable: '+file);
  return new Float32Array(await response.arrayBuffer());
}
function control(parent,obj,key,title,min,max,step,unit='',log=false){
  const label=document.createElement('label'),caption=document.createElement('span'),value=document.createElement('output'),slider=document.createElement('input');
  label.className='control';caption.textContent=title;slider.type='range';
  Object.assign(slider,{min:log?0:min,max:log?1000:max,step:log?1:step,value:log?1000*Math.log(obj[key]/min)/Math.log(max/min):obj[key]});
  slider.setAttribute('aria-label',title);
  const display=()=>{value.value=Number(obj[key].toFixed(2))+' '+unit;slider.setAttribute('aria-valuetext',value.value);};
  slider.oninput=()=>{obj[key]=log?Math.round(min*(max/min)**(slider.value/1000)):Number(slider.value);display();if(key==='output')node?.port.postMessage({settings});else send();};
  refreshControls.push(()=>{slider.value=log?1000*Math.log(obj[key]/min)/Math.log(max/min):obj[key];display();});
  display();label.append(caption,value,slider);parent.append(label);
}
function toggle(parent,obj,key,title){
  const label=document.createElement('label'),input=document.createElement('input');
  label.className='switch';input.type='checkbox';input.checked=obj[key];
  refreshControls.push(()=>{input.checked=obj[key];});
  input.onchange=()=>{obj[key]=input.checked;send();};label.append(input,title);parent.append(label);
}
control($('global'),settings,'rate','Fundamental',1,3000,1,'Hz',true);
control($('global'),settings,'output','Master output',-60,0,.5,'dB');
settings.groups.forEach((g,i)=>{
  const row=document.createElement('div');row.className='chain';$('chains').append(row);toggle(row,g,'on','Chain '+(i+1));
  control(row,g,'fd','Formant '+(i+1),1,20000,1,'Hz',true);
  control(row,g,'amp','Amplitude',0,1,.01);control(row,g,'pan','Pan',-1,1,.01);
  control(row,g,'offset','Trigger delay',0,1000,1,'ms');
});
control($('masks'),settings,'probability','Probability',0,1,.01);
for(const [key,title,min] of [['burst','Burst',1],['rest','Rest',0],['channel','Steps per side',0],['center','Center steps',0]])
  control($('masks'),settings,key,title,min,32,1);
toggle($('masks'),settings,'sieveOn','Enable sieve');
settings.steps.forEach((_,i)=>{
  const b=document.createElement('button');b.textContent=i+1;b.setAttribute('aria-label','Sieve step '+(i+1));b.setAttribute('aria-pressed','true');
  refreshControls.push(()=>b.setAttribute('aria-pressed',settings.steps[i]));
  b.onclick=()=>{settings.steps[i]=!settings.steps[i];b.setAttribute('aria-pressed',settings.steps[i]);send();};$('sieve').append(b);
});
async function makeEditor(key,title,initial,files){
  const box=document.createElement('section'),head=document.createElement('div'),heading=document.createElement('h2'),select=document.createElement('select'),canvas=document.createElement('canvas');
  head.className='tableHead';heading.textContent=title;select.setAttribute('aria-label',title+' table');canvas.setAttribute('aria-label','Draw '+title.toLowerCase());
  for(const file of files)select.add(new Option(file.replace(/\.[^.]+$/,''),file));
  select.value=initial;head.append(heading,select);box.append(head,canvas);$('tables').append(box);
  let request=0,loaded='',last=null;
  function draw(){
    const table=tables[key];if(!table)return;
    const w=canvas.width=Math.round(canvas.clientWidth*devicePixelRatio),h=canvas.height=Math.round(canvas.clientHeight*devicePixelRatio);
    const g=canvas.getContext('2d');g.strokeStyle='#526158';g.beginPath();
    for(let i=1;i<8;i++){g.moveTo(w*i/8,0);g.lineTo(w*i/8,h);}
    g.moveTo(0,h/2);g.lineTo(w,h/2);g.stroke();g.strokeStyle=key==='wave'?'#d2e79d':'#f8b47f';g.lineWidth=1.5*devicePixelRatio;g.beginPath();
    table.forEach((v,i)=>{const x=i*w/2047,y=(1-v)*h/2;if(i)g.lineTo(x,y);else g.moveTo(x,y);});g.stroke();
  }
  async function load(){
    const token=++request,file=select.value;
    const data=await readTable(file);
    if(token!==request)return;
    tables[key]=data;loaded=file;node?.port.postMessage({[key]:data});draw();
  }
  editors[key]=(file,data)=>{++request;select.value=loaded=file;tables[key]=data;draw();};
  select.onchange=()=>{edited();load().catch(e=>{select.value=loaded;$('status').textContent=e.message;});};
  function paint(e){
    const t=tables[key];if(!t)return;
    const rect=canvas.getBoundingClientRect(),i=Math.max(0,Math.min(2047,Math.round(2047*(e.clientX-rect.left)/rect.width))),v=Math.max(-1,Math.min(1,1-2*(e.clientY-rect.top)/rect.height));
    if(last && last.i!==i)for(let n=Math.min(i,last.i);n<=Math.max(i,last.i);n++)t[n]=last.v+(v-last.v)*(n-last.i)/(i-last.i);
    t[i]=v;last={i,v};++request;select.selectedIndex=-1;loaded='';draw();node?.port.postMessage({[key]:t});
  }
  canvas.onpointerdown=e=>{edited();canvas.setPointerCapture(e.pointerId);last=null;paint(e);};
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))paint(e);};
  new ResizeObserver(draw).observe(canvas);await load();
}
patchMenu.onchange=async()=>{
  const patch=patches.find(p=>p.name===patchMenu.value),token=++revision;
  const wave=patch.wave+'.wav',env=patch.env+'.wav';
  try{
    const [w,e]=await Promise.all([readTable(wave),readTable(env)]);
    if(token!==revision)return;
    editors.wave(wave,w);editors.envelope(env,e);
    Object.assign(settings,{rate:patch.rate,probability:1,burst:16,rest:0,
      channel:patch.channel??0,center:patch.center??1,sieveOn:Boolean(patch.steps)});
    settings.steps=settings.steps.map((_,i)=>!patch.steps || patch.steps.includes(i+1));
    patch.chains.forEach(([fd,amp,pan,offset],i)=>Object.assign(settings.groups[i],{fd,amp,pan,offset,on:true}));
    refreshControls.forEach(refresh=>refresh());
    node?.port.postMessage({settings,...tables});
  }catch(error){if(token===revision){patchMenu.value='';$('status').textContent=error.message;}}
};
$('play').onclick=async()=>{
  const b=$('play');b.disabled=true;
  try{
    ctx??=new AudioContext();await ctx.resume();
    if(!node){
      await ctx.audioWorklet.addModule('./engine.js');
      node=new AudioWorkletNode(ctx,'nupg-classic',{numberOfInputs:0,outputChannelCount:[2]});node.connect(ctx.destination);
    }
    playing=!playing;node.port.postMessage({settings,...tables,play:playing});
    b.textContent=playing?'■ Stop train':'▶ Start train';$('status').textContent=playing?'Playing · stereo':'Stopped';
  }catch(e){$('status').textContent=e.message;}
  finally{b.disabled=false;}
};
try{
  const files=await (await fetch('/api/tables')).json();
  await Promise.all([makeEditor('wave','Pulsaret','SineDelicateHarmonics.wav',files),makeEditor('envelope','Envelope','Hann48.wav',files)]);
  patchMenu.value=patches[0].name;patchMenu.disabled=false;
  $('status').textContent=files.length+' library tables';$('play').disabled=false;
}catch(e){$('status').textContent=e.message;}
