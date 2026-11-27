// Browser adaptation of nuPG_2026_release/SYNTHESIS/NuPG_Synthesis.sc.
function cubic(t,phase){
  const pos=phase*t.length,i=Math.floor(pos),x=pos-i,m=t.length-1;
  const a=t[(i-1)&m],b=t[i&m],c=t[(i+1)&m],d=t[(i+2)&m];
  return b+.5*x*(c-a+x*(2*a-5*b+4*c-d+x*(3*(b-c)+d-a)));
}
class Classic extends AudioWorkletProcessor{
  constructor(){
    super();
    this.groups=Array.from({length:3},()=>({
      delay:new Uint8Array(sampleRate+1),grains:Array.from({length:2048},()=>({})),count:0
    }));
    this.lastIn=[0,0];this.lastOut=[0,0];this.master=0;
    this.port.onmessage=({data})=>{
      if(data.settings)this.s=data.settings;
      if(data.wave)this.wave=data.wave;
      if(data.envelope)this.envelope=data.envelope;
      if(data.play===true){
        this.phase=1;this.frame=0;this.burstTick=0;this.sieveTick=0;this.channelTick=0;this.channelPan=0;
        for(const g of this.groups){g.count=0;g.delay.fill(0);}
      }
      if('play' in data)this.playing=data.play;
    };
  }
  process(_,outputs){
    const [left,right]=outputs[0],s=this.s;
    if(!s || !this.wave || !this.envelope)return true;
    const target=this.playing?10**(s.output/20):0;
    const delaySize=sampleRate+1;
    for(let n=0;n<left.length;n++){
      let trig=0,l=0,r=0;
      if(this.playing){
        if(this.phase>=1){
          this.phase-=1;
          if(Math.random()<s.probability && this.burstTick++%(s.burst+s.rest)<s.burst){
            const step=this.sieveTick++%16;
            if(!s.sieveOn || s.steps[step]){
              trig=1;
              const period=s.channel*2+s.center;
              const pos=period?this.channelTick++%period:0;
              this.channelPan=pos<s.channel?-1:pos<2*s.channel?1:0;
            }
          }
        }
        this.phase+=s.rate/sampleRate;
      }
      for(let k=0;k<3;k++){
        const g=this.groups[k],p=s.groups[k];
        if(this.playing){
          g.delay[this.frame]=trig;
          trig=g.delay[(this.frame+delaySize-Math.round(p.offset*sampleRate/1000))%delaySize];
          if(trig && p.on && g.count<2048){
            const b=g.grains[g.count++],angle=(Math.max(-1,Math.min(1,p.pan+this.channelPan))+1)*Math.PI/4;
            b.phase=0;b.step=p.fd/sampleRate;b.wave=this.wave;b.env=this.envelope;
            b.left=Math.cos(angle);b.right=Math.sin(angle);
          }
        }
        for(let j=g.count-1;j>=0;j--){
          const b=g.grains[j],ep=b.phase*(b.env.length-1),idx=Math.floor(ep);
          const env=b.env[idx]+(b.env[idx+1]-b.env[idx])*(ep-idx);
          const x=cubic(b.wave,b.phase)*env*(p.on?p.amp:0);
          l+=x*b.left;r+=x*b.right;b.phase+=b.step;
          if(b.phase>=1){g.grains[j]=g.grains[--g.count];g.grains[g.count]=b;}
        }
      }
      if(this.playing)this.frame=(this.frame+1)%delaySize;
      this.master+=(target-this.master)*.003;
      for(let c=0;c<2;c++){
        const x=Math.tanh(.9*(c?r:l)),y=x-this.lastIn[c]+.995*this.lastOut[c];
        this.lastIn[c]=x;this.lastOut[c]=y;(c?right:left)[n]=y*this.master;
      }
    }
    return true;
  }
}
registerProcessor('nupg-classic',Classic);
