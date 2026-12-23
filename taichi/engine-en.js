// Choreography and skeleton solver (en), extracted from yang-108-form-trainer.html. Regenerate rather than edit by hand.
export function createEngine(THREE){
'use strict';
let FORM=null;
function findKey(t){ const K=FORM.keys; let lo=0,hi=K.length-1; while(lo<hi){const m=(lo+hi)>>1; if(K[m].t1>=t) hi=m; else lo=m+1;} return lo; }
const D2R=Math.PI/180;
const norm360=a=>((a%360)+360)%360;
const angDiff=(a,b)=>{let d=norm360(b-a);if(d>180)d-=360;return d;};
const dirv=h=>[Math.sin(h*D2R),-Math.cos(h*D2R)];           // compass heading -> (x,z); N = -z, E = +x
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const PTS=['North','NE','East','SE','South','SW','West','NW'];
const CLK=['12','1:30','3','4:30','6','7:30','9','10:30'];
const cIdx=y=>Math.round(norm360(y)/45)%8;
const C=y=>`${PTS[cIdx(y)]} (${CLK[cIdx(y)]})`;
const CL=y=>`${PTS[cIdx(y)]} · ${CLK[cIdx(y)]} o'clock`;
const nm=f=>f==='L'?'left':'right';
const oth=f=>f==='L'?'R':'L';
const sg=f=>f==='L'?-1:1;

/* ============ hand poses (torso frame: x right, y up, z forward; origin between the shoulders) ============
   [x, y, z, palm, shape]  palm: d down, u up, f faces forward, b faces you, i toward midline, o away from midline
   shape: p open palm, f fist, h hook */
const mir=p=>({L:[-p.R[0],p.R[1],p.R[2],p.R[3],p.R[4]],R:[-p.L[0],p.L[1],p.L[2],p.L[3],p.L[4]]});
const P={
 REST:{L:[-0.22,-0.58,0.04,'i'],R:[0.22,-0.58,0.04,'i']},
 RAISE:{L:[-0.2,-0.03,0.45,'d'],R:[0.2,-0.03,0.45,'d']},
 DRAWIN:{L:[-0.2,-0.1,0.3,'d'],R:[0.2,-0.1,0.3,'d']},
 SINK:{L:[-0.21,-0.42,0.28,'d'],R:[0.21,-0.42,0.28,'d']},
 BALL_R:{R:[0.14,-0.12,0.3,'d'],L:[0.08,-0.44,0.27,'u']},
 PENG_L:{L:[-0.02,-0.12,0.42,'b'],R:[0.24,-0.5,0.14,'d']},
 PENG_R:{R:[0.02,-0.12,0.42,'b'],L:[-0.04,-0.16,0.3,'f']},
 LU_PREP:{R:[0.06,-0.08,0.45,'d'],L:[0.0,-0.2,0.34,'u']},
 LU:{R:[-0.1,-0.28,0.32,'u'],L:[-0.3,-0.36,0.16,'d']},
 JI_LOAD:{R:[0.0,-0.14,0.28,'b'],L:[-0.03,-0.12,0.24,'f']},
 JI:{R:[0.0,-0.12,0.44,'b'],L:[0.0,-0.1,0.4,'f']},
 SPREAD:{L:[-0.16,-0.1,0.42,'d'],R:[0.16,-0.1,0.42,'d']},
 AN_BACK:{L:[-0.17,-0.24,0.22,'f'],R:[0.17,-0.24,0.22,'f']},
 AN:{L:[-0.17,-0.1,0.46,'f'],R:[0.17,-0.1,0.46,'f']},
 SWEEP_L:{L:[-0.5,-0.06,0.3,'o'],R:[-0.05,-0.08,0.42,'o']},
 FISH_R:{R:[0.38,-0.1,0.32,'d'],L:[0.12,-0.36,0.26,'u']},
 HOOK:{R:[0.32,-0.02,0.5,'d','h'],L:[0.04,-0.1,0.26,'b']},
 WHIP:{R:[0.6,0.02,-0.3,'d','h'],L:[-0.22,-0.04,0.46,'f']},
 RAISE_PREP:{R:[0.35,-0.2,0.3,'i'],L:[-0.3,-0.2,0.35,'i']},
 RAISE_HANDS:{R:[0.06,-0.06,0.44,'i'],L:[0.0,-0.2,0.26,'i']},
 SHOULDER_PREP:{R:[-0.02,-0.5,0.2,'i'],L:[-0.28,-0.32,0.08,'d']},
 SHOULDER:{R:[0.12,-0.52,0.14,'b'],L:[0.06,-0.22,0.16,'o']},
 CRANE_PREP:{R:[0.05,-0.3,0.25,'u'],L:[-0.1,-0.2,0.25,'d']},
 CRANE:{R:[0.24,0.26,0.2,'b'],L:[-0.24,-0.48,0.14,'d']},
 BRUSH_L_PREP:{R:[0.32,0.02,0.0,'u'],L:[0.06,-0.16,0.26,'d']},
 BRUSH_L:{L:[-0.3,-0.54,0.14,'d'],R:[0.04,-0.06,0.46,'f']},
 LUTE_PREP:{L:[-0.06,-0.12,0.4,'i'],R:[0.12,-0.2,0.3,'i']},
 LUTE:{L:[-0.04,0.04,0.46,'i'],R:[-0.04,-0.2,0.26,'i']},
 DEFLECT:{R:[-0.06,-0.42,0.2,'d','f'],L:[-0.18,-0.1,0.32,'d']},
 BAN:{R:[0.16,-0.22,0.4,'u','f'],L:[-0.22,-0.34,0.18,'d']},
 LAN_PREP:{R:[0.2,-0.38,0.06,'u','f'],L:[-0.08,-0.12,0.38,'i']},
 LAN:{R:[0.2,-0.38,0.06,'u','f'],L:[0.0,-0.1,0.44,'i']},
 PUNCH:{R:[0.02,-0.12,0.5,'i','f'],L:[-0.04,-0.1,0.28,'i']},
 WP1:{R:[0.03,-0.12,0.46,'u'],L:[0.0,-0.2,0.32,'u']},
 CROSS_OPEN:{L:[-0.55,0.12,0.12,'o'],R:[0.55,0.12,0.12,'o']},
 CROSS_SCOOP:{L:[-0.22,-0.52,0.3,'u'],R:[0.22,-0.52,0.3,'u']},
 CROSS:{L:[0.04,-0.1,0.3,'b'],R:[-0.04,-0.06,0.34,'b']},
 CROSS_HIGH:{L:[0.04,0.0,0.3,'b'],R:[-0.04,0.04,0.34,'b']},
 SPREAD_LOW:{L:[-0.18,-0.2,0.38,'d'],R:[0.18,-0.2,0.38,'d']},
 FUE_SWING:{R:[0.45,-0.05,0.3,'d'],L:[0.05,-0.2,0.35,'d']},
 FUE_MID:{L:[-0.3,-0.2,0.3,'d'],R:[0.0,-0.3,0.3,'d','f']},
 FUE:{L:[-0.02,0.0,0.44,'i'],R:[-0.02,-0.3,0.22,'i','f']},
 MONKEY_R_PREP:{R:[0.34,0.04,-0.06,'f'],L:[-0.06,-0.12,0.42,'u']},
 MONKEY_R:{R:[0.04,-0.08,0.46,'f'],L:[-0.24,-0.44,0.06,'u']},
 SLANT:{R:[0.42,0.1,0.32,'u'],L:[-0.3,-0.48,0.06,'d']},
 NEEDLE_PREP:{R:[0.24,0.04,0.06,'i'],L:[-0.06,-0.22,0.32,'d']},
 NEEDLE:{R:[0.04,-0.6,0.36,'i'],L:[-0.22,-0.44,0.12,'d']},
 FAN_PREP:{R:[0.06,-0.08,0.38,'i'],L:[0.0,-0.12,0.32,'f']},
 FAN:{R:[0.26,0.2,0.1,'o'],L:[-0.26,-0.06,0.44,'f']},
 PIE_PREP:{R:[-0.08,-0.34,0.18,'d','f'],L:[-0.18,0.2,0.24,'o']},
 PIE_MID:{R:[0.1,0.05,0.3,'b','f'],L:[-0.14,0.12,0.26,'o']},
 PIE:{R:[0.08,-0.06,0.46,'u','f'],L:[-0.02,-0.16,0.3,'f']},
 TONGUE:{R:[0.06,-0.04,0.5,'u'],L:[-0.02,-0.16,0.3,'f']},
 PIE_PUSH:{R:[0.2,-0.38,0.06,'u','f'],L:[-0.04,-0.08,0.46,'f']},
 TONGUE_PUSH:{R:[0.2,-0.38,0.06,'u'],L:[-0.04,-0.08,0.46,'f']},
 HIGHPAT_PREP:{R:[0.3,0.06,0.04,'f'],L:[-0.08,-0.06,0.42,'u']},
 HIGH_PAT:{R:[0.04,0.04,0.46,'f'],L:[-0.06,-0.32,0.22,'u']},
 SEP_PREP:{L:[0.02,-0.04,0.42,'u'],R:[0.0,-0.1,0.38,'u']},
 SEP_CIRCLE:{L:[-0.4,-0.22,0.28,'o'],R:[0.4,-0.22,0.28,'o']},
 SEP_R:{R:[0.32,0.06,0.42,'f'],L:[-0.52,0.06,0.06,'o']},
 TIGER_PREP_L:{R:[0.3,-0.3,0.25,'d'],L:[0.05,-0.3,0.35,'d']},
 TIGER_L:{L:[-0.14,0.2,0.22,'f','f'],R:[0.0,-0.26,0.32,'b','f']},
 BOX_PREP:{L:[-0.16,-0.44,0.38,'u'],R:[0.16,-0.44,0.38,'u']},
 BOX:{L:[-0.2,0.04,0.42,'f','f'],R:[0.2,0.04,0.42,'f','f']},
 PUNCH_DOWN:{R:[0.02,-0.56,0.42,'i','f'],L:[-0.3,-0.5,0.12,'d']},
 PUNCH_LOW:{R:[0.02,-0.4,0.48,'i','f'],L:[-0.3,-0.5,0.12,'d']},
 MANE_R:{R:[0.2,0.04,0.46,'u'],L:[-0.26,-0.48,0.1,'d']},
 SHUTTLE_L:{L:[-0.04,0.26,0.26,'f'],R:[0.08,-0.1,0.46,'f']},
 CLOUD_R:{R:[0.06,-0.04,0.32,'b'],L:[-0.04,-0.44,0.28,'d']},
 SNAKE_PREP:{R:[0.6,0.04,-0.24,'d','h'],L:[0.06,-0.12,0.28,'i']},
 SNAKE:{R:[0.6,0.04,-0.24,'d','h'],L:[-0.14,-0.58,0.42,'i']},
 GOLDEN_PREP:{R:[0.24,-0.5,-0.04,'d','h'],L:[-0.06,-0.2,0.42,'i']},
 GOLDEN_L:{R:[0.14,0.12,0.34,'i'],L:[-0.24,-0.48,0.08,'d']},
 STARS_PREP:{L:[-0.04,-0.1,0.4,'i','f'],R:[0.2,-0.38,0.1,'u','f']},
 STARS:{L:[0.02,-0.08,0.38,'i','f'],R:[-0.02,-0.04,0.42,'i','f']},
 RIDE_PREP:{L:[-0.1,-0.2,0.3,'d'],R:[0.1,-0.2,0.3,'d']},
 RIDE:{R:[0.3,0.2,0.18,'o'],L:[-0.34,-0.44,-0.04,'d','h']},
 SWING_R:{R:[0.45,0.0,0.2,'d'],L:[0.1,-0.02,0.4,'d']},
 LOTUS:{L:[-0.42,0.0,0.26,'d'],R:[-0.12,0.0,0.42,'d']},
 LOTUS_SLAP:{L:[0.0,-0.02,0.44,'d'],R:[0.3,-0.02,0.34,'d']},
 BEND_BOW:{R:[0.3,0.16,0.18,'f','f'],L:[-0.06,-0.06,0.46,'f','f']},
 PIERCE_PREP:{R:[0.02,-0.18,0.38,'d'],L:[-0.06,-0.3,0.22,'u']},
 PIERCE:{L:[-0.02,0.0,0.5,'u'],R:[0.0,-0.22,0.24,'d']},
 CROSS_PUSH:{L:[-0.02,-0.14,0.34,'d'],R:[0.04,-0.16,0.36,'d']}
};
P.BALL_L=mir(P.BALL_R); P.BRUSH_R_PREP=mir(P.BRUSH_L_PREP); P.BRUSH_R=mir(P.BRUSH_L);

/* ============ fundamentals drills (Jibengong) for the course ============ */
Object.assign(P,{
 WUJI:{L:[-0.25,-0.56,0.06,'i'],R:[0.25,-0.56,0.06,'i']},
 HIPS:{L:[-0.19,-0.43,0.06,'b'],R:[0.19,-0.43,0.06,'b']},
 BELLY:{L:[-0.05,-0.42,0.15,'b'],R:[0.05,-0.39,0.16,'b']},
 OPEN:{L:[-0.44,-0.12,0.26,'f'],R:[0.44,-0.12,0.26,'f']},
 CLOSE:{L:[-0.09,-0.12,0.32,'i'],R:[0.09,-0.12,0.32,'i']},
 LOOSE_R:{R:[0.32,-0.46,-0.12,'b'],L:[0.12,-0.4,0.24,'b']},
 BAL:{L:[-0.32,-0.36,0.14,'d'],R:[0.32,-0.36,0.14,'d']}
});
P.LOOSE_L=mir(P.LOOSE_R);
// Each drill: text the course shows + run(a) that animates it with the same builder as the form.
// Every drill ends back in the start stance so "loop" repeats cleanly.
const DRILLS={
 wuji:{en:'Wuji standing',zh:'無極樁',py:'Wújí zhuāng',dose:'3–8 minutes, still',read:'Jibengong · Postural Requirements, lessons 3–12',
  purpose:'The posture of equilibrium. Everything in tai chi starts from this alignment.',
  pose:[['Feet','Parallel, hip-width apart. Weight spread over the heel and the big-toe and little-toe mounds.'],['Knees','Soft and unlocked, pointing over the 2nd toe. Never pushed past the toes.'],['Pelvis','Tailbone drops gently; the lower back lengthens. Level, not hard-tucked.'],['Spine','Long and upright, like a string of pearls hanging from the crown.'],['Shoulders and arms','Shoulders heavy, elbows heavy, a little space under each armpit.'],['Head','Crown lifted, chin slightly in, eyes looking softly ahead.'],['Breath','Natural, through the nose. Never forced or held.']],
  mistakes:['Locking the knees straight.','Arching the lower back or sticking the chest out.','Leaning back onto the heels.'],
  safety:['Feeling light-headed? Sit down and breathe normally.','Start with 2–3 minutes and add one minute a week.'],
  run:a=>{const k=a.key;
   k({d:3,cue:'Feet parallel and hip-width apart; the weight spreads over the whole sole',hands:'REST',wL:.5,sink:0});
   k({d:3,cue:'Soften the knees so they point over the 2nd toe, never past the toes',sink:.03});
   k({d:3,cue:'Let the tailbone drop and the lower back lengthen; the pelvis sits level',sink:.035});
   k({d:3,cue:'Lift the crown as if hanging from a thread; chin slightly in; shoulders and elbows heavy',sink:.035});
   k({d:3,cue:'The arms hang with a little space under the armpits, as if holding a small egg there',hands:'WUJI'});
   k({d:5,cue:'Breathe naturally and stay still. Hold for the time set in your session',sink:.035});
   k({d:2,cue:'Return slowly to normal standing',hands:'REST',sink:0});
  }},
 breath:{en:'Awakening the breath',zh:'開合呼吸',py:'Kāi hé hūxī',dose:'6–10 slow rounds',read:'Jibengong · Breathing, lessons 1–8; Preparation Training, lesson 3',
  purpose:'Links the breath to simple opening and closing of the arms. Inhale to open or rise, exhale to close or sink.',
  pose:[['Feet','Shoulder-width, parallel, weight 50/50.'],['Knees','Soft. They bend a little more on each out-breath, staying over the toes.'],['Arms','Rise only to shoulder height. Wrists soft, fingers relaxed.'],['Shoulders','Stay down as the arms rise. No shrugging.'],['Breath','Slow and natural through the nose. Let the movement follow the breath, not the other way round.']],
  mistakes:['Holding the breath at the top.','Lifting the shoulders with the arms.','Breathing faster than is comfortable to match the arms.'],
  safety:['If you feel dizzy, stop and breathe normally.','A shoulder that pinches: raise the arms only to chest height.'],
  run:a=>{const k=a.key;
   k({d:1.6,cue:'Shift into the right leg',wL:0,hands:'REST'});
   k({d:1.6,cue:'Place the left foot shoulder-width to the left, toes forward',step:{f:'L',h:0,fwd:0,side:-0.3,yaw:0,c:'flat'}});
   k({d:1.6,cue:'Centre the weight 50/50',wL:.5});
   for(let i=0;i<2;i++){
    k({d:3.2,cue:'Inhale: the arms float forward and up to shoulder height, palms down',hands:'RAISE',sink:.01});
    k({d:3.4,cue:'Exhale: the palms press down to hip height as the knees soften',hands:'SINK',sink:.045});
   }
   for(let i=0;i<2;i++){
    k({d:1.8,cue:'Bring the palms in front of the chest, facing each other',hands:'CLOSE',sink:.02});
    k({d:3.2,cue:'Inhale: open the arms to the sides at chest height; the chest widens',hands:'OPEN',sink:.015});
    k({d:3.4,cue:'Exhale: close the palms toward each other and sink a little',hands:'CLOSE',sink:.045});
   }
   k({d:2.2,cue:'Lower the hands to the sides',hands:'REST',sink:0});
   a.home();
  }},
 rock:{en:'Feeling the weight',zh:'感重',py:'Gǎn zhòng',dose:'8–12 slow shifts',read:'Jibengong · Using the Legs, lessons 5–7',
  purpose:'Feel the body\'s mass move through the feet from one leg to the other, without the head or the hips leading.',
  pose:[['Feet','Shoulder-width or a little wider, parallel. The whole sole stays on the floor.'],['Knees','Stay over the toes. The loaded knee does not collapse inward.'],['Pelvis','Moves level, side to side, like a tray. No hip sticking out.'],['Spine','Upright the whole time; the head travels with the pelvis.'],['Attention','Feel the pressure grow under one foot as it empties from the other.']],
  mistakes:['Leaning the upper body sideways instead of moving the whole body.','Pushing the hip out to the side.'],
  safety:['Keep the range small at first: 30/70 is enough.'],
  run:a=>{const k=a.key;
   k({d:1.6,cue:'Shift into the right leg',wL:0,hands:'REST'});
   k({d:1.6,cue:'Place the left foot a little wider than shoulder-width',step:{f:'L',h:0,fwd:0,side:-0.34,yaw:0,c:'flat'},hands:'WUJI'});
   k({d:1.6,cue:'Centre the weight 50/50 and sink a little',wL:.5,sink:.04});
   for(let i=0;i<2;i++){
    k({d:3,cue:'Slowly move the weight into the left foot (70%). The pelvis travels level; the head stays upright',wL:.72});
    k({d:3,cue:'Pass through the middle and on into the right foot (70%)',wL:.28});
   }
   k({d:2.2,cue:'Return to the middle',wL:.5,sink:0});
   a.home();
  }},
 shift:{en:'Bow-stance weight shift',zh:'弓步移重',py:'Gōngbù yí zhòng',dose:'5 shifts each side',read:'Jibengong · Using the Legs, lessons 10–12 and 29',
  purpose:'The forward and backward rolling that powers almost every movement of the form.',
  pose:[['Feet','Front foot points straight ahead; rear foot turned out about 45°. Heels shoulder-width apart, never on one line.'],['Front knee','Over the 2nd–3rd toe at 70%. Never past the toes.'],['Rear knee','Points the same way as the rear toes.'],['Hips (kua)','Fold at the hip crease to sit back; open it to roll forward.'],['Spine','Vertical throughout. The whole body moves, not just the hips.']],
  mistakes:['Leaning forward as the weight comes forward.','The front knee shooting past the toes.','Stepping on a tightrope line.'],
  safety:['A shorter stance is always correct if the knees complain.','Turn the rear foot only when it is empty.'],
  run:a=>{const k=a.key;
   for(const s of ['L','R']){
    a.bowTo(s,0,{prep:'WUJI',hands:'WUJI',rollCue:'Roll forward to 70% on the front leg; the front knee stays behind the toes',sink:.03});
    for(let i=0;i<2;i++){
     k({d:2.6,cue:'Sit back to 70% on the rear leg by folding at the hip crease; the spine stays vertical',wf:[s,.3]});
     k({d:2.6,cue:'Roll forward again to 70% on the front leg',wf:[s,.7]});
    }
    a.home();
   }
  }},
 kua:{en:'Kua turning',zh:'轉胯',py:'Zhuǎn kuà',dose:'6–10 turns each way',read:'Jibengong · Using the Legs, lessons 21–26; Preparation Training, lesson 6',
  purpose:'Turn the pelvis from the hip joints (the kua) so the knees never have to twist.',
  pose:[['Feet','About twice shoulder-width, parallel, weight 50/50.'],['Knees','Almost straight but not locked. They stay pointing over the toes while the pelvis turns.'],['Hands','Resting on the hip creases so you can feel them fold and open.'],['Pelvis','Turns about 45° each way, level.'],['Spine','Upright; the chest follows the pelvis.']],
  mistakes:['The knees swinging in and out with the turn.','Turning from the waist only, leaving the hips square.'],
  safety:['Stay within a comfortable range; it grows by itself.'],
  run:a=>{const k=a.key;
   k({d:1.6,cue:'Shift into the right leg',wL:0,hands:'HIPS'});
   k({d:1.8,cue:'Step the left foot out to about twice shoulder-width, feet parallel',step:{f:'L',h:0,fwd:0,side:-0.48,yaw:0,c:'flat'}});
   k({d:1.6,cue:'Centre the weight; hands rest on the hip creases',wL:.5,sink:.03});
   for(let i=0;i<2;i++){
    k({d:2.6,cue:'Turn the pelvis about 45° to the left from the hip joints; the knees stay over the toes',yaw:315});
    k({d:2,cue:'Return to the centre',yaw:0});
    k({d:2.6,cue:'Turn about 45° to the right',yaw:45});
    k({d:2,cue:'Return to the centre',yaw:0});
   }
   k({d:1.4,cue:'Relax the hands',hands:'REST',sink:0});
   a.home();
  }},
 stances:{en:'The five basic stances',zh:'五種步型',py:'Wǔ zhǒng bùxíng',dose:'Hold each 30–60 seconds',read:'Jibengong · Using the Legs, lessons 27–32',
  purpose:'Horse, bow, 40–60, empty and one-leg (cockerel) stances: the five shapes every posture in the form is built on.',
  pose:[['Horse stance','Feet parallel about 1.5 shoulder-widths, weight 50/50, knees over the toes. Keep it high.'],['Bow stance','70% front, front knee behind the toes, rear foot turned out 45°.'],['40–60 stance','Like a bow stance but sitting back: 60% on the rear leg.'],['Empty stance','100% on the back leg; the front heel or ball just touches the floor.'],['Cockerel (one leg)','Standing knee soft; the other knee lifts only as high as you can hold steadily.'],['Spine','Vertical in every stance.']],
  mistakes:['Going too low too soon.','A locked standing knee in the one-leg stance.'],
  safety:['Hold a chair back for the one-leg stance.','Stop a hold if the thighs start to shake hard.'],
  run:a=>{const k=a.key;
   k({d:1.4,cue:'Shift into the right leg',wL:0,hands:'WUJI'});
   k({d:1.8,cue:'Horse stance: step the left foot out to about 1.5 shoulder-widths',step:{f:'L',h:0,fwd:0,side:-0.42,yaw:0,c:'flat'}});
   k({d:3.5,cue:'Horse stance: weight 50/50, knees over the toes, spine upright. Hold',wL:.5,sink:.06});
   k({d:1.6,cue:'Rise a little',sink:.02});
   a.home();
   a.bowTo('L',0,{prep:'WUJI',hands:'WUJI',sink:.03,rollCue:'Bow stance: 70% on the front leg, rear foot 45° out. Hold'});
   k({d:3,cue:'40–60 stance: sit back until 60% is on the rear leg. Hold',wf:['L',.4]});
   k({d:2,cue:'Sit fully onto the rear (right) leg',wf:['L',0]});
   k({d:1.8,cue:'Empty stance: draw the left foot in so only its heel touches. Hold',step:{f:'L',rel:'R',h:0,fwd:.28,side:-.12,yaw:0,c:'heel'},sink:.05});
   k({d:2.4,cue:'Cockerel: rise on the soft right leg and lift the left knee only as high as you can hold',air:{f:'L',rel:'R',h:0,fwd:.2,side:-.12,y:.16+.2*a.KH},hands:'BAL',sink:.02});
   k({d:2.6,cue:'Hold, breathing naturally',sink:.02});
   a.home();
  }},
 tramline:{en:'Tramline steps',zh:'進退步',py:'Jìn tuì bù',dose:'6–10 steps each side',read:'Jibengong · Using the Legs, lessons 33–36',
  purpose:'Step forward with the feet on two separate "tram lines", heel first, before any weight moves.',
  pose:[['Stepping foot','Placed first, completely empty, heel touching. Weight follows only after it is placed.'],['Width','Heels stay shoulder-width apart, on two parallel lines.'],['Standing knee','Soft and steady over its toes while the other foot travels.'],['Head','Stays at the same height; no bobbing up and down.'],['Rear foot','Turns out 45° only while it is empty.']],
  mistakes:['Falling onto the front foot.','Stepping onto one line, which twists the knees.'],
  safety:['Shorten the step if you feel unstable.'],
  run:a=>{
   for(const s of ['L','R']){
    a.bowTo(s,0,{prep:'HIPS',hands:'HIPS',sink:.03,stepCue:`Step the ${s==='L'?'left':'right'} heel forward on its own line, completely empty`,rollCue:'Roll the weight forward to 70%. The head stays level'});
    a.key({d:2.2,cue:'Sit back fully onto the rear leg',wf:[s,0]});
    a.home();
   }
  }},
 emptystep:{en:'Empty steps',zh:'虛步',py:'Xū bù',dose:'5 forward and 5 back each side',read:'Jibengong · Using the Legs, lessons 37–38 and 40',
  purpose:'Advancing and retreating in an empty stance: total control of a weightless foot.',
  pose:[['Standing leg','Carries 100% of the weight; knee soft and over its toes.'],['Empty foot','Touches down heel first going forward, toes first going back, with no weight.'],['Pelvis','Level. Don\'t hitch the hip to lift the foot.'],['Spine','Upright; the head stays at one height.']],
  mistakes:['Putting weight on the foot as it touches.','Leaning toward the moving foot.'],
  safety:['Keep fingertips on a wall at first.'],
  run:a=>{const k=a.key;
   for(const s of ['L','R']){const o=s==='L'?'R':'L', sd=s==='L'?-1:1;
    k({d:1.8,cue:`Sink onto the ${o==='L'?'left':'right'} leg; it carries all the weight`,wf:[o,1],hands:'HIPS',sink:.05});
    k({d:2.2,cue:'Advance: place the empty heel forward, no weight on it',step:{f:s,rel:o,h:0,fwd:.3,side:sd*.14,yaw:0,c:'heel'}});
    k({d:1.6,cue:'Hold the empty stance for a breath',sink:.05});
    k({d:2.2,cue:'Retreat: lift the foot and place it behind, toes first, still empty',step:{f:s,rel:o,h:0,fwd:-.3,side:sd*.14,yaw:0,c:'toe'}});
    k({d:1.6,cue:'Hold, then bring the foot home',sink:.05});
    a.home();
   }
  }},
 sidestep:{en:'Sideways steps',zh:'側行步',py:'Cè xíng bù',dose:'4 steps each way',read:'Jibengong · Using the Legs, lesson 39; Long Form, month 12 (Cloud Hands)',
  purpose:'The sideways footwork of Cloud Hands: lift and place, never drag.',
  pose:[['Feet','Stay parallel, toes forward, the whole time.'],['Stepping foot','Lifted cleanly and placed toes first, then the heel. No weight until it is placed.'],['Knees','Over the toes as the weight moves sideways.'],['Head','Level; the waist and pelvis move as one block.']],
  mistakes:['Dragging the foot.','Feet turning out like a duck.'],
  safety:['Narrow steps are fine; widen them over the weeks.'],
  run:a=>{const k=a.key;
   const step=(f,rel,side,cue)=>k({d:2,cue,step:{f,rel,h:0,fwd:0,side,yaw:0,c:'flat'}});
   k({d:1.4,cue:'Shift into the right leg',wL:0,hands:'SINK',sink:.04});
   step('L','R',-0.36,'Step the left foot out to the side, toes first');
   k({d:2.2,cue:'Shift the weight across into the left leg',wL:1});
   step('R','L',0.2,'Bring the right foot in, parallel, a little narrower than shoulder-width');
   k({d:2.2,cue:'Shift into the right leg',wL:0});
   step('L','R',-0.36,'Step out to the left again');
   k({d:2.2,cue:'Shift into the left leg',wL:1});
   step('R','L',0.36,'Now go back the other way: step the right foot out to the right');
   k({d:2.2,cue:'Shift into the right leg',wL:0});
   step('L','R',-0.2,'Bring the left foot in');
   k({d:2.2,cue:'Shift into the left leg',wL:1});
   step('R','L',0.36,'Step the right foot out again');
   k({d:2,cue:'Centre the weight',wL:.5,hands:'REST',sink:0});
   a.home();
  }},
 swing:{en:'Round body swing',zh:'甩手',py:'Shuǎi shǒu',dose:'1–2 minutes',read:'Jibengong · Softening Training, lessons 5–9',
  purpose:'Softening: the legs and kua turn the body and the arms swing like empty sleeves.',
  pose:[['Feet','Shoulder-width or a little wider, parallel and fixed.'],['Knees','Soft; they stay pointing forward while the hips turn.'],['Waist and kua','Turn the body left and right from the hips.'],['Arms','Completely relaxed, swung by the turn. Never thrown by the shoulders.'],['Head','Turns with the body; eyes level.']],
  mistakes:['Swinging the arms with muscle.','The knees twisting with the turn.'],
  safety:['Keep the turn small if the lower back or knees complain.'],
  run:a=>{const k=a.key;
   k({d:1.4,cue:'Shift into the right leg',wL:0,hands:'REST'});
   k({d:1.6,cue:'Place the left foot a little wider than shoulder-width',step:{f:'L',h:0,fwd:0,side:-0.36,yaw:0,c:'flat'}});
   k({d:1.4,cue:'Centre the weight and soften the knees',wL:.5,sink:.04});
   for(let i=0;i<3;i++){
    k({d:1.6,cue:'Turn the body to the left; the arms swing loosely after it',yaw:300,hands:'LOOSE_L',wL:.56});
    k({d:1.6,cue:'Turn to the right; the arms are carried, never thrown',yaw:60,hands:'LOOSE_R',wL:.44});
   }
   k({d:1.8,cue:'Let the swing settle to stillness',yaw:0,hands:'REST',wL:.5,sink:0});
   a.home();
  }},
 openclose:{en:'Open and close',zh:'開合',py:'Kāi hé',dose:'8 slow rounds',read:'Jibengong · Using the Body, lessons 7–10; Using the Arms, lesson 5',
  purpose:'The whole body opens and closes as one: the chest, the back and the arms together.',
  pose:[['Feet','Shoulder-width, weight 50/50.'],['Open','Inhale. The arms widen, the chest opens gently, the shoulder blades draw slightly together.'],['Close','Exhale. The palms come toward each other, the back widens and rounds slightly, the knees soften.'],['Elbows','Always a little bent and heavy.']],
  mistakes:['Moving only the arms.','Puffing the chest or arching the back to open.'],
  safety:['Range stays comfortable; no forcing at either end.'],
  run:a=>{const k=a.key;
   k({d:1.4,cue:'Shift into the right leg',wL:0,hands:'REST'});
   k({d:1.6,cue:'Place the left foot shoulder-width to the left',step:{f:'L',h:0,fwd:0,side:-0.3,yaw:0,c:'flat'}});
   k({d:1.8,cue:'Raise the hands in front of the chest, palms facing',wL:.5,hands:'CLOSE',sink:.03});
   for(let i=0;i<3;i++){
    k({d:3,cue:'Open: inhale as the arms and chest widen together',hands:'OPEN',sink:.015});
    k({d:3,cue:'Close: exhale as the palms draw in, the back widens and the knees soften',hands:'CLOSE',sink:.045});
   }
   k({d:2,cue:'Lower the hands',hands:'REST',sink:0});
   a.home();
  }},
 ball:{en:'Holding the ball and Ward-off',zh:'抱球 · 掤',py:'Bào qiú · Péng',dose:'4 each side',read:'Long Form, month 2 (Rolling the arms and Holding the ball; Ward Off Left and Right)',
  purpose:'The arm shape and the rounded strength (peng) that open Grasp the Sparrow\'s Tail.',
  pose:[['Holding the ball','One forearm at chest height, palm down; the other hand at belly height, palm up, as if holding a large ball.'],['Peng arm','Forearm rounded in front of the chest, palm facing you, elbow lower than the wrist.'],['Other hand','Presses down beside the hip, palm down.'],['Stance','Bow stance at 70%, front knee behind the toes.'],['Shoulders','Down. The roundness comes from the back, not from lifting the arm.']],
  mistakes:['Elbow higher than the wrist in ward-off.','Squeezing the ball flat; keep space between the hands.'],
  safety:['The rear foot turns out only while it is empty.'],
  run:a=>{const k=a.key;
   k({d:1.6,cue:'Shift into the right leg; turn slightly right and hold the ball, right hand on top',wL:0,yaw:30,hands:'BALL_R',sink:.02});
   a.bowTo('L',0,{prep:'BALL_R',prepYaw:30,stepCue:'Step the left heel forward, heels shoulder-width apart',hands:'PENG_L',rollCue:'Ward-off left: roll forward to 70%; the left forearm rounds out at chest height, the right palm presses down by the hip',sink:.03});
   k({d:2.2,cue:'Sit back and let the arms soften',wf:['L',.3],hands:'WUJI'});
   a.home();
   k({d:1.6,cue:'Shift into the left leg; turn slightly left and hold the ball, left hand on top',wL:1,yaw:330,hands:'BALL_L',sink:.02});
   a.bowTo('R',0,{prep:'BALL_L',prepYaw:330,hands:'PENG_R',rollCue:'Ward-off right: roll forward to 70%; the right forearm rounds out, the left palm follows near the right wrist',sink:.03});
   k({d:2.2,cue:'Sit back and let the arms soften',wf:['R',.3],hands:'WUJI'});
   a.home();
  }},
 kneelift:{en:'Knee-lift balance',zh:'提膝獨立',py:'Tí xī dú lì',dose:'3 holds each side, 2 breaths each',read:'Jibengong · Using the Legs, lesson 32; Long Form, month 13',
  purpose:'Builds the single-leg balance for the kicks, Golden Cock and Sweep Lotus.',
  pose:[['Standing leg','Knee soft, never locked, over its toes. Weight through the whole foot.'],['Lifted knee','Only as high as you can hold steadily; hip height is the eventual goal.'],['Pelvis','Level. Don\'t hitch the hip up.'],['Spine','Upright, crown lifted; eyes on a fixed point ahead.'],['Hands','Out to the sides for balance, or fingertips on a chair back.']],
  mistakes:['Leaning back to lift the knee higher.','Gripping the floor with the toes.'],
  safety:['Always practise beside a wall or chair back.','Put the foot down the moment you wobble.'],
  run:a=>{const k=a.key;
   for(const s of ['L','R']){const o=s==='L'?'R':'L', sd=s==='L'?-1:1;
    k({d:1.8,cue:`Shift fully onto the ${o==='L'?'left':'right'} leg, knee soft`,wf:[o,1],hands:'BAL',sink:.04});
    k({d:2.4,cue:'Lift the other knee slowly to a height you can hold',air:{f:s,rel:o,h:0,fwd:.2,side:sd*.12,y:.18+.22*a.KH},sink:.02});
    k({d:3,cue:'Hold for two breaths, eyes on a fixed point',sink:.02});
    a.home();
   }
  }},
 seal:{en:'Sealing in the practice',zh:'收功',py:'Shōu gōng',dose:'1–3 minutes',read:'Preparation Training, lesson 17 (Cool Down: Sealing in the Practices)',
  purpose:'Closes every session: let the body settle before you walk away.',
  pose:[['Stance','Wuji: feet hip-width, knees soft, crown lifted.'],['Hands','Palms resting over the lower belly, one over the other.'],['Breath','Slow and natural, 5–10 breaths. Feel the belly move under the hands.'],['Finish','Lower the hands, pat lightly down the arms and legs, walk for a minute.']],
  mistakes:['Rushing straight off after the form.'],
  safety:['Sit down if you feel light-headed.'],
  run:a=>{const k=a.key;
   k({d:2.4,cue:'Stand in Wuji; bring both palms to rest over the lower belly',hands:'BELLY',sink:.02});
   for(let i=0;i<2;i++){
    k({d:3,cue:'Breathe in slowly; feel the belly fill under the hands',sink:.015});
    k({d:3.4,cue:'Breathe out and let everything settle downward',sink:.03});
   }
   k({d:2.4,cue:'Lower the hands to the sides. Lightly pat down the arms and legs, then walk for a minute',hands:'REST',sink:0});
  }}
};

P.MONKEY_L_PREP=mir(P.MONKEY_R_PREP); P.MONKEY_L=mir(P.MONKEY_R); P.SEP_L=mir(P.SEP_R);
P.TIGER_PREP_R=mir(P.TIGER_PREP_L); P.TIGER_R=mir(P.TIGER_L); P.MANE_L=mir(P.MANE_R);
P.SHUTTLE_R=mir(P.SHUTTLE_L); P.CLOUD_L=mir(P.CLOUD_R); P.GOLDEN_R=mir(P.GOLDEN_L);
P.GOLDEN_MID={L:[-0.2,-0.3,0.3,'d'],R:[0.2,-0.3,0.3,'d']};

/* ============ the 108 movements (Quiet Tiger order, Masich refs, facing notes from your matrix) ============ */
// [n, English, Chinese, Pinyin, Masich ref, family, builder, args, your document's facing note]
const DEF=[
[1,'Beginning Tai Chi','太極拳起式','Taiji Qishi','opening (unnumbered)','open','commence',[],'Faces N, sweeps N to W at end'],
[2,"Grasp Sparrow's Tail",'攬雀尾','Lan Que Wei','#1–5','gspt','gsptFull',[90],'Turns W to E, sinks N, turns E (Roll-back E to N, Press/Push E)'],
[3,'Single Whip','單鞭','Dan Bian','#6','whip','singleWhip',[270],'Sweeps E to W, carries right W to NE, turns N to NW'],
[4,'Raise Hands','提手上式','Ti Shou Shang Shi','#7','raise','raiseFromWhip',[],'Turns from NW to square North'],
[5,'Shoulder Strike','靠','Kao','#7–8','shoulder','shoulder',[],'Rolls N to W while driving shoulder North'],
[6,'White Crane Spreads its Wings','白鶴亮翅','Bai He Liang Chi','#8','crane','crane',[],'Faces W, turning W to SW at completion'],
[7,'Brush Left Knee','左摟膝拗步','Zuo Lou Xi Ao Bu','#9','brush','brush',['L',270],'Coils W to N, rotates N to W'],
[8,'Play Lute','手揮琵琶','Shou Hui Pi Pa','#10','lute','lute',[270],'Upright torso facing West'],
[9,'Brush Left Knee','左摟膝拗步','Zuo Lou Xi Ao Bu','#11','brush','brush',['L',270],'Coils W to N, rotates N to W'],
[10,'Brush Right Knee','右摟膝拗步','You Lou Xi Ao Bu','#12','brush','brush',['R',270],'Coils W to S, rotates S to W'],
[11,'Brush Left Knee','左摟膝拗步','Zuo Lou Xi Ao Bu','#13','brush','brush',['L',270],'Coils W to N, rotates N to W'],
[12,'Play Lute','手揮琵琶','Shou Hui Pi Pa','#14','lute','lute',[270],'Upright torso facing West'],
[13,'Brush Left Knee','左摟膝拗步','Zuo Lou Xi Ao Bu','#15','brush','brush',['L',270],'Coils W to N, rotates N to W'],
[14,'Deflect, Parry and Punch','進步搬攔捶','Jin Bu Ban Lan Chui','#16','dpp','dpp',[270],'Turns W to S, sweeps S to W to N, rotates N to W'],
[15,'Withdraw and Push','如封似閉','Ru Feng Si Bi','#17','wp','withdrawPush',[270],'Rotates W to NW, drives NW to W'],
[16,'Apparent Closing / Cross Hands','十字手','Shi Zi Shou','#18','cross','crossHands',[],'Turns W to N; rises vertically facing North'],
[17,'Embrace Tiger, Return to Mountain','抱虎歸山','Bao Hu Gui Shan','unnumbered banner','embrace','embraceTiger',[],'Turns N to E to SE'],
[18,"Grasp Sparrow's Tail",'攬雀尾','Lan Que Wei','#19–20','gspt','gsptDiag',[135],'Rotates SE to E, squares SE'],
[19,'Single Whip (diagonal)','單鞭','Dan Bian','to #21','whip','singleWhip',[315],'Sweeps SE to NE to SE, whips E to N, sweeps E to S'],
[20,'Fist Under Elbow','肘底看捶','Zhou Di Kan Chui','#21','fue','fistUnderElbow',[],'Turns S to W; rises facing West'],
[21,'Step Back Like a Monkey (right)','倒攆猴右','Dao Nian Hou','#22','monkey','monkey',['L'],'Faces W; front toes pivot inward 45°'],
[22,'Step Back Like a Monkey (left)','倒攆猴左','Dao Nian Hou','#23','monkey','monkey',['R'],'Faces W; waist rotates smoothly'],
[23,'Step Back Like a Monkey (right)','倒攆猴右','Dao Nian Hou','#24–26','monkey','monkey',['L'],'Faces W, sweeps right W to N'],
[24,'Slanting Flight','斜飛式','Xie Fei Shi','#27','slant','slantFlying',[],'Turns N to W, rotates W to N issuing NE'],
[25,'Raise Hands','提手上式','Ti Shou Shang Shi','#28','raise','raiseFromSlant',[],'Faces North'],
[26,'Shoulder Strike','靠','Kao','#28–29','shoulder','shoulder',[],'Turns N to W while driving shoulder North'],
[27,'White Crane Spreads its Wings','白鶴亮翅','Bai He Liang Chi','#29','crane','crane',[],'Faces W, turning W to SW'],
[28,'Brush Left Knee','左摟膝拗步','Zuo Lou Xi Ao Bu','#30','brush','brush',['L',270],'Coils W to N, rotates N to W'],
[29,'Needle at Sea Bottom','海底針','Hai Di Zhen','#31','needle','needle',[270],'Faces W without collapsing spine'],
[30,'Spread Arms Like a Fan','扇通背','Shan Tong Bei','#32','fan','fan',[270],'Turns right to N, pushes NW, sweeps N to E'],
[31,'Turn and Strike with Closed Fist','轉身撇身捶','Zhuan Shen Pie Shen Chui','#33','pie','pie',[90,false],'Turns E to N, pivots N to E'],
[32,'Deflect, Parry and Punch','進步搬攔捶','Jin Bu Ban Lan Chui','#34','dpp','dpp',[90],'Turns E to N, N to E to S, rotates S to E'],
[33,"Grasp Sparrow's Tail",'攬雀尾','Lan Que Wei','#35–36','gspt','gsptFromLeft',[90],'Turns E to S to E to NE, squares E'],
[34,'Single Whip','單鞭','Dan Bian','#37','whip','singleWhip',[270],'Sweeps E to W to NE, turns N to NW'],
[35,'Cloud Hands (two)','雲手','Yun Shou','#38','cloud','cloudTwo',[],'Oscillates NW to NE and NE to NW'],
[36,'Cloud Hands (final left)','雲手','Yun Shou','#38 cont.','cloud','cloudFinal',[],'Rotates NE to NW'],
[37,'Single Whip','單鞭','Dan Bian','#39','whip','whipFromCloud',[270],'Turns NW to NE, turns N to NW'],
[38,'High Pat on Horse','高探馬','Gao Tan Ma','#40','highpat','highPat',[270],'Turns NW to West'],
[39,'Separate Right Foot','右分腳','You Fen Jiao','#41','sepfoot','sepRight',[],'Upright balance facing West'],
[40,'Separate Left Foot','左分腳','Zuo Fen Jiao','#42','sepfoot','sepLeft',[],'Faces W, pivots left W to S without lowering kicking foot'],
[41,'Turn and Left Heel Kick','轉身左登腳','Zhuan Shen Zuo Deng Jiao','#43','heelkick','turnLeftHeel',[],'Faces S to SE; turns SE to S at peak of kick'],
[42,'Brush Left Knee','左摟膝拗步','Zuo Lou Xi Ao Bu','#44','brush','brush',['L',90],'Faces S, rotates S to E'],
[43,'Brush Right Knee','右摟膝拗步','You Lou Xi Ao Bu','#45','brush','brush',['R',90],'Coils E to N, rotates N to E'],
[44,'Punch Downward','進步栽捶','Jin Bu Zai Chui','#46','punchdown','brush',['L',90,'PUNCH_DOWN'],'Coils E to S, rotates S to SE, sweeps SE to SW'],
[45,'Turn and Strike with Open Fist','轉身撇身捶','Zhuan Shen Pie Shen Chui','#47','pie','pie',[270,false],'Turns SW to S, pivots S to W'],
[46,'Deflect, Parry and Punch','進步搬攔捶','Jin Bu Ban Lan Chui','#48','dpp','dpp',[270],'Turns W to S, sweeps S to W to N, rotates N to W'],
[47,'Right Heel Kick','右踢腳','You Ti Jiao','#49','heelkick','kickWrap',['R',270,270,'heel'],'Faces SW, turns SW to S, rolls back S to SW'],
[48,'Punch Tiger Left','左打虎','Zuo Da Hu','#50','tiger','tigerLeft',[],'Turns SW to S, strikes S to SW'],
[49,'Punch Tiger Right','右打虎','You Da Hu','#51','tiger','tigerRight',[],'Turns W to NW, strikes NW to W'],
[50,'Right Heel Kick','右踢腳','You Ti Jiao','#52','heelkick','kickWrap',['R',270,270,'heel'],'Turns W to SW'],
[51,'Separate Hands (transition)','分手','Fen Shou','folded into #53','sephands','sepHands',[],'Faces West'],
[52,'Box Ears','雙風貫耳','Shuang Feng Guan Er','#53','box','boxEars',[],'Drives forward toward NW'],
[53,'Left Heel Kick','左踢腳','Zuo Ti Jiao','#54','heelkick','kickWrap',['L',270,270,'heel'],'Faces NW, then spins NW to S'],
[54,'Turn and Right Heel Kick','轉身右登腳','Zhuan Shen You Deng Jiao','#55','heelkick','turnRightHeel',[],'Faces SW'],
[55,'Deflect, Parry and Punch','進步搬攔捶','Jin Bu Ban Lan Chui','#56','dpp','dpp',[270],'Turns W to S, S to W to N, rotates N to W'],
[56,'Withdraw and Push','如封似閉','Ru Feng Si Bi','#57','wp','withdrawPush',[270],'Rotates W to NW, drives NW to W'],
[57,'Apparent Closing / Cross Hands','十字手','Shi Zi Shou','#58','cross','crossHands',[],'Turns W to N; rises vertically facing North'],
[58,'Embrace Tiger, Return to Mountain','抱虎歸山','Bao Hu Gui Shan','unnumbered banner','embrace','embraceTiger',[],'Turns N to E to SE'],
[59,"Grasp Sparrow's Tail",'攬雀尾','Lan Que Wei','#59–60','gspt','gsptDiag',[135],'Rotates SE to E, squares SE'],
[60,'Single Whip (diagonal)','單鞭','Dan Bian','#61','whip','singleWhip',[315],'Sweeps SE to NE to SE, whips E to N'],
[61,'Wild Horse Parts Mane (right)','野馬分鬃右','Ye Ma Fen Zong','#62','mane','mane',['R',90],'Sweeps N to SE to NE, issues NE to E'],
[62,'Wild Horse Parts Mane (left)','野馬分鬃左','Ye Ma Fen Zong','#63','mane','mane',['L',90],'Sweeps E to NE to SE, issues SE to E'],
[63,'Wild Horse Parts Mane (right)','野馬分鬃右','Ye Ma Fen Zong','#64','mane','mane',['R',90],'Sweeps E to SE to NE, issues NE to E'],
[64,"Grasp Sparrow's Tail",'攬雀尾','Lan Que Wei','#65–66','gspt','gsptFull',[90],'Turns E to N, N to E, Roll-back N, Press/Push E'],
[65,'Single Whip','單鞭','Dan Bian','#67','whip','singleWhip',[270],'Sweeps E to W to NE, turns N to NW'],
[66,'Fair Lady Works Shuttles (NE)','玉女穿梭一','Yu Nu Chuan Suo','#68','shuttle','shuttle1',[],'Pivots NW to SE, rotates SE to E to NE'],
[67,'Fair Lady Works Shuttles (NW)','玉女穿梭二','Yu Nu Chuan Suo','#69','shuttle','shuttleBig',[315],'Pivots NE to SE, rotates SE to W to NW'],
[68,'Fair Lady Works Shuttles (SW)','玉女穿梭三','Yu Nu Chuan Suo','#70','shuttle','shuttle3',[],'Pivots NW to W to SW'],
[69,'Fair Lady Works Shuttles (SE)','玉女穿梭四','Yu Nu Chuan Suo','#71','shuttle','shuttleBig',[135],'Pivots SW to NW, rotates NW to E to SE'],
[70,"Grasp Sparrow's Tail",'攬雀尾','Lan Que Wei','#72–73','gspt','gsptFull',[90],'Turns E to N, N to E, Roll-back N, Press/Push E'],
[71,'Single Whip','單鞭','Dan Bian','#74','whip','singleWhip',[270],'Sweeps E to W to NE, turns N to NW'],
[72,'Cloud Hands (two)','雲手','Yun Shou','#75','cloud','cloudTwo',[],'Oscillates NW to NE and NE to NW'],
[73,'Cloud Hands (final left)','雲手','Yun Shou','#75 cont.','cloud','cloudFinal',[],'Rotates NE to NW'],
[74,'Single Whip','單鞭','Dan Bian','#76','whip','whipFromCloud',[270],'Turns NW to NE, turns N to NW'],
[75,'Snake Creeps Down','蛇身下勢','She Shen Xia Shi','#77','snake','snake',[],'Torso stays upright; turns NW to NE to NW'],
[76,'Golden Cock Stands on Left Leg','左金雞獨立','Zuo Jin Ji Du Li','#78','golden','goldenLeft',[],'Turns NW to West; spine vertical'],
[77,'Golden Cock Stands on Right Leg','右金雞獨立','You Jin Ji Du Li','#79','golden','goldenRight',[],'Faces West'],
[78,'Step Back Like a Monkey (right)','倒攆猴右','Dao Nian Hou','#80','monkey','monkey',['L'],'Faces W'],
[79,'Step Back Like a Monkey (left)','倒攆猴左','Dao Nian Hou','#80 cont.','monkey','monkey',['R'],'Faces W'],
[80,'Step Back Like a Monkey (right)','倒攆猴右','Dao Nian Hou','#80 cont.','monkey','monkey',['L'],'Faces W, sweeps right W to N'],
[81,'Slanting Flight','斜飛式','Xie Fei Shi','#81','slant','slantFlying',[],'Turns N to W, issues W to N toward NE'],
[82,'Raise Hands','提手上式','Ti Shou Shang Shi','#82','raise','raiseFromSlant',[],'Faces North'],
[83,'Shoulder Strike','靠','Kao','#82–83','shoulder','shoulder',[],'Turns N to W while driving shoulder North'],
[84,'White Crane Spreads its Wings','白鶴亮翅','Bai He Liang Chi','#83','crane','crane',[],'Faces W, turning W to SW'],
[85,'Brush Left Knee','左摟膝拗步','Zuo Lou Xi Ao Bu','#84','brush','brush',['L',270],'Coils W to N, rotates N to W'],
[86,'Needle at Sea Bottom','海底針','Hai Di Zhen','#85','needle','needle',[270],'Faces W'],
[87,'Spread Arms Like a Fan','扇通背','Shan Tong Bei','#86','fan','fan',[270],'Turns N, pushes NW, sweeps N to E'],
[88,'Turn and White Snake Spits Tongue','轉身白蛇吐信','Zhuan Shen Bai She Tu Xin','#87','pie','pie',[90,true],'Turns E to N, pivots N to E'],
[89,'Deflect, Parry and Punch','進步搬攔捶','Jin Bu Ban Lan Chui','#88','dpp','dpp',[90],'Turns E to N, N to E to S, rotates S to E'],
[90,"Grasp Sparrow's Tail",'攬雀尾','Lan Que Wei','#89–90','gspt','gsptFromLeft',[90],'Turns E to S to E to NE, squares E'],
[91,'Single Whip','單鞭','Dan Bian','#91','whip','singleWhip',[270],'Sweeps E to W to NE, turns N to NW'],
[92,'Cloud Hands (two)','雲手','Yun Shou','#92','cloud','cloudTwo',[],'Oscillates NW to NE and NE to NW'],
[93,'Cloud Hands (final left)','雲手','Yun Shou','#92 cont.','cloud','cloudFinal',[],'Rotates NE to NW'],
[94,'Single Whip','單鞭','Dan Bian','#93','whip','whipFromCloud',[270],'Turns NW to NE, turns N to NW'],
[95,'High Pat on Horse','高探馬','Gao Tan Ma','#94','highpat','highPat',[270],'Turns NW to West'],
[96,'Crossing Palms and Throat Strike','十字掌','Shi Zi Zhang','#95','crosspalm','crossPalm',[],'Faces W, then turns around to East'],
[97,'Turn and Right Heel Kick (cross kick)','轉身十字腿','Zhuan Shen Shi Zi Tui','#96','heelkick','kickWrap',['R',90,90,'heel',{toeIn:false}],'Faces E, turning E to S as foot lowers'],
[98,'Punch to Groin','進步指襠捶','Jin Bu Zhi Dang Chui','#97','punchlow','brush',['L',90,'PUNCH_LOW'],'Coils S, drives S to E'],
[99,"Grasp Sparrow's Tail",'攬雀尾','Lan Que Wei','#98','gspt','gsptFromLeft',[90],'Turns E to S to E to NE, squares E'],
[100,'Single Whip','單鞭','Dan Bian','#99','whip','singleWhip',[270],'Sweeps E to W to NE, turns N to NW'],
[101,'Snake Creeps Down','蛇身下勢','She Shen Xia Shi','#100','snake','snake',[],'Turns NW to NE to NW'],
[102,'Step Up to Seven Stars','上步七星','Shang Bu Qi Xing','#101','stars','sevenStars',[],'Rotates NW to West'],
[103,'Retreat and Ride Tiger','退步跨虎','Tui Bu Kua Hu','#102','ride','rideTiger',[],'Faces W, sweeps through turn W to N to E to W'],
[104,'Sweep Lotus','轉身擺蓮腿','Zhuan Shen Bai Lian Tui','#103','lotus','lotus',[],'Pivots W to SW to NW to W'],
[105,'Bend Bow and Shoot Tiger','彎弓射虎','Wan Gong She Hu','#104','bow','bendBow',[],'Rotates W to NW'],
[106,'Deflect, Parry and Punch','進步搬攔捶','Jin Bu Ban Lan Chui','#105','dpp','dpp',[270],'Turns W to S, sweeps S to W to N, rotates N to W'],
[107,'Withdraw and Push','如封似閉','Ru Feng Si Bi','#106','wp','withdrawPush',[270],'Rotates W to NW, drives NW to W'],
[108,'Closing / Return to Origin','合太極還源','He Taiji','#107–108','close','closing',[],'Turns W to N; rises then sinks vertically facing North']
];
const SECTION=n=>n<=16?1:n<=57?2:3;

/* ============ family info: label, colour, physio checks, load flags ============ */
const FAM={
 open:{label:'Opening',col:'#7d8a83'},
 gspt:{label:"Grasp Sparrow's Tail",col:'#1d7a5c'},
 whip:{label:'Single Whip',col:'#8e44ad'},
 raise:{label:'Raise Hands',col:'#2c7fb8'},
 shoulder:{label:'Shoulder Strike',col:'#5c6bc0'},
 crane:{label:'White Crane',col:'#00838f'},
 brush:{label:'Brush Knee',col:'#d35400'},
 lute:{label:'Play Lute',col:'#a1887f'},
 dpp:{label:'Deflect, Parry and Punch',col:'#c0392b'},
 wp:{label:'Withdraw and Push',col:'#6d4c41'},
 cross:{label:'Cross Hands',col:'#455a64'},
 embrace:{label:'Embrace Tiger',col:'#7cb342'},
 fue:{label:'Fist Under Elbow',col:'#7d8a83'},
 monkey:{label:'Repulse Monkey',col:'#f39c12'},
 slant:{label:'Slanting Flight',col:'#16a085'},
 needle:{label:'Needle at Sea Bottom',col:'#3949ab'},
 fan:{label:'Fan Through Back',col:'#ad1457'},
 pie:{label:'Turn and Strike',col:'#6a1b9a'},
 cloud:{label:'Cloud Hands',col:'#0277bd'},
 highpat:{label:'High Pat on Horse',col:'#827717'},
 sepfoot:{label:'Separate Foot',col:'#bf360c'},
 heelkick:{label:'Heel Kicks',col:'#e65100'},
 punchdown:{label:'Punch Downward',col:'#7d8a83'},
 tiger:{label:'Punch Tiger',col:'#558b2f'},
 sephands:{label:'Separate Hands',col:'#7d8a83'},
 box:{label:'Box Ears',col:'#7d8a83'},
 mane:{label:'Wild Horse Parts Mane',col:'#4e342e'},
 shuttle:{label:'Fair Lady Works Shuttles',col:'#c2185b'},
 snake:{label:'Snake Creeps Down',col:'#2e7d32'},
 golden:{label:'Golden Cock',col:'#f9a825'},
 crosspalm:{label:'Crossing Palms',col:'#7d8a83'},
 punchlow:{label:'Punch to Groin',col:'#7d8a83'},
 stars:{label:'Seven Stars',col:'#7d8a83'},
 ride:{label:'Ride Tiger',col:'#7d8a83'},
 lotus:{label:'Sweep Lotus',col:'#7d8a83'},
 bow:{label:'Bend Bow',col:'#7d8a83'},
 close:{label:'Closing',col:'#7d8a83'}
};
const SAFE={
 open:['Feet parallel at shoulder width; knees soft, not pushed forward past the toes.','Lift the arms from relaxed shoulders. If a shoulder pinches, stop the raise below shoulder height.','Breathe naturally. Never hold the breath to "sink".'],
 gspt:['Front knee stays over the 2nd–3rd toe and never travels past the toes.','Sit back by folding at the hip crease (kua), not by arching the lower back.','Rear foot points about 45° out so the rear knee is not twisted.'],
 whip:['Turn the right toes in only once that foot is empty.','Use a stance width you can rise from easily; the front knee follows the toes.','Hook arm: shoulder dropped, elbow soft, no locking.'],
 raise:['The front heel touches with almost no weight (empty stance).','Back knee points the same way as the back toes.'],
 shoulder:['Strike with the whole body moving forward, not a forward lean. Spine stays vertical.','Front knee stays behind the toes as the weight arrives.'],
 crane:['Be fully on the right leg before the left foot moves.','Raised hand: shoulder relaxed, not hitched up toward the ear.'],
 brush:['Step heel first, keeping the heels shoulder-width apart (no tightrope stepping).','Front knee tracks over the toes, not past them and not drifting inward.','Turn the front toes out only after you have sat back and that foot is empty.'],
 lute:['Sit back fully before lifting the front foot.','Rear knee in line with the rear toes; spine vertical.'],
 dpp:['Turn the front toes out only while the weight sits back on the other leg.','Punch from a relaxed shoulder with a slightly bent elbow. Never snap the elbow straight.'],
 wp:['Sit back with a vertical spine. No lumbar arch as the hands withdraw.','Push with the legs; hands stay at chest height and the shoulders stay down.'],
 cross:['Pivot only a foot that is empty.','Rise slowly and keep the knees unlocked at the top.'],
 embrace:['Turn the left toes in only while the left foot is empty.','The big turn comes from the hips; the knee follows the toes.'],
 fue:['The front heel touches lightly; the weight stays on the back leg.','Rear knee in line with the rear toes.'],
 monkey:['Step back ball-of-foot first and feel the floor before shifting onto it.','Keep the heels shoulder-width apart; do not step back onto a single line.','Straighten the front foot only after it is empty.'],
 slant:['Adjust the rear foot only when it is nearly empty.','Do not lean into the diagonal. Keep the spine vertical.'],
 needle:['Hinge at the hips with a long, straight spine. Do not round the lower back.','Keep the depth comfortable: bend the knees a little more rather than the back.'],
 fan:['Front knee tracks the toes; keep the stance a comfortable width.','Raised arm: drop the shoulder and elbow.'],
 pie:['Big turn: pivot the empty left foot first, then shift. Never twist on a loaded foot.','Backfist from a relaxed elbow and shoulder.'],
 cloud:['Keep the feet parallel; knees stay over the toes as you shift side to side.','Let the waist turn; the knees do not twist.','Lift and place each side-step rather than dragging the foot.'],
 highpat:['The front toe barely touches; the weight stays back.','Rear knee in line with the rear toes.'],
 sepfoot:['Stand on a soft knee, never locked. Kick height is optional.','Keep the spine upright; do not lean back to kick higher.','Practise beside a chair back or wall for balance.'],
 heelkick:['Stand on a soft knee, never locked. Kick height is optional.','Stay upright; push through the heel without leaning back.','This trainer sets the foot down to turn instead of spinning on a loaded heel.'],
 punchdown:['Fold at the hips with a straight spine; no rounding.','Front knee over the toes.'],
 tiger:['Turn the empty foot first, then step.','Fists relaxed and shoulders down.'],
 sephands:['Hold the knee lift only as long as you are steady; put the foot down if you wobble.'],
 box:['Step down heel first, under control, after the knee lift.','Fists meet at head height without shrugging.'],
 mane:['Turn the toes out only when that foot is empty.','Front knee over the toes; heels shoulder-width apart.'],
 shuttle:['These are the largest turns in the form: pivot only an empty heel and take an extra small step if you need one.','Raised arm: shoulder down, elbow soft.','Front knee over the toes on each corner.'],
 snake:['Go only as low as you can rise from without pain or pushing off with your hands.','The bent knee points the same way as its toes; the long leg\'s foot stays flat.','Keep the spine long. A slight forward lean is fine; rounding is not.'],
 golden:['Stand on a soft knee and raise the other knee only to a height you can hold.','Keep fingertips on a chair back if balance wobbles.'],
 crosspalm:['Turn around in stages; only the empty foot pivots.','Thrust the palm from a relaxed shoulder.'],
 punchlow:['Fold at the hips with a long spine.','Front knee over the toes.'],
 stars:['Front foot stays empty; the weight is on the standing leg.','Rise without locking the standing knee.'],
 ride:['Step back ball-first, then settle.','Keep the turn in the waist; the knees stay over the toes.'],
 lotus:['Sweep only as high as is comfortable. Knee height is fine.','Standing knee soft and over its toes.','If balance is uncertain, skip the kick and just swing the arms.'],
 bow:['Front knee over the toes.','The twist comes from the waist, not the knees.'],
 close:['Rise slowly and breathe naturally.','Stand still for a few breaths before walking away.']
};
const LOAD={
 snake:['high','Higher knee, hip and inner-thigh load','Sit back with only a modest bend (rear knee to about 45°), keep the front leg long but not locked, and let the left hand travel only to knee height. Turn on "Gentler stance" to see it animated higher.'],
 sepfoot:['high','Balance, hip-flexor and lower-back load','Lift the knee only, or extend the foot to shin height, with fingertips on a chair back.'],
 heelkick:['high','Balance, hip-flexor and lower-back load','Lift the knee only, or push the heel out at shin height, with fingertips on a chair back.'],
 lotus:['high','Balance and hip load','Skip the leg sweep: turn the waist and swing the arms only, or sweep the foot at knee height.'],
 golden:['mod','Single-leg balance and standing-knee load','Raise the knee to mid-thigh height; the toes may stay on the floor.'],
 needle:['mod','Lower-back load','Hinge only 10–15°, bend the knees slightly more, and let the hand go only to knee height.'],
 punchdown:['mod','Lower-back load','Punch toward knee height with only a small hip hinge.'],
 punchlow:['mod','Lower-back load','Punch at hip height and keep the hinge small.'],
 shuttle:['mod','Twisting load on the knees from large pivots','Break each turn into two small pivots, or lift and re-place the empty foot instead of pivoting.'],
 pie:['mod','Twisting load on the knees from a large turn','Lift and re-place the empty left foot instead of pivoting it, then shift.'],
 crosspalm:['mod','Twisting load from a 180° turn','Turn in two stages, re-placing the empty foot each time.'],
 embrace:['mod','Twisting load on the knees from a 135° turn','Turn in two stages; the empty foot only.'],
 monkey:['mod','Backward-stepping balance','Shorter steps; touch the ball of the foot down and pause before shifting onto it.'],
 whip:['mod','Wide stance: hip and inner-thigh load','Shorten the stance by about a third and sink less.'],
 cloud:['mod','Repeated sideways weight shifts (knees)','Narrower side-steps and a higher stance; do one repetition instead of three.'],
 slant:['mod','Diagonal stance: hip load','Shorter stance; rear foot adjusts only when nearly empty.'],
 mane:['mod','Diagonal stances: hip load','Shorter stance and a smaller sink.'],
 tiger:['mod','Large turn into a deep stance','Turn the empty foot in two stages; keep the stance short.'],
 box:['mod','Knee lift then step down','Keep the knee lift low and step down slowly.']
};

/* ============ choreography builder ============ */
function buildForm(opt,plan){
 const SS=opt.high?0.8:1, SK=opt.high?0.45:1, KH=opt.high?0.35:1, LK=opt.high?0.5:1;
 const BOW=0.52*SS, WID=0.21, WHIP=0.64*SS;
 const clone=o=>JSON.parse(JSON.stringify(o));
 let st={F:{L:{x:-0.09,z:0,yaw:0,y:0,tu:0,hu:0},R:{x:0.09,z:0,yaw:0,y:0,tu:0,hu:0}},wL:.5,yaw:0,sink:0,lean:0,H:clone(P.REST),d:2.5,cue:''};
 const keys=[];
 const W=f=>f==='L'?st.wL:1-st.wL;
 const isAir=f=>st.F[f].y>0.01;
 const def=o=>{const r={};for(const k in o) if(o[k]!==undefined) r[k]=o[k];return r;};
 const isFront=(f,h)=>{const d=dirv(h),a=st.F[f],b=st.F[oth(f)];return ((a.x-b.x)*d[0]+(a.z-b.z)*d[1])>0.05;};
 function place(n,s){
   const f=s.f,F=n.F[f],base=s.rel==='self'?st.F[f]:n.F[s.rel||oth(f)];
   const d=dirv(s.h||0),r=dirv((s.h||0)+90),fw=s.fwd||0,sd=s.side||0;
   const bx=base.x,bz=base.z;
   F.x=bx+d[0]*fw+r[0]*sd; F.z=bz+d[1]*fw+r[1]*sd; F.y=0;
   if(s.yaw!=null) F.yaw=F.yaw+angDiff(F.yaw,s.yaw);
   F.tu=s.c==='heel'?1:0; F.hu=s.c==='toe'?1:0;
 }
 function setAir(n,a){
   const F=n.F[a.f],base=n.F[a.rel||oth(a.f)],d=dirv(a.h),r=dirv(a.h+90);
   F.x=base.x+d[0]*(a.fwd||0)+r[0]*(a.side||0); F.z=base.z+d[1]*(a.fwd||0)+r[1]*(a.side||0); F.y=a.y;
   const y=a.yaw!=null?a.yaw:a.h; F.yaw=F.yaw+angDiff(F.yaw,y);
   F.tu=a.kick==='heel'?1:0; F.hu=a.kick==='toe'?1:0;
 }
 function doPivot(n,p){
   const F=n.F[p.f],y0=F.yaw,y1=y0+angDiff(y0,p.yaw),a=dirv(y0),b=dirv(y1);
   if(p.on==='ball'){const bx=F.x+a[0]*.12,bz=F.z+a[1]*.12;F.x=bx-b[0]*.12;F.z=bz-b[1]*.12;F.hu=1;F.tu=0;}
   else{const hx=F.x-a[0]*.05,hz=F.z-a[1]*.05;F.x=hx+b[0]*.05;F.z=hz+b[1]*.05;F.tu=1;F.hu=0;}
   F.yaw=y1;
 }
 function key(o){
   o=def(o);
   if(o.step){const f=o.step.f;
     if(o.step.rel==='self'){ if(W(f)>0.01) key({wf:[oth(f),1],d:1.2,cue:`Shift fully onto the ${nm(oth(f))} leg`}); }
     else { const of=oth(f); if(W(of)<0.99 && !isAir(of)) key({wf:[of,1],d:1.2,cue:`Shift fully onto the ${nm(of)} leg`}); }
   }
   if(o.air){const f=o.air.f; if(W(f)>0.01 && !isAir(oth(f)) && !(o.wf&&((o.wf[0]===f&&o.wf[1]===0)||(o.wf[0]!==f&&o.wf[1]===1)))) key({wf:[oth(f),1],d:1.2,cue:`Shift fully onto the ${nm(oth(f))} leg`});}
   if(o.pivot){const f=o.pivot.f,dy=Math.abs(angDiff(st.F[f].yaw,o.pivot.yaw)),lim=dy>50?0.16:0.32;
     if(W(f)>lim && !isAir(oth(f))) key({wf:[f,0.12],d:1.3,cue:`Shift the weight into the ${nm(oth(f))} leg so the ${nm(f)} foot is empty before you turn it`});}
   const n=clone(st); n.d=o.d||1.5; n.cue=o.cue||''; n.pv=null;
   if(o.wL!=null) n.wL=o.wL;
   if(o.wf) n.wL=o.wf[0]==='L'?o.wf[1]:1-o.wf[1];
   if(o.yaw!=null) n.yaw=st.yaw+angDiff(st.yaw,o.yaw);
   if(o.sink!=null) n.sink=o.sink*SK;
   if(o.lean!=null) n.lean=o.lean*LK;
   if(o.hands){const h=typeof o.hands==='string'?P[o.hands]:o.hands; if(!h) console.warn('missing pose',o.hands); else {if(h.L)n.H.L=h.L.slice(); if(h.R)n.H.R=h.R.slice();}}
   if(o.step) place(n,o.step);
   if(o.air) setAir(n,o.air);
   if(o.pivot){doPivot(n,o.pivot); n.pv=o.pivot.f;}
   for(const f of ['L','R']){const w=f==='L'?n.wL:1-n.wL; if(n.F[f].y<0.01&&w>0.15){n.F[f].tu=0;n.F[f].hu=0;}}
   keys.push(n); st=n; return n;
 }
 function standOn(f,want,extra){
   extra=def(extra||{}); const o=oth(f);
   if(isAir(f)) return;
   if(want!=null && Math.abs(angDiff(st.F[f].yaw,want))>22 && !isAir(o)){
     if(W(f)>0.15) key({wf:[f,0.12],d:1.4,cue:`Shift the weight into the ${nm(o)} leg to empty the ${nm(f)} foot`});
     key({pivot:{f,yaw:want},d:1.1,cue:`Turn the empty ${nm(f)} toes to point ${C(want)}`});
   }
   if(W(f)<0.99 || extra.hands || extra.yaw!=null) key(Object.assign({wf:[f,1],d:1.6,cue:`Shift fully onto the ${nm(f)} leg`},extra));
 }
 function rearAdjust(f,yaw){
   if(isAir(f)) return;
   const dy=Math.abs(angDiff(st.F[f].yaw,yaw)); if(dy<16) return;
   const w0=W(f);
   key({pivot:{f,yaw,on:'ball'},d:1,cue:`Adjust the lightly weighted rear ${nm(f)} foot to point ${C(yaw)} so the knee follows the toes`});
   if(Math.abs(W(f)-w0)>0.02) key({wf:[f,w0],d:1.2,cue:'Settle back into the stance'});
 }
 function bowTo(side,h,o){
   o=o||{}; const ot=oth(side),s=sg(side),sh=o.sh!=null?o.sh:h,want=o.want!=null?o.want:h-s*45;
   if(isAir(ot)) key({step:{f:ot,rel:side,h,fwd:.3,side:-s*.12,yaw:want,c:'heel'},d:1.6,cue:`Lower the ${nm(ot)} foot forward, heel first, toes turned out`,hands:o.landHands});
   if(isAir(side)){ if(o.prep) key({hands:o.prep,yaw:o.prepYaw,cue:o.prepCue||'Prepare the arms',d:1.6}); }
   else standOn(ot,want,{cue:o.prepCue,hands:o.prep,yaw:o.prepYaw,d:1.8});
   key({step:{f:side,h:sh,fwd:o.fwd!=null?o.fwd:BOW,side:s*(o.wid!=null?o.wid:WID),yaw:o.fYaw!=null?o.fYaw:sh,c:'heel'},yaw:o.stepYaw,d:1.6,
        cue:o.stepCue||`Step the ${nm(side)} heel forward toward ${C(sh)}, keeping the heels shoulder-width apart`});
   key({wf:[side,o.w!=null?o.w:.7],yaw:o.yaw!=null?o.yaw:h,hands:o.hands,lean:o.lean!=null?o.lean:0,sink:o.sink!=null?o.sink:.06,d:o.rd||2.4,cue:o.rollCue});
   rearAdjust(ot,want);
 }
 /* ---- postures ---- */
 const F={};
 F.commence=()=>{
   key({d:2.5,cue:'Stand in Wuji, feet together: crown lifted, chin slightly tucked, knees soft, arms hanging',hands:'REST',wL:.5});
   key({d:1.4,cue:'Sink the weight into the right leg without leaning',wL:0});
   key({d:1.6,cue:'Lift the empty left foot and place it flat, shoulder-width to the left, toes pointing North',step:{f:'L',h:0,fwd:0,side:-0.3,yaw:0,c:'flat'}});
   key({d:1.4,cue:'Centre the weight 50/50 and feel both feet evenly',wL:.5});
   key({d:2.6,cue:'Inhale: float both arms forward and up to shoulder height, palms down, wrists soft',hands:'RAISE'});
   key({d:1.6,cue:'Drop the elbows so the palms draw in toward the chest',hands:'DRAWIN'});
   key({d:2.4,cue:'Exhale: sink. Palms press down to hip height as the knees soften over the toes',hands:'SINK',sink:.05});
 };
 function gsptTail(h){
   key({d:1.4,cue:'Reach the right hand forward, palm turning down; the left palm turns up under the right forearm',hands:'LU_PREP'});
   key({d:2.2,cue:'Inhale. Roll-back (Lu): sit back to 70% on the left leg as the waist turns left; the hands draw down and back past the waist',wf:['L',.7],yaw:h-45,hands:'LU'});
   key({d:1.4,cue:'Turn the waist back and place the left palm on the inside of the right wrist',yaw:h-15,hands:'JI_LOAD'});
   key({d:2,cue:'Exhale. Press (Ji): roll forward into the right bow stance, arms rounded like a hoop',wf:['R',.7],yaw:h,hands:'JI'});
   key({d:1.2,cue:'Spread the hands shoulder-width apart, palms down',hands:'SPREAD'});
   key({d:2,cue:'Inhale. Sit back into the left leg, drawing the palms back toward the chest; the spine stays vertical',wf:['L',.75],hands:'AN_BACK'});
   key({d:2.2,cue:'Exhale. Push (An): roll forward to 70% with the palms at chest height; the front knee stays behind the toes',wf:['R',.7],hands:'AN'});
 }
 F.gsptFull=h=>{
   const hl=h-90;
   standOn('R',hl+45,{cue:'Shift onto the right leg as the waist turns right; hold the ball, right hand on top',hands:'BALL_R',yaw:hl+45,sink:.06});
   key({d:1.6,cue:`Step the left heel forward toward ${C(hl)}, heels shoulder-width apart`,step:{f:'L',h:hl,fwd:BOW,side:-WID,yaw:hl,c:'heel'},yaw:hl+20});
   key({d:2.2,cue:'Roll forward into a left bow stance (70/30). Ward-off (Peng): the left forearm rounds out, palm toward the chest; the right palm presses down by the hip',wf:['L',.7],yaw:hl,hands:'PENG_L'});
   standOn('L',null,{cue:'Shift fully onto the left leg and hold the ball, left hand on top',hands:'BALL_L',yaw:hl+30});
   key({d:1.6,cue:`Turn the waist right and step the right heel out toward ${C(h)}`,step:{f:'R',h,fwd:BOW*0.9,side:WID,yaw:h,c:'heel'},yaw:hl+60});
   key({d:2.2,cue:'Roll forward into a right bow stance. The right forearm wards off at chest height; the left palm follows near the right wrist',wf:['R',.7],yaw:h,hands:'PENG_R'});
   rearAdjust('L',h-45);
   gsptTail(h);
 };
 F.gsptDiag=h=>{
   key({d:1.6,cue:'The right forearm rises into Ward-off; the left palm comes to the right wrist',hands:'PENG_R',yaw:h});
   gsptTail(h);
 };
 F.gsptFromLeft=h=>{
   standOn('L',h-45,{cue:'Shift forward onto the left leg and hold the ball, left hand on top',hands:'BALL_L',yaw:h-40});
   key({d:1.6,cue:`Step the right heel forward toward ${C(h)}`,step:{f:'R',h,fwd:BOW*0.9,side:WID,yaw:h,c:'heel'},yaw:h-20});
   key({d:2.2,cue:'Roll forward into a right bow stance. The right forearm wards off; the left palm follows the right wrist',wf:['R',.7],yaw:h,hands:'PENG_R'});
   rearAdjust('L',h-45);
   gsptTail(h);
 };
 F.singleWhip=h=>{
   const b=h+180;
   key({d:2,cue:`Sit back into the left leg; the waist turns left and both arms sweep across at shoulder height toward ${C(b-90)}`,wf:['L',.88],yaw:b-90,hands:'SWEEP_L'});
   key({d:1,cue:`Turn the empty right toes in to point ${C(b-90)}`,pivot:{f:'R',yaw:b-90}});
   key({d:2,cue:'Shift into the right leg as the waist turns right, carrying the hands like a fish: right over, left under',wf:['R',.85],yaw:b-30,hands:'FISH_R'});
   key({d:1.4,cue:`Form a hook with the right hand toward ${C(b-45)}; the left palm rises in front of the right shoulder`,wf:['R',1],yaw:b-40,hands:'HOOK'});
   key({d:1.8,cue:`Step the left heel out wide toward ${C(h)}`,step:{f:'L',h,fwd:WHIP,side:-WID,yaw:h,c:'heel'},yaw:h+50});
   key({d:2.4,cue:`Exhale: roll forward to 70% on the left as the waist turns left; the left palm turns out and pushes toward ${C(h)} while the hook stays put`,wf:['L',.7],yaw:h+15,hands:'WHIP'});
   rearAdjust('R',h+45);
 };
 F.raiseFromWhip=()=>{
   key({d:1.8,cue:'Shift the weight back into the right leg; the waist turns right toward North and the hook opens',wf:['R',.85],yaw:330,hands:'RAISE_PREP'});
   key({d:1,cue:'Turn the empty left toes in toward NW',pivot:{f:'L',yaw:315}});
   key({d:1.6,cue:'Shift fully onto the left leg',wf:['L',1],yaw:345});
   key({d:2,cue:'Set the right heel down in front, toes up (empty stance, ~100/0). The hands close like a pincer: right hand forward, left by the right elbow (Lie)',step:{f:'R',h:0,fwd:.28,side:.14,yaw:0,c:'heel'},yaw:355,hands:'RAISE_HANDS'});
 };
 F.raiseFromSlant=()=>{
   key({d:1.6,cue:'Shift fully onto the right leg',wf:['R',1],yaw:15});
   key({d:1.4,cue:'The left foot follows a half-step, toes first',step:{f:'L',h:0,fwd:-.28,side:-.25,yaw:330,c:'flat'}});
   key({d:1.6,cue:'Sit back into the left leg; the arms open slightly',wf:['L',1],yaw:350,hands:'RAISE_PREP'});
   key({d:2,cue:'Set the right heel down in front, toes up (empty stance). The hands close like a pincer: right hand forward, left by the right elbow',step:{f:'R',h:0,fwd:.28,side:.14,yaw:0,c:'heel'},yaw:355,hands:'RAISE_HANDS'});
 };
 F.shoulder=()=>{
   key({d:1.8,cue:'Draw both hands down and to the left (roll-back) as the right foot draws back beside the left, toe touching',step:{f:'R',h:0,fwd:.05,side:.16,yaw:330,c:'toe'},yaw:315,hands:'SHOULDER_PREP'});
   key({d:1.4,cue:'Step the right foot forward toward North, heel first',step:{f:'R',h:0,fwd:.5,side:.2,yaw:330,c:'heel'}});
   key({d:2.2,cue:'Roll forward to 70%, striking with the right shoulder toward North (Kao); the left palm guards near the right upper arm',wf:['R',.7],yaw:300,hands:'SHOULDER'});
 };
 F.crane=()=>{
   key({d:1.8,cue:'Shift fully onto the right leg and rise slightly; the waist turns toward West',wf:['R',1],yaw:280,sink:.04,hands:'CRANE_PREP'});
   key({d:2.2,cue:'Draw the left foot in onto its ball (empty stance). The right hand rises to the forehead; the left hand presses down by the left hip',step:{f:'L',h:270,fwd:.3,side:-.12,yaw:270,c:'toe'},yaw:265,hands:'CRANE'});
 };
 F.brush=(side,h,kind)=>{
   const s=sg(side),Pn=side==='L'?'BRUSH_L':'BRUSH_R',hn=nm(oth(side)),sn=nm(side);
   let roll=`Exhale: roll forward to 70%. The ${sn} palm brushes past the ${sn} knee; the ${hn} palm pushes forward at chest height`;
   let lean=0,sink=.06;
   if(kind==='PUNCH_DOWN'){roll='Exhale: roll forward to 70%. The left palm brushes past the knee as the right fist punches down toward the floor; fold at the hips with a long spine';lean=22;sink=.16;}
   if(kind==='PUNCH_LOW'){roll='Exhale: roll forward to 70%. The left palm brushes past the knee as the right fist punches forward at groin height';lean=8;sink=.08;}
   bowTo(side,h,{prep:Pn+'_PREP',prepYaw:h-s*60,stepYaw:h-s*30,hands:kind||Pn,lean,sink,rollCue:roll,
     prepCue:`Turn the waist ${s<0?'right':'left'}: the ${hn} hand circles down and back up beside the ear, palm up; the ${sn} hand floats across in front of the chest`});
 };
 F.lute=h=>{
   standOn('L',null,{cue:'Shift fully onto the front (left) leg'});
   key({d:1.4,cue:'The right foot follows a half-step forward, toes first, turned out 45°',step:{f:'R',h,fwd:-.32,side:.2,yaw:h+45,c:'flat'}});
   key({d:1.8,cue:'Sit back onto the right leg; the left hand rises forward',wf:['R',1],yaw:h+25,hands:'LUTE_PREP'});
   key({d:2.2,cue:'Set the left heel down just ahead, toes up (empty stance). The hands close as if holding a lute: left palm forward at nose height, right palm by the left elbow',step:{f:'L',h,fwd:.32,side:-.12,yaw:h,c:'heel'},yaw:h+10,hands:'LUTE'});
 };
 F.dpp=h=>{
   if(isAir('R')){
     key({d:1.8,cue:'Lower the right foot in front, heel first, toes turned out; the right fist deflects (Ban) down and forward',step:{f:'R',h,fwd:.3,side:.1,yaw:h+45,c:'heel'},hands:'BAN',yaw:h+20});
   } else if(isFront('L',h)){
     standOn('L',h-45,{cue:'Shift forward onto the left leg; the right hand makes a loose fist that sinks to the left hip',hands:'DEFLECT',yaw:h-40});
     key({d:1.8,cue:'Step the right foot forward, toes turned out 45°; the right fist deflects (Ban) forward-down, knuckles leading',step:{f:'R',h,fwd:.32,side:.1,yaw:h+45,c:'heel'},hands:'BAN',yaw:h+15});
   } else {
     key({d:1.8,cue:'Sit back into the left leg; the right hand makes a loose fist that sinks to the left hip',wf:['L',.88],hands:'DEFLECT',yaw:h-20});
     if(Math.abs(angDiff(st.F.R.yaw,h+45))>15) key({d:1.2,cue:'Turn the empty right toes out 45° as the right fist deflects (Ban)',pivot:{f:'R',yaw:h+45},hands:'BAN'});
     else key({d:1.2,cue:'The right fist deflects (Ban) forward-down',hands:'BAN'});
   }
   standOn('R',h+45,{cue:'Shift onto the right leg as the waist turns right; the right fist draws back to the hip while the left palm moves forward',hands:'LAN_PREP',yaw:h+40});
   key({d:1.8,cue:'Step the left heel forward; the left palm parries (Lan) across the centre line',step:{f:'L',h,fwd:BOW,side:-WID,yaw:h,c:'heel'},hands:'LAN',yaw:h+20});
   key({d:2.2,cue:'Exhale: roll forward to 70% and punch with a vertical fist at chest height; the left palm rests by the right forearm',wf:['L',.7],yaw:h,hands:'PUNCH',sink:.06});
 };
 F.withdrawPush=h=>{
   key({d:1.6,cue:'Slide the left hand under the right elbow; open the fist and turn both palms up',hands:'WP1'});
   key({d:2,cue:'Inhale: sit back into the right leg as both palms draw back to the chest and turn forward; elbows stay down',wf:['R',.8],hands:'AN_BACK',yaw:h});
   key({d:2.2,cue:'Exhale: push forward into the left bow stance (70%)',wf:['L',.7],hands:'AN'});
 };
 F.crossHands=()=>{
   key({d:2,cue:'Sit back into the right leg and turn the waist right toward North',wf:['R',.88],yaw:330,hands:'SPREAD'});
   key({d:1,cue:'Turn the empty left toes in to point North',pivot:{f:'L',yaw:0}});
   key({d:2,cue:'Shift left as the waist turns right; both arms open in a big circle',wf:['L',.85],yaw:20,hands:'CROSS_OPEN'});
   key({d:1,cue:'Turn the empty right toes to point North',pivot:{f:'R',yaw:0}});
   key({d:1.8,cue:'Shift fully into the left leg; the arms circle down and scoop inward in front of the knees',wf:['L',1],yaw:0,hands:'CROSS_SCOOP',sink:.1});
   key({d:1.4,cue:'Draw the right foot in to shoulder width, feet parallel, facing North',step:{f:'R',h:0,fwd:0,side:.3,yaw:0,c:'flat'}});
   key({d:2.6,cue:'Centre the weight 50/50 and rise slowly; the wrists cross at chest height, right hand outside (Cross Hands)',wL:.5,hands:'CROSS',sink:.03});
 };
 F.embraceTiger=()=>{
   standOn('L',45,{cue:'Sink into the left leg as the waist turns right; the left hand rises by the ear and the right hand sinks',hands:'BRUSH_R_PREP',yaw:80,sink:.06});
   key({d:1.8,cue:'Turn and step the right heel out toward SE (the back-right corner)',step:{f:'R',h:135,fwd:BOW,side:WID,yaw:135,c:'heel'},yaw:110});
   key({d:2.4,cue:'Roll into a right bow stance facing SE. The right palm scoops past the right knee (embrace the tiger); the left palm pushes SE',wf:['R',.7],yaw:135,hands:'BRUSH_R'});
   rearAdjust('L',90);
 };
 F.fistUnderElbow=()=>{
   key({d:2,cue:'Shift the weight back into the right leg; the waist turns right, the hook opens and both arms swing right',wf:['R',.85],yaw:0,hands:'FUE_SWING'});
   key({d:1,cue:'Turn the empty left toes to point West',pivot:{f:'L',yaw:270}});
   key({d:1.8,cue:'Shift fully onto the left leg as the waist turns left; the arms circle to the left',wf:['L',1],yaw:280,hands:'FUE_MID'});
   key({d:1.4,cue:'The right foot steps up behind the left heel, toes turned out (NW)',step:{f:'R',h:270,fwd:-.3,side:.22,yaw:315,c:'flat'}});
   key({d:1.6,cue:'Sit back into the right leg',wf:['R',1],yaw:290});
   key({d:2.2,cue:'Set the left heel down in front, toes up (empty stance). The left palm rises upright in front of the nose; the right fist rests under the left elbow',step:{f:'L',h:270,fwd:.32,side:-.12,yaw:270,c:'heel'},yaw:275,hands:'FUE'});
 };
 F.monkey=sf=>{
   const h=270,pf=oth(sf),s=sg(sf),Pn=pf==='R'?'MONKEY_R':'MONKEY_L';
   key({d:2,cue:`Turn the waist ${pf==='R'?'right':'left'}: the ${nm(pf)} hand drops and circles back up beside the ear, palm turning forward; the ${nm(sf)} palm turns up in front`,yaw:h-s*40,hands:Pn+'_PREP'});
   key({d:1.8,cue:`Step the ${nm(sf)} foot back diagonally, ball of the foot first; keep the heels shoulder-width apart`,step:{f:sf,h,fwd:-.55*SS,side:s*.24,yaw:h+s*15,c:'toe'}});
   key({d:2.4,cue:`Exhale: sit back onto the ${nm(sf)} leg as the waist turns back. The ${nm(pf)} palm pushes forward past the ear; the ${nm(sf)} palm draws back to the hip`,wf:[sf,1],yaw:h,hands:Pn});
   key({d:1,cue:`Straighten the empty front ${nm(pf)} foot on its ball so it points West`,pivot:{f:pf,yaw:h,on:'ball'}});
 };
 F.slantFlying=()=>{
   key({d:1.8,cue:'Turn the waist left and hold the ball: left hand on top, right hand below',yaw:240,hands:'BALL_L'});
   key({d:1.8,cue:'Lift the right foot and step it back-right toward NE, heel first',step:{f:'R',h:45,fwd:BOW,side:WID,yaw:45,c:'heel'},yaw:330});
   key({d:2.4,cue:'Roll forward to 70% toward NE. The right arm splits up and out on the diagonal, palm up at eye height; the left palm presses down by the left hip',wf:['R',.7],yaw:25,hands:'SLANT'});
   rearAdjust('L',0);
 };
 F.needle=h=>{
   standOn('L',null,{cue:'Shift fully onto the front (left) leg'});
   key({d:1.4,cue:'The right foot follows a half-step, toes first, turned out',step:{f:'R',h,fwd:-.3,side:.2,yaw:h+45,c:'flat'}});
   key({d:1.8,cue:'Sit back into the right leg; the right hand rises beside the right ear, the left hand floats in front',wf:['R',1],yaw:h+25,hands:'NEEDLE_PREP',sink:.06});
   key({d:2.6,cue:'Exhale: draw the left foot in onto its ball (empty stance) and hinge forward from the hips with a long, straight spine as the right fingertips plunge down (Cai)',step:{f:'L',h,fwd:.28,side:-.12,yaw:h,c:'toe'},yaw:h,hands:'NEEDLE',lean:22,sink:.16});
 };
 F.fan=h=>{
   key({d:1.8,cue:'Rise back to upright with the spine vertical; both hands lift in front of the chest, left fingers near the right wrist',lean:0,sink:.08,hands:'FAN_PREP',yaw:h+10});
   key({d:1.6,cue:'Step the left heel forward toward West',step:{f:'L',h,fwd:BOW,side:-WID,yaw:h,c:'heel'}});
   key({d:2.4,cue:'Exhale: roll forward to about 65% as the waist turns right. The right hand lifts above the temple, palm out; the left palm pushes West. Open the back',wf:['L',.65],yaw:h+35,hands:'FAN',sink:.06});
 };
 F.pie=(h,palm)=>{
   const b=h+180;
   key({d:2,cue:'Sit back into the right leg, turning the waist right; the right hand fists and drops to the left ribs, the left palm rises above the forehead',wf:['R',.85],yaw:b+90,hands:'PIE_PREP'});
   key({d:1.1,cue:`Turn the empty left toes in toward ${C(b+110)}`,pivot:{f:'L',yaw:b+110}});
   key({d:1.8,cue:'Shift onto the left leg as the waist keeps turning right',wf:['L',1],yaw:h-30});
   key({d:1.8,cue:`Lift the right foot and step it toward ${C(h)}, heel first`,step:{f:'R',h,fwd:BOW,side:WID,yaw:h,c:'heel'},yaw:h-10,hands:'PIE_MID'});
   key({d:2.2,cue:palm?'Roll forward to 70% as the right hand darts forward, palm up (White Snake Spits Tongue)':'Roll forward to 70% as the right fist chops forward and down in a backfist arc',wf:['R',.7],yaw:h,hands:palm?'TONGUE':'PIE',sink:.06});
   key({d:1.8,cue:`The right hand withdraws to the right hip; the left palm pushes forward toward ${C(h)}`,hands:palm?'TONGUE_PUSH':'PIE_PUSH'});
   rearAdjust('L',h-45);
 };
 F.cloudStart=()=>{
   key({d:1.8,cue:'Sit back into the right leg and turn the waist right; the hook opens and the left hand sinks and swings across low',wf:['R',.85],yaw:30,hands:'CLOUD_R'});
   key({d:1,cue:'Turn the empty left toes in to point North; the feet become parallel',pivot:{f:'L',yaw:0}});
 };
 function cloudLeft(){key({d:2.2,cue:'Shift left as the waist turns left. The left hand rises across the face, the right hand sinks; the rising hand passes on the inside',wf:['L',1],yaw:320,hands:'CLOUD_L'});}
 function cloudRight(){key({d:2.2,cue:'Shift right as the waist turns right; the right hand rises, the left hand sinks',wf:['R',1],yaw:40,hands:'CLOUD_R'});}
 function closeR(){key({d:1.4,cue:'Bring the empty right foot in, parallel, about hip-width away',step:{f:'R',h:0,fwd:0,side:.2,yaw:0,c:'flat'}});}
 function openL(){key({d:1.4,cue:'Step the empty left foot out sideways toward West, toes forward',step:{f:'L',h:0,fwd:0,side:-.5*SS,yaw:0,c:'flat'}});}
 F.cloudTwo=()=>{F.cloudStart(); cloudLeft(); closeR(); cloudRight(); openL(); cloudLeft(); closeR(); cloudRight(); openL();};
 F.cloudFinal=()=>{cloudLeft(); closeR();};
 F.whipFromCloud=h=>{
   key({d:2,cue:'Shift into the right leg as the waist turns right; the right hand circles up into a hook toward NE, the left palm rises to the right shoulder',wf:['R',1],yaw:40,hands:'HOOK'});
   key({d:1.8,cue:'Step the left heel out wide toward West',step:{f:'L',h,fwd:WHIP*0.85,side:-WID,yaw:h,c:'heel'},yaw:h+50});
   key({d:2.4,cue:'Exhale: roll forward to 70% on the left; the left palm turns out and pushes West while the hook stays put',wf:['L',.7],yaw:h+15,hands:'WHIP'});
   rearAdjust('R',h+45);
 };
 F.highPat=h=>{
   standOn('L',null,{cue:'Shift fully onto the front (left) leg; the hook opens'});
   key({d:1.4,cue:'The right foot follows a half-step, toes first, turned out',step:{f:'R',h,fwd:-.3,side:.22,yaw:h+45,c:'flat'}});
   key({d:1.8,cue:'Sit back into the right leg; both palms turn up and the right hand circles back beside the ear',wf:['R',1],yaw:h+20,hands:'HIGHPAT_PREP'});
   key({d:2.2,cue:'Draw the left foot back onto its ball (empty stance). The right palm pats forward at head height as the left palm draws back to the waist, palm up',step:{f:'L',h,fwd:.28,side:-.12,yaw:h,c:'toe'},yaw:h,hands:'HIGH_PAT'});
 };
 function kick(side,face,kd,type,o){
   o=o||{}; const ot=oth(side),s=sg(side);
   standOn(ot,null,{cue:o.standCue||`Shift fully onto the ${nm(ot)} leg; the wrists cross in front of the chest`,hands:'CROSS',yaw:face,sink:.06});
   if(o.toeIn!==false && !isAir(side)) key({d:1.3,cue:`Draw the ${nm(side)} foot in beside the ${nm(ot)} foot, toe lightly touching`,step:{f:side,h:face,fwd:.06,side:s*.18,yaw:face-s*10,c:'toe'}});
   const y=0.12+0.58*KH;
   key({d:1.8,cue:`Rise slowly on the ${nm(ot)} leg, knee soft and not locked, and lift the ${nm(side)} knee`,air:{f:side,h:kd,fwd:.26,side:s*.1,y:.36*Math.max(KH,.7),kick:type},hands:'CROSS_HIGH',sink:.02});
   key({d:2.2,cue:type==='heel'?`Exhale: push out through the ${nm(side)} heel toward ${C(kd)}, toes pulled back, as the arms separate (${nm(side)} arm above the kicking leg)`:`Exhale: extend the ${nm(side)} foot toward ${C(kd)}, toes pointed, as both arms open (${nm(side)} arm above the leg)`,
        air:{f:side,h:kd,fwd:.72,side:s*.08,y,kick:type},hands:side==='R'?'SEP_R':'SEP_L',yaw:o.yaw!=null?o.yaw:face});
   key({d:1.5,cue:`Fold the ${nm(side)} knee back in under control; stay tall on the ${nm(ot)} leg`,air:{f:side,h:kd,fwd:.26,side:s*.1,y:.36*Math.max(KH,.7)},hands:o.after});
 }
 F.kickWrap=(side,face,kd,type,o)=>kick(side,face,kd,type,o);
 F.sepRight=()=>{
   key({d:1.6,cue:'The left hand slides over the right wrist; step the left foot forward toward SW',step:{f:'L',h:250,fwd:.5*SS,side:-.1,yaw:240,c:'heel'},hands:'SEP_PREP'});
   key({d:2,cue:'Shift forward onto the left leg as both hands circle out and down',wf:['L',.8],hands:'SEP_CIRCLE',yaw:260});
   kick('R',270,315,'toe');
 };
 F.sepLeft=()=>{
   key({d:1.6,cue:'Set the right foot down toward NW, heel first; the hands circle out and down',step:{f:'R',h:315,fwd:.45*SS,side:.1,yaw:315,c:'heel'},hands:'SEP_CIRCLE'});
   kick('L',270,225,'toe');
 };
 F.turnLeftHeel=()=>{
   key({d:1.6,cue:'Set the left foot down lightly beside the right, toes pointing South; the weight stays on the right',step:{f:'L',h:270,fwd:0,side:-.22,yaw:180,c:'flat'},yaw:225,hands:'CROSS'});
   key({d:1.4,cue:'Shift fully onto the left leg as the body turns left',wf:['L',1],yaw:180});
   key({d:1.2,cue:'Lift the empty right foot and re-place it pointing SE. This replaces the traditional spin on a loaded heel',step:{f:'R',rel:'self',h:90,fwd:.04,yaw:150,c:'flat'},yaw:135});
   kick('L',90,90,'heel',{toeIn:false});
 };
 F.tigerLeft=()=>bowTo('L',165,{want:210,prep:'TIGER_PREP_L',prepYaw:230,prepCue:'Shift onto the right leg; the hands roll back to the right',stepYaw:190,hands:'TIGER_L',yaw:200,rollCue:'Roll forward to 70% as both hands make fists: the left fist circles up to guard the forehead and the right fist strikes in front of the chest (Punch Tiger)'});
 F.tigerRight=()=>bowTo('R',330,{prep:'TIGER_PREP_R',prepYaw:250,prepCue:'Shift onto the left leg; the hands roll back to the left',stepYaw:280,hands:'TIGER_R',yaw:300,rollCue:'Roll forward to 70% as both hands make fists: the right fist circles up to guard the forehead and the left fist strikes in front of the chest'});
 F.sepHands=()=>key({d:1.8,cue:'Keep the right knee raised; both hands open and lower to either side of the knee, palms turning up',hands:'BOX_PREP',air:{f:'R',h:315,fwd:.28,side:.1,y:.36*Math.max(KH,.7)},yaw:300});
 F.boxEars=()=>{
   key({d:1.6,cue:'Step the right heel down toward NW',step:{f:'R',h:315,fwd:BOW,side:WID,yaw:315,c:'heel'},hands:'BOX_PREP'});
   key({d:2.4,cue:'Exhale: roll forward to 70% as both hands make loose fists and circle up and in to temple height (Box Ears)',wf:['R',.7],yaw:315,hands:'BOX',sink:.06});
   rearAdjust('L',270);
 };
 F.turnRightHeel=()=>{
   key({d:1.6,cue:'Set the left foot down toward the South, toe first, as the body turns slightly',step:{f:'L',h:180,fwd:.25,side:0,yaw:225,c:'toe'},yaw:240,hands:'CROSS'});
   kick('R',255,270,'heel');
 };
 F.mane=(side,h)=>{
   const s=sg(side),sh=h-s*25;
   bowTo(side,h,{sh,fYaw:sh,want:sh-s*45,prep:side==='R'?'BALL_L':'BALL_R',prepYaw:h-s*70,stepYaw:h-s*45,hands:side==='R'?'MANE_R':'MANE_L',yaw:h-s*20,
     prepCue:`Settle onto the ${nm(oth(side))} leg and hold the ball, ${side==='R'?'left':'right'} hand on top`,
     rollCue:`Roll forward to 70% toward ${C(sh)}. Split the hands: the ${nm(side)} forearm rises forward to eye height, palm up-slanted; the ${nm(oth(side))} palm presses down beside the hip (Lie)`});
 };
 F.shuttle1=()=>{
   key({d:1.8,cue:'Sit back into the right leg; the waist turns right',wf:['R',.88],yaw:0,hands:'BALL_L'});
   key({d:1.2,cue:'Turn the empty left toes in toward NE',pivot:{f:'L',yaw:45}});
   key({d:1.6,cue:'Shift fully onto the left leg',wf:['L',1],yaw:60});
   key({d:1.4,cue:'Ba-Gua step: lift the right foot and place it beside the left, toes turned out toward East',step:{f:'R',h:45,fwd:.1,side:.28,yaw:90,c:'flat'}});
   bowTo('L',45,{prep:'BALL_R',prepYaw:80,prepCue:'Shift onto the right leg and hold the ball, right hand on top',hands:'SHUTTLE_L',stepYaw:60,rollCue:'Roll forward to 70% toward NE. The left forearm rises above the forehead, palm out; the right palm pushes NE'});
 };
 F.shuttleBig=h=>{
   key({d:1.8,cue:'Sit back into the right leg; the waist turns right',wf:['R',.88],yaw:h+135,hands:'BALL_L'});
   key({d:1.2,cue:'Turn the empty left toes in as far as is comfortable',pivot:{f:'L',yaw:h+225}});
   key({d:1.8,cue:'Shift fully onto the left leg and keep turning right',wf:['L',1],yaw:h+225});
   key({d:1.8,cue:`Keep turning and step the right heel out toward ${C(h)}`,step:{f:'R',h,fwd:BOW,side:WID,yaw:h,c:'heel'},yaw:h+295});
   key({d:2.4,cue:`Roll forward to 70% toward ${C(h)}. The right forearm rises above the forehead, palm out; the left palm pushes ${PTS[cIdx(h)]}`,wf:['R',.7],yaw:h,hands:'SHUTTLE_R',sink:.06});
   rearAdjust('L',h-45);
 };
 F.shuttle3=()=>bowTo('L',225,{prep:'BALL_R',prepYaw:280,prepCue:'Settle onto the right leg and hold the ball, right hand on top',hands:'SHUTTLE_L',stepYaw:250,rollCue:'Roll forward to 70% toward SW. The left forearm rises above the forehead, palm out; the right palm pushes SW'});
 F.snake=()=>{
   key({d:1.2,cue:'Turn the right toes out (toward North) so the right knee can track over them as you sink',pivot:{f:'R',yaw:15}});
   key({d:2,cue:'The left hand comes across toward the right shoulder; the hook stays behind',wf:['R',.6],yaw:320,hands:'SNAKE_PREP'});
   key({d:3,cue:'Sit back and down into the right leg (about 90%). The left hand threads down and forward along the inside of the left leg; spine long, head up',wf:['R',.9],sink:.3,lean:12,yaw:290,hands:'SNAKE'});
 };
 F.goldenLeft=()=>{
   key({d:1.2,cue:'Turn the nearly empty left toes out',pivot:{f:'L',yaw:240}});
   key({d:2.4,cue:'Shift forward and rise into the left leg; the left hand leads forward and up',wf:['L',1],sink:.08,lean:0,yaw:265,hands:'GOLDEN_PREP'});
   key({d:2.2,cue:'Rise on the left leg (knee soft) and lift the right knee. The right hand rises, elbow above the knee, fingers up; the left palm presses down by the hip (Golden Rooster)',air:{f:'R',h:270,fwd:.22,side:.14,y:.18+.22*KH},hands:'GOLDEN_L',yaw:270,sink:.03});
 };
 F.goldenRight=()=>{
   key({d:1.8,cue:'Lower the right foot behind and beside the left, toes first',step:{f:'R',h:270,fwd:-.12,side:.22,yaw:300,c:'toe'},hands:'GOLDEN_MID',sink:.08});
   key({d:1.6,cue:'Shift onto the right leg',wf:['R',1],yaw:270});
   key({d:2.2,cue:'Lift the left knee. The left hand rises, elbow above the knee; the right palm presses down by the hip',air:{f:'L',rel:'R',h:270,fwd:.22,side:-.14,y:.18+.22*KH},hands:'GOLDEN_R',sink:.03});
 };
 F.crossPalm=()=>{
   key({d:2,cue:'Step the left heel forward toward West; the right hand draws back under the left elbow',step:{f:'L',h:270,fwd:BOW,side:-WID,yaw:270,c:'heel'},hands:'PIERCE_PREP'});
   key({d:2.2,cue:'Roll forward to 70% as the left palm pierces forward over the right hand at throat height',wf:['L',.7],yaw:270,hands:'PIERCE',sink:.06});
   key({d:2,cue:'Sit back into the right leg, turning the waist right',wf:['R',.88],yaw:340,hands:'CROSS'});
   key({d:1.2,cue:'Turn the empty left toes in as far as is comfortable (toward NE)',pivot:{f:'L',yaw:30}});
   key({d:1.8,cue:'Shift fully onto the left leg as the body turns to face East; the wrists cross at the chest',wf:['L',1],yaw:60});
   key({d:1.2,cue:'Lift and re-place the empty right foot pointing East; the palms press down',step:{f:'R',rel:'self',h:90,fwd:.05,side:0,yaw:90,c:'toe'},yaw:90,hands:'CROSS_PUSH'});
 };
 F.sevenStars=()=>{
   key({d:1.2,cue:'Turn the left toes out while that foot is still nearly empty',pivot:{f:'L',yaw:235}});
   key({d:2.4,cue:'Shift forward and rise onto the left leg; the left hand leads up',wf:['L',1],sink:.06,lean:0,yaw:270,hands:'STARS_PREP'});
   key({d:2,cue:'Step the right foot up onto its ball just in front (empty stance). Both hands make fists and cross at chest height, pushing forward and up (Seven Stars)',step:{f:'R',h:270,fwd:.28,side:.12,yaw:270,c:'toe'},hands:'STARS'});
 };
 F.rideTiger=()=>{
   key({d:1.8,cue:'Step the right foot back, toes first, turned out',step:{f:'R',h:270,fwd:-.35,side:.2,yaw:315,c:'flat'}});
   key({d:1.6,cue:'Sit back onto the right leg; the fists open',wf:['R',1],yaw:290,hands:'RIDE_PREP',sink:.05});
   key({d:2.2,cue:'Draw the left foot back onto its ball (empty stance). The right hand rises high, palm out; the left hand sweeps down beside the left hip (Ride the Tiger)',step:{f:'L',h:270,fwd:.28,side:-.12,yaw:270,c:'toe'},yaw:275,hands:'RIDE'});
   key({d:2,cue:'The waist turns right and the arms swing with it. Traditional versions spin a full circle here; skip that until your balance and knees are ready',yaw:330,hands:'SWING_R'});
   key({d:1.6,cue:'The waist returns toward West',yaw:270});
 };
 F.lotus=()=>{
   key({d:1.6,cue:'Step the left foot toward SW, toes turned slightly in',step:{f:'L',h:225,fwd:.3,side:0,yaw:250,c:'flat'},yaw:250});
   key({d:1.8,cue:'Shift fully onto the left leg; both palms move to the left at shoulder height',wf:['L',1],yaw:230,hands:'LOTUS',sink:.03});
   key({d:1.4,cue:'Lift the right leg and swing it up and across to the left',air:{f:'R',rel:'L',h:225,fwd:.45,side:0,y:.12+.38*KH,kick:'toe'}});
   key({d:2,cue:'Sweep the right foot outward in a fan-shaped arc from left to right as both palms slap across the top of the foot',air:{f:'R',rel:'L',h:315,fwd:.55,side:0,y:.12+.48*KH,kick:'toe'},yaw:300,hands:'LOTUS_SLAP'});
   key({d:1.4,cue:'Fold the right knee back in, balancing on the left leg',air:{f:'R',rel:'L',h:290,fwd:.25,side:.1,y:.3},hands:'BALL_R',yaw:300});
 };
 F.bendBow=()=>{
   key({d:1.6,cue:'Step the right heel down toward NW',step:{f:'R',h:300,fwd:BOW,side:WID,yaw:300,c:'heel'}});
   key({d:2.4,cue:'Roll forward to 70% as the waist turns. Both hands become fists: the right fist high by the right temple, the left fist punches toward NW (Bend the Bow)',wf:['R',.7],yaw:330,hands:'BEND_BOW',sink:.06});
   rearAdjust('L',255);
 };
 F.closing=()=>{
   F.crossHands();
   key({d:2.2,cue:'Separate the hands shoulder-width apart and turn the palms down',hands:'SPREAD_LOW'});
   key({d:2.8,cue:'Exhale: lower the palms slowly to the sides as the legs straighten gently (He Taiji)',hands:'REST',sink:0});
   key({d:1.6,cue:'Shift into the right leg',wL:0});
   key({d:1.6,cue:'Bring the left foot in beside the right, back to the original Wuji stance',step:{f:'L',h:0,fwd:0,side:-.18,yaw:0,c:'flat'}});
   key({d:2.5,cue:'Centre the weight and stand quietly for a few breaths',wL:.5});
 };
 /* ---- drills: bring the feet back to the start stance ---- */
 const HOME={L:{x:-0.09,z:0},R:{x:0.09,z:0}};
 function home(){
   for(const f of ['L','R']){const Fp=st.F[f],H=HOME[f];
     if(Math.hypot(Fp.x-H.x,Fp.z-H.z)>0.01||Math.abs(angDiff(Fp.yaw,0))>2||Fp.y>0.01)
       key({step:{f,rel:'self',h:0,fwd:Fp.z-H.z,side:H.x-Fp.x,yaw:0,c:'flat'},d:1.6,cue:`Bring the ${nm(f)} foot back home, parallel and hip-width`});}
   if(Math.abs(st.wL-.5)>0.02||st.sink>0.001||Math.abs(angDiff(st.yaw,0))>1) key({wL:.5,sink:0,yaw:0,lean:0,d:1.5,cue:'Centre the weight and stand tall'});
 }
 const api={key,standOn,rearAdjust,bowTo,home,F,BOW,WID,WHIP,KH,SK,st:()=>st};
 /* ---- run all 108 (or a drill plan) ---- */
 const moves=[];
 const seq=plan||DEF.map(d=>({n:d[0],en:d[1],zh:d[2],py:d[3],ref:d[4],fam:d[5],doc:d[8],sec:SECTION(d[0]),run:()=>F[d[6]].apply(null,d[7])}));
 for(const d of seq){
   const k0=keys.length;
   try{ d.run(api); }catch(e){ console.error('build',d.n,e); }
   if(keys.length===k0) key({d:1,cue:d.en});
   const m=Object.assign({},d,{k0,k1:keys.length-1}); delete m.run; moves.push(m);
 }
 let t=0; const keyMove=[];
 keys.forEach((k,i)=>{k.t0=t;t+=k.d;k.t1=t;});
 moves.forEach((m,mi)=>{m.t0=keys[m.k0].t0;m.t1=keys[m.k1].t1;for(let k=m.k0;k<=m.k1;k++)keyMove[k]=mi;});
 return {keys,moves,keyMove,total:t};
}

/* ============ interpolation ============ */
const PN={d:[0,-1,0],u:[0,1,0],f:[0,0,1],b:[0,0,-1]};
function palmVec(code,side){ if(code==='i') return [side==='L'?1:-1,0,0]; if(code==='o') return [side==='L'?-1:1,0,0]; return PN[code]||PN.d; }
function interp(a,b,u){
  const e=u*u*(3-2*u);
  const s={F:{},wL:lerp(a.wL,b.wL,e),yaw:lerp(a.yaw,b.yaw,e),sink:lerp(a.sink,b.sink,e),lean:lerp(a.lean,b.lean,e),H:{}};
  for(const f of ['L','R']){
    const A=a.F[f],B=b.F[f];
    const moved=Math.hypot(B.x-A.x,B.z-A.z);
    const o={x:lerp(A.x,B.x,e),z:lerp(A.z,B.z,e),y:lerp(A.y,B.y,e),yaw:lerp(A.yaw,B.yaw,e),tu:lerp(A.tu,B.tu,e),hu:lerp(A.hu,B.hu,e)};
    if(moved>0.03 && A.y<0.01 && B.y<0.01){ o.y+=Math.sin(Math.PI*e)*(0.05+0.05*Math.min(1,moved/0.5)); }
    s.F[f]=o;
    const ha=a.H[f],hb=b.H[f],na=palmVec(ha[3],f),nb=palmVec(hb[3],f);
    let n=[lerp(na[0],nb[0],e),lerp(na[1],nb[1],e),lerp(na[2],nb[2],e)];
    const nl=Math.hypot(n[0],n[1],n[2]); n=nl<1e-3?nb:n.map(v=>v/nl);
    s.H[f]={p:[lerp(ha[0],hb[0],e),lerp(ha[1],hb[1],e),lerp(ha[2],hb[2],e)],n,shape:(e<0.5?ha[4]:hb[4])||'p'};
  }
  return s;
}
function cloneState(s){return JSON.parse(JSON.stringify(s));}
function blendStates(a,b,u){ // both already interpolated-form states
  const s={F:{},wL:lerp(a.wL,b.wL,u),yaw:lerp(a.yaw,b.yaw,u),sink:lerp(a.sink,b.sink,u),lean:lerp(a.lean,b.lean,u),H:{}};
  for(const f of ['L','R']){
    const A=a.F[f],B=b.F[f]; s.F[f]={x:lerp(A.x,B.x,u),z:lerp(A.z,B.z,u),y:lerp(A.y,B.y,u),yaw:lerp(A.yaw,B.yaw,u),tu:lerp(A.tu,B.tu,u),hu:lerp(A.hu,B.hu,u)};
    const ha=a.H[f],hb=b.H[f]; const n=[0,1,2].map(i=>lerp(ha.n[i],hb.n[i],u)); const l=Math.hypot(...n)||1;
    s.H[f]={p:[0,1,2].map(i=>lerp(ha.p[i],hb.p[i],u)),n:n.map(v=>v/l),shape:u<.5?ha.shape:hb.shape};
  }
  return s;
}

/* ============ skeleton solve (IK) ============ */
const ANK=0.075,THIGH=0.45,SHIN=0.43,LEG=THIGH+SHIN,HIPW=0.09,HST=ANK+LEG*0.975,UPA=0.29,FORE=0.27,SHW=0.19;
const V3=THREE.Vector3, UP=new V3(0,1,0);
function ik(a,t,l1,l2,pole,maxF){
  const d=new V3().subVectors(t,a); let dist=d.length(); const max=(l1+l2)*maxF;
  if(dist<1e-4){d.set(0,-1,0);dist=1e-4;} const dir=d.clone().normalize(); const D=Math.min(dist,max);
  const cosA=clamp((l1*l1+D*D-l2*l2)/(2*l1*D),-1,1), sinA=Math.sqrt(1-cosA*cosA);
  const p=new V3().subVectors(pole,a); p.sub(dir.clone().multiplyScalar(p.dot(dir))); if(p.lengthSq()<1e-8) p.set(0,0,1); p.normalize();
  const mid=a.clone().add(dir.clone().multiplyScalar(l1*cosA)).add(p.multiplyScalar(l1*sinA));
  const end=a.clone().add(dir.clone().multiplyScalar(D));
  return {mid,end,reach:dist<=max};
}
function circMean(a,b){const x=Math.sin(a*D2R)+Math.sin(b*D2R),z=Math.cos(a*D2R)+Math.cos(b*D2R);return Math.atan2(x,z)/D2R;}
function solve(s){
  const L=s.F.L,R=s.F.R,o={feet:{},arms:{}};
  const bk=f=>{const d=dirv(s.F[f].yaw);return [s.F[f].x-d[0]*0.03,s.F[f].z-d[1]*0.03];};const sl=bk('L'),sr=bk('R');
  const px=sr[0]+(sl[0]-sr[0])*s.wL, pz=sr[1]+(sl[1]-sr[1])*s.wL;
  const pyaw=s.yaw+clamp(angDiff(s.yaw,circMean(L.yaw,R.yaw))*0.45,-30,30);
  const pr=dirv(pyaw+90);
  for(const f of ['L','R']){
    const F=s.F[f],fd=dirv(F.yaw);
    let th=(F.y>0.1)?(F.tu*20-F.hu*45):(F.tu*24-F.hu*34); th*=D2R;
    const c=Math.cos(th),sn=Math.sin(th),rot=(a,b)=>[a*c-b*sn,a*sn+b*c];
    const heel=rot(-0.065,-0.06),toe=rot(0.185,-0.06);
    const baseY=0.012-Math.min(heel[1],toe[1]);
    const A=new V3(F.x,baseY+F.y,F.z),fw=new V3(fd[0],0,fd[1]);
    o.feet[f]={F,A,fw,heel,toe,baseY,k:clamp(1-F.y/0.1,0,1)};
  }
  const H0=HST-s.sink; let H=H0;
  for(const f of ['L','R']){
    const ft=o.feet[f]; if(ft.k<=0) continue;
    const hx=px+pr[0]*HIPW*sg(f), hz=pz+pr[1]*HIPW*sg(f);
    const d=Math.hypot(hx-ft.A.x,hz-ft.A.z); const maxH=ft.baseY+Math.sqrt(Math.max(0,(LEG*0.995)**2-d*d));
    const def=H0-maxH, e=0.014, soft=def<=0?0:def<e?def*def/(2*e):def-e/2;   // soft knee in the drop so the pelvis never jerks
    if(soft>0){const cand=H0-ft.k*soft; if(cand<H) H=cand;}
  }
  const Pv=new V3(px,H,pz); o.pelvis=Pv; o.pyaw=pyaw;
  const PR=new V3(pr[0],0,pr[1]);
  for(const f of ['L','R']){
    const ft=o.feet[f]; const hip=Pv.clone().add(PR.clone().multiplyScalar(HIPW*sg(f)));
    const pole=hip.clone().add(ft.fw.clone().multiplyScalar(1.0)).add(PR.clone().multiplyScalar(0.12*sg(f)));
    const r=ik(hip,ft.A,THIGH,SHIN,pole,0.995);
    const ank=r.end, up=UP.clone();
    const heelW=ank.clone().add(ft.fw.clone().multiplyScalar(ft.heel[0])).add(up.clone().multiplyScalar(ft.heel[1]));
    const toeW=ank.clone().add(ft.fw.clone().multiplyScalar(ft.toe[0])).add(up.clone().multiplyScalar(ft.toe[1]));
    o.feet[f].hip=hip; o.feet[f].knee=r.mid; o.feet[f].ank=ank; o.feet[f].heelW=heelW; o.feet[f].toeW=toeW;
  }
  const tf=dirv(s.yaw),tr=dirv(s.yaw+90),T3=new V3(tf[0],0,tf[1]),R3=new V3(tr[0],0,tr[1]);
  const lam=s.lean*D2R, spine=UP.clone().multiplyScalar(Math.cos(lam)).add(T3.clone().multiplyScalar(Math.sin(lam)));
  const Zf=T3.clone().multiplyScalar(Math.cos(lam)).sub(UP.clone().multiplyScalar(Math.sin(lam)));
  const S=Pv.clone().add(spine.clone().multiplyScalar(0.47));
  o.chest=Pv.clone().add(spine.clone().multiplyScalar(0.26)); o.S=S;
  o.neck=Pv.clone().add(spine.clone().multiplyScalar(0.56));
  o.head=Pv.clone().add(spine.clone().multiplyScalar(0.68)).add(Zf.clone().multiplyScalar(0.015));
  o.T3=T3; o.R3=R3; o.spine=spine; o.Zf=Zf;
  { const g=(s.gz||0)*D2R, c=Math.cos(g), sn=Math.sin(g); o.HF=Zf.clone().multiplyScalar(c).add(R3.clone().multiplyScalar(sn)).normalize(); o.HR=R3.clone().multiplyScalar(c).sub(Zf.clone().multiplyScalar(sn)).normalize(); }
  for(const f of ['L','R']){
    const h=s.H[f]; const sh=S.clone().add(R3.clone().multiplyScalar(SHW*sg(f))).add(spine.clone().multiplyScalar(-0.02));
    const tgt=S.clone().add(R3.clone().multiplyScalar(h.p[0])).add(spine.clone().multiplyScalar(h.p[1])).add(Zf.clone().multiplyScalar(h.p[2]));
    const pole=sh.clone().add(R3.clone().multiplyScalar(0.35*sg(f))).add(spine.clone().multiplyScalar(-1)).add(Zf.clone().multiplyScalar(-0.3));
    const r=ik(sh,tgt,UPA,FORE,pole,0.97);
    const n=R3.clone().multiplyScalar(h.n[0]).add(spine.clone().multiplyScalar(h.n[1])).add(Zf.clone().multiplyScalar(h.n[2])).normalize();
    o.arms[f]={sh,el:r.mid,wr:r.end,n,shape:h.shape};
  }
  return o;
}

/* ============ flowing motion ============
   Tai chi never stops between postures. Instead of easing in and out of every key pose, each body channel
   follows one continuous monotone spline through all the keys, so the body keeps moving through them.
   The waist leads and the hands follow a moment later. Hands travel on arcs around the shoulder (silk reeling),
   never in straight lines, and are kept out of the torso. The eyes follow the leading hand. */
const FLOW={lagH:0.3, leadY:0.12, breath:6.5, breathAmp:0.012};
function fbTan(dP,hP,dN,hN){ if(!(dP*dN>0)) return 0; return 3*(hP+hN)/((2*hN+hP)/dP+(hN+2*hP)/dN); }
function herm(t,get){
  const K=FORM.keys; t=clamp(t,0,FORM.total); const j=findKey(t);
  if(j===0) return get(K[0]);
  const a=K[j-1],b=K[j],h=b.d||1e-6, s=clamp((t-b.t0)/h,0,1);
  const p0=get(a),p1=get(b),d1=(p1-p0)/h; let m0=0,m1=0;
  if(Math.abs(p1-p0)>1e-7){
    if(j>=2){const d0=(p0-get(K[j-2]))/(a.d||1e-6); m0=fbTan(d0,a.d||1e-6,d1,h);}
    if(j+1<K.length){const c=K[j+1],d2=(get(c)-p1)/(c.d||1e-6); m1=fbTan(d1,h,d2,c.d||1e-6);}
  }
  const s2=s*s,s3=s2*s;
  return (2*s3-3*s2+1)*p0+(s3-2*s2+s)*h*m0+(-2*s3+3*s2)*p1+(s3-s2)*h*m1;
}
// hand target relative to its shoulder, in spherical form: [reach, azimuth (deg, + = outward), elevation (deg)]
function handSph(h,f){
  const x=(h[0]-SHW*sg(f))*sg(f), y=h[1]+0.02, z=h[2], d=Math.max(1e-4,Math.hypot(x,y,z));
  return [d, Math.atan2(x,z)/D2R, Math.asin(clamp(y/d,-1,1))/D2R];
}
// Hand knots. Where the hands wait through one key (usually a step) and then change within the same movement,
// that wait is dropped so the arms keep travelling while the foot steps and arrive together with the weight.
function handKnots(){
  if(FORM._hk) return FORM._hk;
  const K=FORM.keys, out={};
  const same=(a,b)=>a[3]===b[3]&&(a[4]||'')===(b[4]||'')&&Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2])<1e-4;
  for(const f of ['L','R']){
    const kn=[];
    K.forEach((k,j)=>{
      const h=k.H[f];
      if(j>0&&j<K.length-1&&k.d<=2.2&&same(h,K[j-1].H[f])&&!same(K[j+1].H[f],h)&&FORM.keyMove[j]===FORM.keyMove[j+1]) return;
      const sp=handSph(h,f), n=palmVec(h[3],f);
      kn.push({t:k.t1,v:[sp[0],sp[1],sp[2],n[0],n[1],n[2]],shape:h[4]||'p'});
    });
    // Catmull-Rom style tangents: where a hand reverses direction it rounds the turn with a small circle
    // instead of stopping dead (in tai chi, the end of one movement is the start of the next). Holds stay still.
    const held=(a,b)=>a.v.every((x,i)=>Math.abs(x-b.v[i])<1e-6);
    kn.forEach((k,i)=>{ const P=kn[i-1],N=kn[i+1];
      k.m=(!P||!N||held(P,k)||held(k,N))?[0,0,0,0,0,0]:k.v.map((x,c)=>0.9*(N.v[c]-P.v[c])/((N.t-P.t)||1e-6)); });
    out[f]=kn;
  }
  return FORM._hk=out;
}
function hermK(kn,t,i){
  let lo=0,hi=kn.length-1; if(t<=kn[0].t) return kn[0].v[i]; if(t>=kn[hi].t) return kn[hi].v[i];
  while(hi-lo>1){const m=(lo+hi)>>1; if(kn[m].t<=t) lo=m; else hi=m;}
  const A=kn[lo],B=kn[hi],h=B.t-A.t||1e-6,s=(t-A.t)/h,p0=A.v[i],p1=B.v[i],m0=A.m[i],m1=B.m[i];
  const s2=s*s,s3=s2*s;
  return (2*s3-3*s2+1)*p0+(s3-2*s2+s)*h*m0+(-2*s3+3*s2)*p1+(s3-s2)*h*m1;
}
function shapeAt(kn,t){ let lo=0,hi=kn.length-1; if(t<=kn[0].t) return kn[0].shape; if(t>=kn[hi].t) return kn[hi].shape;
  while(hi-lo>1){const m=(lo+hi)>>1; if(kn[m].t<=t) lo=m; else hi=m;} return t<(kn[lo].t+kn[hi].t)/2?kn[lo].shape:kn[hi].shape; }
