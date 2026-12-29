// Which drawing of index.html stands for an exercise: the first rule that fits its name, or else its equipment.
// Names come in English from Hevy; the Spanish words are for the exercises that readers create.
const RULES = {
  // whatever the equipment says
  any: [
    ['smith', /smith/],
    ['landmine', /landmine|meadows/],
    ['t-bar', /\bt[ -]?bar\b|barra t\b/],
    ['trap-bar', /trap bar|barra hexagonal/],
    ['wrist-roller', /wrist roller/],
    ['battle-ropes', /battle rope/],
    ['ab-wheel', /\bab wheel|rueda abdominal/],
    ['rings', /\brings?\b|anillas/],
    ['sled', /\bsled\b|trineo/],
    ['sandbag', /sandbag|\bcostal/],
    ['ball', /\bballs?\b|pelota|bal[oó]n/],
    ['jump-rope', /jump rope|saltar la cuerda/],
    ['treadmill', /treadmill|caminadora/],
    ['stairs', /\bstair|escaladora/],
    ['elliptical', /ellipti|el[ií]ptica/],
    ['ski-erg', /ski erg/],
    ['bike', /\bbike|cycling|spinning|bicicleta/],
    ['rower', /rowing machine|m[aá]quina de remos?\b/],
    ['glove', /boxing|\bboxeo/],
    ['goggles', /swimming|nataci[oó]n/],
    ['mountain', /hiking|^climbing|skiing|snowboard|senderismo/],
    ['assisted', /(pull|chin) ?up.*assisted|dip.*assisted/],
    ['box', /box jump|step ups?\b/]
  ],
  barbell: [
    ['preacher', /preacher|predicador/],
    ['ez-bar', /\bez\b|barra z\b|skullcrusher|reverse curl|21s|drag curl|upright/],
    ['bar-pad', /hip thrust|glute bridge/],
    ['incline-press', /incline|inclinad/],
    ['decline-press', /decline|declinad/],
    ['bench-press', /bench press|floor press|press de banca|press banca|seal row/],
    ['deadlift', /deadlift|peso muerto|rack pull|clean|snatch|\brow\b|high pull|jump shrug|good morning/],
    ['squat-rack', /squat|sentadilla|lunge|calf|good morning/]
  ],
  dumbbell: [
    ['dumbbell-incline', /incline|inclinad|supported|preacher|predicador|spider|seated (overhead|shoulder)/],
    ['dumbbell-bench', /bench|banca|chest fly|floor press|squeeze|hex press|decline|seal|skullcrusher|hip thrust/],
    ['dumbbell-upright', /goblet|hammer|martillo|pullover|triceps? ext|snatch|sumo|frog|waiter|side bend/],
    ['dumbbell-pair', /raise|elevaci|fly|lunge|split|deadlift|peso muerto|farmer|carry|shrug|arnold|(overhead|shoulder) press|squat|sentadilla/]
  ],
  kettlebell: [['kettlebell-swing', /swing|snatch|clean|around|halo/]],
  // Hevy files cables, bars and most of the gym under machines
  machine: [
    ['cable-behind', /bayesian|behind the back/],
    ['lat-pulldown', /lat pulldown|jal[oó]n|pulldown \(|vertical traction|lat pull/],
    ['cable-rope', /rope|cuerda|face pull|cable crunch|pull through|overhead triceps|hammer|martillo/],
    ['cable-cross', /low cable fly|lateral raises? \(cable|y raise|elevaci[oó]n(es)? lateral(es)?.*(polea|cable)/],
    ['crossover', /crossover|cruces?\b|(fly|flys|aperturas).*(cable|polea)|bench press \(cable/],
    ['cable-ankle', /cable glute|(abduction|adduction) \(cable|patada.*(polea|cable)/],
    ['cable-pushdown', /push ?down|pressdown|straight arm|triceps extension \(cable|tr[ií]ceps.*polea/],
    ['cable-low', /single arm (curl|lateral)|triceps kickback|front raise|single arm.*(raise|fly)/],
    ['cable-curl', /(curl|upright row|shrug).*(cable|polea)/],
    ['cable-row', /cable row|row.*\(cable|remo.*(polea|cable)|squat row/],
    ['cable', /cable|polea/],
    ['dip-machine', /seated dip|seated triceps press/],
    ['dip-bars', /\bdips?\b|fondos|parallel bars/],
    ['pull-up', /(pull|chin) ?ups?\b|muscle up|dominada/],
    ['squat-rack', /inverted row/],
    ['roman-chair', /hyperext|hiperext|glute ham/],
    ['calf-seated', /seated calf|pantorrillas? sentad/],
    ['leg-press-seated', /calf (press|extension)|leg press horizontal|seated leg press/],
    ['calf-raise', /calf|pantorrilla|shrug/],
    ['leg-press', /leg press|prensa/],
    ['pendulum', /pendulum|p[eé]ndulo/],
    ['belt-squat', /belt squat/],
    ['hack-squat', /squat|hack|sentadilla/],
    ['leg-extension', /leg extension|extensi[oó]n(es)? de (pierna|cu[aá]driceps)/],
    ['leg-curl-seated', /seated leg curl|(femoral|pierna).* sentad/],
    ['leg-curl-standing', /standing leg curl/],
    ['leg-curl', /leg curl|femoral|curl de pierna/],
    ['hip-machine', /(ab|ad)duction|(ab|ad)ucci[oó]n|(ab|ad)uctor/],
    ['hip-thrust', /hip thrust/],
    ['glute-kick', /kick|patada/],
    ['pec-deck', /fly|butterfly|pec deck|aperturas|contractora/],
    ['raise-machine', /raise|elevaci/],
    ['preacher-machine', /curl|triceps ext|predicador/],
    ['shoulder-press', /shoulder press|press de hombro|press militar/],
    ['chest-press-plates', /iso-lateral chest|incline|inclinad|decline/],
    ['chest-press', /chest press|press de pecho/],
    ['row-plates', /iso-lateral|high row|pullover/],
    ['row-machine', /\brow|\bremo/],
    ['crunch-machine', /crunch|torso|back extension/]
  ],
  none: [
    ['pull-up', /(pull|chin) ?ups?\b|dominada|hang\b|hanging|toes to bar|front lever/],
    ['bench', /decline crunch|incline push|dragon flag/],
    ['push-up', /push ?ups?\b|lagartija|flexiones|handstand|l-sit|shoulder taps/],
    ['mat', /crunch|sit up|plank|plancha|bridge|yoga|pilates|stretch|\bab |abdom|\bv up|leg raise|knee raise|heel taps|kicks|bug|bird|superman|hollow|neck|hydrant|twist|clamshell|elbow|floor|dog|nordic|dragonfly|hip thrust|toe touch|spiderman|warm up/]
  ],
  other: [
    ['bench', /decline push|bench dip/],
    ['dumbbell-pair', /farmers/],
    ['wall', /\bwall sit/]
  ]
};
RULES.cable = RULES.machine;

export function drawingOf({ title, equipment }) {
  const name = title.toLowerCase();
  const rule = [...RULES.any, ...(RULES[equipment] ?? [])].find(([, words]) => words.test(name));
  return rule?.[0] ?? (equipment === 'other' ? 'plate' : equipment);
}

export const DRAWINGS = [...new Set(Object.values(RULES).flat().map(([drawing]) => drawing))];
