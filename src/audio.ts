let ctx: AudioContext | undefined;
let fx: GainNode, music: GainNode;
let volume = .75, jazz = 0, bar = 0, next = 0;
let pulse: number | undefined;

export function wakeAudio() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      fx = ctx.createGain();
      music = ctx.createGain();
      fx.connect(ctx.destination);
      music.connect(ctx.destination);
      fx.gain.value = volume;
      music.gain.value = jazz;
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(()=>{});
  } catch { /* The game is also playable without Web Audio. */ }
}

function tone(bus:GainNode, hz:number, at:number, length:number, gain:number,
  type:OscillatorType='sine', end?:number) {
  if (!ctx) return;
  const osc = ctx.createOscillator(), amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(hz,at);
  if (end) osc.frequency.exponentialRampToValueAtTime(end,at+length*.8);
  amp.gain.setValueAtTime(.0001,at);
  amp.gain.exponentialRampToValueAtTime(gain,at+.006);
  amp.gain.exponentialRampToValueAtTime(.0001,at+length);
  osc.connect(amp);amp.connect(bus);
  osc.start(at);osc.stop(at+length+.01);
}

// Original eight-bar lounge loop. Schedule against the audio clock for an even swing.
const changes = [
  [38,53,57,60,64],[43,53,59,62,69],[36,52,55,59,62],[33,49,55,58,64],
  [38,53,57,60,64],[43,53,59,62,68],[40,50,55,59,62],[33,49,55,59,64],
];
const note = (n:number)=>440*2**((n-69)/12);
function schedule() {
  if (!ctx || !jazz || ctx.state!=='running' || document.hidden || next > ctx.currentTime+.2) return;
  const [bass,...chord] = changes[bar%changes.length];
  const start = Math.max(next,ctx.currentTime+.04), beat = .68;
  [0,7,12,7].forEach((n,i)=>tone(music,note(bass+n),start+i*beat,.57,.17,'triangle'));
  for (const delay of [0,1.66,3]) {
    chord.forEach((n,i)=>tone(music,note(n),start+delay*beat+i*.012,delay? .48:1.15,.048));
  }
  const melody = bar%2 ? [2,1,0,1] : [1,3,2,3];
  [0.66,1,2.66,3].forEach((t,i)=>tone(music,note(chord[melody[i]]+12),start+t*beat,.6,.046));
  next = start+4*beat;
  bar++;
}
export function audioLevels(effects:number,background:number) {
  volume = effects/100;
  jazz = background/100;
  if (ctx) {
    fx.gain.setTargetAtTime(volume,ctx.currentTime,.015);
    music.gain.setTargetAtTime(jazz,ctx.currentTime,.03);
  }
  if (jazz && !pulse) {schedule();pulse=window.setInterval(schedule,125);}
  if (!jazz && pulse) {window.clearInterval(pulse);pulse=undefined;}
}

type Effect = 'chip'|'spin'|'win'|'lose'|'ball'|'cards'|'dice'|'plinko'|'jackpot';
export function sound(kind:Effect,enabled:boolean) {
  if (!enabled || !volume) return;
  wakeAudio();
  if (!ctx) return;
  const at = ctx.currentTime;
  if (kind==='cards') {
    for (let i=0;i<3;i++) {
      const noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.09),ctx.sampleRate);
      const data=noise.getChannelData(0);
      for(let j=0;j<data.length;j++) data[j]=(Math.random()-.5)*.045*Math.sin(j/data.length*Math.PI);
      const src=ctx.createBufferSource();
      src.buffer=noise;src.connect(fx);src.start(at+i*.14);
      tone(fx,320,at+.05+i*.14,.065,.03,'triangle',140);
    }
    return;
  }
  if (kind==='ball') return tone(fx,1250,at,.055,.035,'triangle',420);
  if (kind==='dice' || kind==='plinko') {
    const dice=kind==='dice';
    for (let i=0;i<8;i++) tone(fx,dice ? 380+((i*71)%327) : 1500-i*105,
      at+(dice ? .035*i+.007*i*i : .13+i*.18),.085,.045,'triangle',dice?140:780);
    return;
  }
  const notes = {chip:[900,650],spin:[160,200,240,280],win:[523,659,784,1047],
    lose:[220,165],jackpot:[392,523,659,784,988,1047,1319,1568]};
  notes[kind].forEach((hz,i)=>tone(fx,hz,at+i*.09,kind==='jackpot'?.48:.16,.06,kind==='spin'?'triangle':'sine'));
}