function flowHand(t,f){
  const kn=handKnots()[f], th=t-FLOW.lagH;
  let d=hermK(kn,th,0), az=hermK(kn,th,1), el=hermK(kn,th,2);
  d*=1+FLOW.breathAmp*Math.sin(t*2*Math.PI/FLOW.breath);           // soft breathing: the arms open and close very slightly
  const ce=Math.cos(el*D2R);
  let x=SHW*sg(f)+sg(f)*d*ce*Math.sin(az*D2R), y=-0.02+d*Math.sin(el*D2R), z=d*ce*Math.cos(az*D2R);
  // keep the hands outside the torso: a soft column around the spine from the hips to the chest
  if(y>-0.72 && y<0.05){ const cz=z+0.03, r=Math.hypot(x,cz), R=0.165;
    if(r<R){ const ux=r>1e-4?x/r:0, uz=r>1e-4?cz/r:1; x=ux*R; z=uz*R-0.03; } }
  let n=[3,4,5].map(i=>hermK(kn,th,i)); const nl=Math.hypot(n[0],n[1],n[2]);
  if(nl<0.2) n=[0,-1,0]; else n=n.map(v=>v/nl);
  return {p:[x,y,z],n,shape:shapeAt(kn,th)};
}
function sampleFlow(t){
  const K=FORM.keys; t=clamp(t,0,FORM.total); const j=findKey(t); const b=K[j], a=K[Math.max(0,j-1)];
  const u=b.d>0?clamp((t-b.t0)/b.d,0,1):1;
  const s=interp(j===0?b:a,b,u);                                     // feet keep their own step timing
  s.wL=clamp(herm(t,k=>k.wL),0,1); s.sink=herm(t,k=>k.sink); s.lean=herm(t,k=>k.lean);
  s.yaw=herm(t+FLOW.leadY,k=>k.yaw);                                 // the waist leads
  s.H={L:flowHand(t,'L'),R:flowHand(t,'R')};                          // the hands follow
  // the eyes follow the leading hand (the one further forward and higher)
  let wsum=0,asum=0;
  for(const f of ['L','R']){ const p=s.H[f].p; if(p[2]<0.12) continue; const w=Math.exp(9*(p[2]+0.6*p[1])); wsum+=w; asum+=w*Math.atan2(p[0],p[2])/D2R; }
  s.gz=wsum>0?clamp(0.55*asum/wsum,-24,24):0;
  return s;
}


return {DRILLS,DEF,FAM,SAFE,LOAD,buildForm,solve,sampleFlow,blendStates,findKey,PTS,CLK,cIdx,CL,dirv,angDiff,norm360,clamp,lerp,sg,oth,get FORM(){return FORM;},setForm(f){FORM=f;}};
}
