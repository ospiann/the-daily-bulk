// The paper in Mexican Spanish. Same exports as texts.js; the jokes are adapted, not translated.
// Exercise names come from Hevy in any language, so no article or adjective may depend on their gender.
// The reader is never "el" or "la": "atleta" and "tú" work for everyone.

import { cap, exTextWith, formatWeight, roundTonnes } from './texts.js';

const ONES = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce',
  'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós',
  'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const TENS = [, , , 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const HUNDREDS = [, 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

// 0-999, counting on its own: "veintiuno"
function words(n) {
  if (n < 30) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ' y ' + ONES[n % 10] : '');
  if (n === 100) return 'cien';
  return HUNDREDS[Math.floor(n / 100)] + (n % 100 ? ' ' + words(n % 100) : '');
}
// Before a noun: "veintiún entrenos", "veintiuna semanas", "doscientas series"
const masc = n => words(n).replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');
const fem = n => words(n).replace(/uno$/, 'una').replace(/cientos/, 'cientas').replace(/quinientos/, 'quinientas');

const noun = (n, one, many = one + 's') => n === 1 ? one : many;
const count = (n, one, many) => `${n} ${noun(n, one, many)}`;
const inWords = (n, one, many) => `${masc(n)} ${noun(n, one, many)}`;
const weeksInWords = n => `${fem(n)} ${noun(n, 'semana')}`;

const MUSCLES = {
  chest: 'pecho', shoulders: 'hombros', biceps: 'bíceps', triceps: 'tríceps', forearms: 'antebrazos', abdominals: 'abdomen',
  quadriceps: 'cuádriceps', hamstrings: 'femorales', glutes: 'glúteos', calves: 'pantorrillas', abductors: 'abductores',
  adductors: 'aductores', lats: 'dorsales', traps: 'trapecios', upper_back: 'espalda alta', lower_back: 'espalda baja', neck: 'cuello'
};
export const muscleName = muscle => MUSCLES[muscle] ?? muscle.replaceAll('_', ' ');
const PLURAL_MUSCLES = ['shoulders', 'forearms', 'hamstrings', 'glutes', 'calves', 'abductors', 'adductors', 'lats', 'traps'];
const verb = (muscle, one, many) => PLURAL_MUSCLES.includes(muscle) ? many : one;

const GEAR = {
  barbell: 'la barra', dumbbell: 'la mancuerna', cable: 'la polea', machine: 'la máquina', kettlebell: 'la kettlebell',
  plate: 'el disco', resistance_band: 'la banda', suspension: 'las correas', none: 'el piso', other: 'el disco'
};
const gearNoun = equipment => GEAR[equipment] ?? GEAR.plate;
const contract = text => text.replace(/\b(a|de) el\b/g, (_, word) => word === 'a' ? 'al' : 'del');

const and = title => /^(i|hi(?!e))/i.test(title) ? 'e' : 'y';

// With its article: "la 1:05 p. m.", "las 6:42 p. m.", always in one line
function clock(minute) {
  const hour = Math.floor(minute / 60), twelve = hour % 12 || 12;
  return { article: twelve === 1 ? 'la' : 'las', time: `${twelve}:${String(minute % 60).padStart(2, '0')}\u00a0${hour < 12 ? 'a.' : 'p.'}\u00a0m.` };
}

const NEWS = {
  'same-weight-5': [{
    light: ({ weeks, exercise, loads }) => [
      loads ? `${cap(weeksInWords(weeks))} después, atleta local vuelve al mismo peso`
        : `Atleta local cumple ${weeksInWords(weeks)} con el mismo peso`,
      contract(`Fuentes cercanas a ${gearNoun(exercise.equipment)} describen el ambiente como "familiar".`)],
    hevy: ({ weeks }) => [
      'El peso ya tramitó la residencia permanente',
      `${cap(weeksInWords(weeks))}. Para esto estudié periodismo.`]
  }],
  'same-weight-8': [{
    light: ({ weeks }) => [
      `Mismo peso, semana ${weeks}. La prensa ya dejó de preguntar`,
      'En lugar de la conferencia, se transmitió una grabación de la anterior.'],
    hevy: ({ exercise }) => {
      const gear = gearNoun(exercise.equipment), many = gear.startsWith('las');
      return [
        `Científicos confirman: ${gear} ya ${many ? 'son' : 'es'} un muro de carga`,
        `Pedí una declaración. ${cap(gear)} ${many ? 'tuvieron' : 'tuvo'} más que decir.`];
    }
  }],
  'legs-missing': [{
    light: ({ weeks }) => [`Piernas suman ${weeksInWords(weeks)} desaparecidas`,
      'El club mantiene "la esperanza" de cara a la próxima jornada.'],
    hevy: ({ weeks }) => [`El día de pierna ya es un caso sin resolver. ${count(weeks, 'semana')} sin pistas`,
      'Tengo un corcho. Tengo hilo rojo. No tengo ni una sentadilla.']
  }, {
    light: ({ weeks }) => [`La búsqueda de las piernas entra en su semana ${weeks}`,
      'Voluntarios revisaron detrás de la prensa de piernas. Nadie había pasado por ahí.'],
    hevy: ({ weeks }) => [`Semana ${weeks} sin piernas. Los testigos ya no hablan`,
      'El rack de sentadillas pidió un abogado.']
  }, {
    light: ({ weeks }) => [`El club guarda un minuto de silencio por la semana ${weeks} sin piernas`,
      'Las pantorrillas pidieron uno aparte.'],
    hevy: ({ weeks }) => [`${cap(weeksInWords(weeks))}. Pegué carteles de "Se busca" para el día de pierna`,
      'La prensa de piernas vio la foto y preguntó quién era.']
  }],
  'long-workout': [{
    light: ({ sets, minutes }) => [`${count(sets, 'serie')} en ${count(minutes, 'minuto')}. Los jueces siguen sin entender`,
      'El partido se fue a tiempo extra. Y luego a otro tiempo extra.'],
    hevy: ({ sets, minutes }) => [`${count(sets, 'serie')}. ${count(minutes, 'minuto')}. El entreno ya va en el tercer acto`,
      'Hice la cuenta dos veces. Me enojé las dos.']
  }],
  'many-exercises': [{
    light: ({ count: n }) => ['Reportan que atleta le teme al compromiso', `Probó ${count(n, 'ejercicio nuevo', 'ejercicios nuevos')} una sola vez y no volvió a llamarlos.`],
    hevy: ({ count: n }) => [`${cap(inWords(n, 'ejercicio nuevo', 'ejercicios nuevos'))}. Ninguno llegó a la segunda cita`,
      `Entrevisté a los ${words(n)}. Ninguno sabía de los demás.`]
  }],
  'muscle-overload': [{
    light: ({ muscle, sets }) => [`${cap(muscleName(muscle))} ${verb(muscle, 'recibe', 'reciben')} carta de amor de ${count(sets, 'serie')} en una sola sesión`,
      'Los demás músculos prefirieron no declarar.'],
    hevy: ({ muscle, sets }) => [`${count(sets, 'serie')} de ${muscleName(muscle)}. Los rendimientos decrecientes ya formaron sindicato`,
      'Documentos filtrados revelan quién es el favorito. Ya lo sabíamos.']
  }, {
    light: ({ muscle, sets }) => [`${cap(muscleName(muscle))} ${verb(muscle, 'suma', 'suman')} ${count(sets, 'serie')} en un entreno`,
      'Al parecer, el coach olvidó que tenía banca.'],
    hevy: ({ muscle, sets }) => [`${count(sets, 'serie')} de ${muscleName(muscle)} en un entreno`,
      `El mensaje llegó con la primera. Las otras ${sets - 1} ya eran algo personal.`]
  }, {
    light: ({ muscle, sets }) => [`${cap(muscleName(muscle))} ${verb(muscle, 'asiste', 'asisten')} a junta de ${count(sets, 'serie')}`,
      'Los asistentes coinciden en que pudo ser un correo.'],
    hevy: ({ muscle, sets }) => [`Conté ${count(sets, 'serie')} de ${muscleName(muscle)}`,
      'Se me acabaron los dedos. Tuve que usar los del fotógrafo.']
  }],
  streak: [{
    light: ({ weeks }) => [`Atleta cumple ${noun(weeks, '1 semana', `${weeks} semanas seguidas`)} entrenando`, 'El sillón no quiso dar declaraciones.'],
    hevy: ({ weeks }) => [`${cap(weeksInWords(weeks))} sin faltar`, 'Llevo todo este tiempo vigilando tu sillón. No llegó nadie.']
  }],
  tonnage: [{
    light: ({ tonnes }) => [`Atleta mueve ${count(roundTonnes(tonnes), 'tonelada')}`, 'Todo regresó a su lugar de origen'],
    hevy: ({ tonnes }) => [`${count(roundTonnes(tonnes), 'tonelada')} en movimiento. No se entregó nada`, 'Ya hablé con el sindicato de transportistas.']
  }],
  'same-time': [{
    light: ({ minute }) => [`Atleta llega a ${clock(minute).article} ${clock(minute).time} otra vez`, 'La ciudad ya ajusta sus relojes con su llegada.'],
    hevy: ({ minute }) => [`${clock(minute).time} Siempre`, 'No necesito vigilarte. Necesito un pasatiempo.']
  }],
  'same-reps': [{
    light: ({ reps }) => [`Atleta se detiene en ${count(reps, 'repetición', 'repeticiones')} otra vez`, `La número ${words(reps + 1)} sigue siendo un rumor.`],
    hevy: ({ reps }) => [`Científicos creen que nadie te ha hablado del número ${reps + 1}`,
      `${cap(fem(reps))} ${noun(reps, 'repetición', 'repeticiones')}. Otra vez. Ya mandé tarjetas con los números.`]
  }],
  'max-rpe': [{
    light: () => ['Casi todas las series, calificadas como esfuerzo máximo', 'Los analistas solicitan un segundo número.'],
    hevy: () => ['Calificaste casi todas tus series con RPE 10', 'Tu escala tiene un solo número.']
  }],
  'one-set': [{
    light: () => ['Cada ejercicio se quedó en una serie', 'El público exige otra.'],
    hevy: () => ['Una serie de cada ejercicio', 'Saludaste de mano a todas las máquinas y te fuiste.']
  }],
  superset: [{
    light: ({ exercises: [a, b] }) => [`Captan juntos otra vez a ${a.title} ${and(b.title)} ${b.title}`, 'Ambos niegan los rumores.'],
    hevy: () => ['Siempre en la misma superserie', 'Tengo una fuente dentro de la estación de poleas.']
  }],
  favorite: [{
    light: ({ exercise }) => [`Nombran a ${exercise.title} empleado del mes`, 'Otra vez'],
    hevy: ({ exercise }) => [`${exercise.title} gana otra vez`, `Exigí una auditoría. La auditoría la dirige ${exercise.title}.`]
  }, {
    light: ({ exercise }) => [`${exercise.title} renueva contrato por un mes más`,
      'Ningún otro ejercicio fue invitado a la negociación.'],
    hevy: ({ exercise, sessions }) => [`${exercise.title}. ${cap(fem(sessions))} ${noun(sessions, 'vez', 'veces')} en 28 días`,
      'He visto matrimonios con menos contacto.']
  }, {
    light: ({ exercise, months }) => [`${exercise.title} suma ${inWords(months, 'mes', 'meses')} en la cima de la tabla`,
      'El resto habla de una temporada de reconstrucción.'],
    hevy: ({ exercise }) => [`${exercise.title} sigue siendo tu número uno`,
      'Encuesté a los demás ejercicios. Pidieron anonimato.']
  }],
  'warmup-headliner': [{
    light: ({ warmups, sets }) => [`El calentamiento le gana al entreno, ${warmups}–${sets}`, 'El entreno ya pidió la revancha.'],
    hevy: ({ warmups, sets }) => [`${count(warmups, 'serie')} de calentamiento. ${count(sets, 'serie efectiva', 'series efectivas')}`,
      'Te pasaste todo el entreno preparándote para el entreno.']
  }],
  'shorter-week': [{
    light: ({ minutes }) => [`Entrenos promedian ${count(minutes, 'minuto')}, los más cortos en ocho semanas`, 'La afición le ganó al tráfico de regreso.'],
    hevy: ({ minutes }) => [`${count(minutes, 'minuto')} por entreno. Tu semana más corta en ocho`, 'Apenas había encontrado estacionamiento.']
  }],
  'fewer-days': [{
    light: ({ workouts, usual }) => [`${cap(inWords(workouts, 'entreno'))} esta semana, lejos de los ${words(usual)} de siempre`,
      'Las mancuernas dicen que descansaron muy bien.'],
    hevy: ({ workouts, usual }) => [`${cap(inWords(workouts, 'entreno'))} en lugar de ${words(usual)}`,
      `Llevé botana para ${words(usual)}. No voy a hacer preguntas.`]
  }],
  'new-lineup': [{
    light: ({ fresh }) => [`Se abre el mercado de fichajes: ${noun(fresh, 'llega', 'llegan')} ${inWords(fresh, 'ejercicio')} en una semana`,
      'El resto del plantel se enteró por este periódico.'],
    hevy: ({ fresh, total }) => [
      `${cap(words(fresh))} de tus ${count(total, 'ejercicio')} no ${noun(fresh, 'estaba', 'estaban')} aquí el mes pasado`,
      'Apenas me había aprendido los nombres de todos.']
  }],
  'milestone-workout': [{
    light: ({ number }) => [`Atleta completa su entreno número ${number}`,
      'La ceremonia se pospuso para que nadie perdiera su siguiente serie.'],
    hevy: ({ number }) => [`Entreno número ${number}`, 'Los he cubierto todos. Nadie me lo pidió.']
  }],
  'picked-last': [{
    light: ({ exercise, workouts }) => [`Dejan a ${exercise.title} para el final: ${inWords(workouts, 'entreno')} al hilo`,
      'Ya ni se amarra las agujetas.'],
    hevy: ({ exercise, workouts }) => [`${exercise.title} va al final. ${cap(inWords(workouts, 'entreno'))} al hilo`,
      'Le pregunté cómo se siente. Me dijo: "¿Ya me toca?"']
  }],
  'busiest-week': [{
    light: ({ sets }) => [`${count(sets, 'serie')} en una semana, el máximo en ocho semanas`, 'El estadio dejó las luces encendidas por respeto.'],
    hevy: ({ sets }) => [`${count(sets, 'serie')} esta semana. Tu máximo en ocho`, 'Yo vivo de contarlas. Quiero un aumento.']
  }],
  'longest-workout': [{
    light: ({ minutes }) => [`Entreno llega a ${count(minutes, 'minuto')}, el más largo en 20 sesiones`,
      'El himno nacional se tocó por segunda vez.'],
    hevy: ({ minutes }) => [`${count(minutes, 'minuto')}. Tu entreno más largo en 20 sesiones`, 'Cuando llegué era joven.']
  }],
  'quiet-week': [{
    light: () => ['Semana sin incidentes', 'Crisis en la redacción.'],
    hevy: () => ['No encontré nada. NADA', '¿Sabes lo que eso le hace a un periodista?']
  }],
  pr: [{
    light: () => ['Atleta demuestra progreso medible por accidente', 'Los observadores elogiaron el resultado y preguntaron quién lo autorizó.'],
    hevy: () => ['Nuevo PR. Las autoridades exigen un recuento', 'Ya tenía lista toda una denuncia. Gracias por arruinarla.']
  }, {
    light: ({ exercise }) => [`${exercise.title} alcanza su máximo histórico`, 'Los analistas del mercado se lo atribuyen a levantar pesas.'],
    hevy: ({ exercise }) => [`Nuevo PR en ${exercise.title}. Nadie me avisó`, 'Tenía planes para cenar. Ahora tengo una portada.']
  }, {
    light: ({ exercise, gain }, unit) => [`Piden amablemente al viejo récord de ${exercise.title} que se retire`,
      `Fue escoltado a la salida por ${formatWeight(gain, unit)}.`],
    hevy: ({ exercise }) => [`Superaste tu mejor marca en ${exercise.title}`, 'La parte derrotada también eres tú. Ninguna de las dos me contestó.']
  }],
  'pr-month': [{
    light: ({ records }) => [`${noun(records, 'Va', 'Van')} ${inWords(records, 'récord')} en un mes`, 'Quien graba las placas ya pidió horas extra.'],
    hevy: ({ records }) => [`${cap(inWords(records, 'PR'))} en un mes`, 'Se me acaban los insultos. Espero que estés feliz.']
  }, {
    light: ({ records }) => [`${cap(inWords(records, 'récord'))} en un mes. La vitrina de trofeos tramita permiso de construcción`,
      'A los vecinos les preocupa la altura.'],
    hevy: ({ records }) => [`${cap(inWords(records, 'PR'))} en 28 días. Ya no tengo adjetivos`,
      'Mi editor sugirió "pesado". Lo estoy pensando.']
  }, {
    light: ({ records }) => [`Reimprimen el libro de récords: ya van ${words(records)} en un mes`,
      'La imprenta ya ni cierra el archivo.'],
    hevy: ({ records }) => [`PR número ${records} del mes. Traje un sello`,
      'Llenar el formulario a mano ya me lastimaba la muñeca.']
  }],
  'comeback-pr': [{
    light: ({ exercise, days }) => [`${exercise.title} vuelve tras ${count(days, 'día')} y rompe su récord histórico`,
      'Las autoridades revisan si entrenar es necesario.'],
    hevy: ({ exercise, days }) => [`${count(days, 'día')} sin ${exercise.title}. Luego, un récord`,
      'Yo ignoré mi novela por años. No mejoró.']
  }, {
    light: ({ exercise }) => [`${exercise.title} sale del retiro e impone récord`, 'La gira de despedida fue cancelada.'],
    hevy: ({ exercise, days }) => [`${count(days, 'día')} sin aparecer y ${exercise.title} impone récord`,
      'Yo falté dos días y olvidé mi contraseña.']
  }, {
    light: ({ exercise, days }) => [`${exercise.title} impone récord en su primer día de regreso`,
      `Sus rivales exigen saber qué hizo durante ${count(days, 'día')}.`],
    hevy: ({ exercise, days }) => [`${exercise.title} volvió después de ${count(days, 'día')} y rompió el récord`,
      'No quiere decir dónde estuvo. Ya le sigo la pista.']
  }],
  'pr-flood': [{
    light: ({ records }) => [`${noun(records, 'Cae', 'Caen')} ${count(records, 'récord histórico', 'récords históricos')} de peso en una semana`,
      'Los anteriores ni alcanzaron a desempacar.'],
    hevy: ({ records }) => [`${count(records, 'PR histórico', 'PRs históricos')} de peso en una semana`,
      'Esto ya no es un periódico. Es tu club de fans, y yo llevo las cuentas.']
  }],
  'tiny-pr': [{
    light: ({ exercise, gain }, unit) => [`Cae el récord de ${exercise.title} por ${formatWeight(gain, unit)}`,
      'Los jueces lo confirmaron con lupa.'],
    hevy: ({ gain }, unit) => [`Nuevo PR, por ${formatWeight(gain, unit)}`, 'Mi libreta pesa más. Igual va en portada.']
  }]
};

export const variantsOf = id => NEWS[id].length;

export function newsText(item, tone, unit) {
  const [headline, punch] = NEWS[item.id][(item.variant ?? 1) - 1][tone](item, unit);
  return { headline, punch };
}

export const employeeText = ({ muscle, sets }, tone) => tone === 'light'
  ? { headline: `Empleado de la semana: ${muscleName(muscle)}, con ${count(sets, 'serie')}`, punch: 'El premio son más series.' }
  : { headline: `${count(sets, 'serie')} de ${muscleName(muscle)}. Empleado de la semana`,
    punch: `Pregunté quién votó. Fuiste tú. ${sets === 1 ? 'Una vez' : `Las ${sets} veces`}.` };

export const wantedText = ({ title, days }, tone) => tone === 'light'
  ? { headline: `¿Has visto a ${title}? Último entreno: hace ${count(days, 'día')}`, punch: 'Acércate despacio. Puede preguntarte dónde estabas.' }
  : { headline: `Se busca: ${title}. ${count(days, 'día')} sin aparecer`, punch: 'Está en tu gym. Ha estado ahí todo el tiempo.' };

const QUESTIONS = {
  21: () => '¿Cómo están las cosas entre ustedes?',
  45: t => `Ya son ${t.days} días. ¿Cómo lo llevas?`,
  90: () => '¿Ves posible un regreso?',
  180: t => `Ya van ${t.six} meses. ¿Sigues viendo al equipo?`,
  365: t => `Ya ${t.years === 1 ? 'pasó' : 'pasaron'} ${t.aYear}. ¿Algún arrepentimiento?`,
  back: () => '¿Qué se siente volver?'
};

const ANSWERS = {
  arms: {
    21: 'La verdad, no entiendo. Yo pensaba que todo iba bien.',
    45: 'Sigo calentando todos los días. Ya sabes, por si acaso.',
    90: 'Nos estamos dando un tiempo. Eso le digo a la gente.',
    180: 'Claro que veo todas las sesiones. Desde el rack. En silencio.',
    365: 'Ninguno. ¿Por qué? ¿Te dijeron algo de mí?',
    back: 'Siempre tuve fe. Pregúntale a quien quieras. No paraba de hablar de eso.'
  },
  legs: {
    21: 'No me molesta. Anota eso. No me molesta.',
    45: 'Yo era la base de ese programa. Búscalo.',
    90: 'Ya lo superé. Siguiente pregunta. Dije siguiente pregunta.',
    180: 'No. Solo me sé todas las sesiones de memoria, por casualidad.',
    365: 'Uno. Debí renunciar primero.',
    back: 'Qué curioso. De repente todos necesitan piernas.'
  },
  chest: {
    21: 'No me preocupa. La gente viene por mí.',
    45: 'Seamos honestos: en una fiesta nadie pregunta por las elevaciones laterales.',
    90: 'Todo equipo tiene su año de reconstrucción. El suyo empezó cuando me fui.',
    180: '¿Siguen siendo un equipo? ¿Sin mí? Qué bien por ellos.',
    365: '¿Mío? No. ¿De ellos? ¿Cuánto dura esta entrevista?',
    back: 'Nunca lo dudé. Ya tenía lista esta entrevista.'
  },
  shoulders: {
    21: 'Nos estancamos. Pasa. Estamos trabajando en eso.',
    45: 'Los números no lo muestran, pero siento que estoy a nada de dar el salto.',
    90: 'He tenido tiempo para reflexionar. La próxima temporada es la nuestra.',
    180: 'Le he echado muchas ganas. Todavía no se nota. Nadie lo nota.',
    365: 'Ninguno. Todo va según el plan. El plan es largo.',
    back: 'Este es el año. El año pasado dije lo mismo, pero este es el año.'
  },
  others: {
    21: '¿Quién? Ah, claro. Sí, entrenamos juntos. Creo.',
    45: 'Perdón, ¿de qué atleta hablamos?',
    90: 'Conozco a mucha gente. Tendrías que enseñarme una foto.',
    180: '¿Cuál equipo?',
    365: 'Para arrepentirme tendría que acordarme de algo.',
    back: 'Qué gusto que por fin nos presenten.'
  }
};

const MESSAGES = {
  arms: {
    21: t => `Ya son ${t.days} días. ¿Hay alguien más?`,
    45: t => `Todavía tengo ${t.byReps ? 'tu número de reps' : 'tu peso favorito'} en mis notas. Pudiste decir adiós.`,
    90: () => 'Le dije a todos que andabas sin tiempo. Ya dejaron de preguntar.',
    180: t => `${t.Six} meses. Me prometí no escribirte. Y mírame.`,
    365: t => `¡Feliz aniversario atrasado! ${t.OneYear} sin hablarnos. Te hice una playlist.`,
    back: () => 'Volviste. Yo ni me moví del rack.'
  },
  legs: {
    21: t => `${t.days} días. No es que los esté contando.`,
    45: () => 'Yo cargué con toda esta relación. Lo sabes.',
    90: () => 'Deja de decirle a la gente que entrenábamos juntos.',
    180: t => `${t.Six} meses. He tenido otras ofertas.`,
    365: t => `${t.OneYear}. Te guardé tu lugar. Por puro coraje.`,
    back: () => 'Ah, AHORA sí te acuerdas de mi nombre.'
  },
  chest: {
    21: t => `${t.days} días sin mí. Estrategia arriesgada.`,
    45: () => 'La gente te sigue preguntando por mí, ¿verdad?',
    90: t => `${t.days} días. Seguro todavía le cuentas a la gente lo nuestro.`,
    180: t => `${t.Six} meses. Debe cansar mucho fingir que no me extrañas.`,
    365: t => `${t.OneYear} sin mí y todavía te presentas con mis números.`,
    back: () => 'Siempre vuelven.'
  },
  shoulders: {
    21: () => 'Sé que nos estancamos. Puedo cambiar.',
    45: t => `¿Y si lo intentamos otra vez, con ${t.byReps ? 'una repetición más' : 'tantito más peso'}? Sin presión.`,
    90: () => 'He trabajado en mí. Esta vez sí vamos a progresar. Lo prometo.',
    180: t => `${t.Six} meses de descanso me cayeron bien. Ya puedo progresar. ¿Y tú?`,
    365: t => `Ya ${t.years === 1 ? 'pasó' : 'pasaron'} ${t.aYear}. Nueva versión de mí. ${t.byReps ? 'Mismas reps' : 'Mismo peso'}, pero nueva versión.`,
    back: t => 'Esta vez es diferente.' + (t.sameLoad ? ` (${t.byReps ? 'Son las mismas reps' : 'Es el mismo peso'}.)` : '')
  },
  others: {
    21: t => `Hola, soy ${t.title}. ¿Nos conocimos en el gym?`,
    45: t => `Soy ${t.title} otra vez. ¿Cambiaste de número?`,
    90: () => 'Este número ya no intentará contactarte.',
    180: () => '¿Quién eres? Te tengo en mis contactos como "Gym, creo".',
    365: () => '¡Feliz cumpleaños! Perdón, me equivoqué de persona.',
    back: () => 'Perdón, ¿quién eres?'
  }
};

const VERSION = {
  barbell: 'la versión con barra', dumbbell: 'la versión con mancuernas', cable: 'la versión en polea', machine: 'la versión en máquina',
  kettlebell: 'la versión con kettlebell', plate: 'la versión con disco', resistance_band: 'la versión con banda',
  suspension: 'la versión en suspensión', none: 'la versión sin equipo', other: 'la otra versión'
};
const THINGS = {
  barbell: 'una barra', dumbbell: 'mancuernas', cable: 'una polea', machine: 'una máquina', kettlebell: 'una kettlebell',
  plate: 'un disco', resistance_band: 'una banda', suspension: 'correas', none: 'el piso', other: 'eso, lo que sea'
};

const LEAKED = 'FILTRADO: los mensajes que no querían que leyeras';

function cousinText({ exercise, cousin, days, sessions }, tone) {
  const version = VERSION[cousin.equipment] ?? VERSION.other;
  const things = THINGS[cousin.equipment] ?? THINGS.other;
  if (tone === 'light') {
    return {
      intro: `${exercise.title} rompe el silencio`,
      question: null,
      answer: contract(`Solo quiero saber qué tiene ${version} que yo no tenga. Además de ${things}.`)
    };
  }
  return {
    intro: LEAKED,
    messages: [{ day: days, text: `${count(sessions, 'sesión', 'sesiones')} con ${version}. ¿Qué tiene que yo no tenga? No me digas que ${things}.` }]
  };
}

export const exText = exTextWith({
  QUESTIONS, ANSWERS, MESSAGES, LEAKED, cousinText,
  opensUp: title => `${title} rompe el silencio`,
  tellsTime: /\bmeses|\baño/i,
  timeWords: (days, months, years) => {
    const span = inWords(years, 'año');
    return { days, years, six: words(months), Six: cap(words(months)), OneYear: cap(span), aYear: span };
  }
});

export function openingText(workouts, tone) {
  const line = tone === 'light' ? 'La cobertura completa empieza ahora.'
    : workouts === 1 ? 'Yo estuve ahí.' : `Estuve en los ${words(workouts)}.`;
  return { count: count(workouts, 'entreno'), line };
}

export const CORRECTION = 'Fe de erratas: la semana pasada reportamos piernas desaparecidas. Ya aparecieron.';
export const QUIET_DAYS = 'Días tranquilos en el gym. La redacción seguirá aquí cuando regreses.';
export const NEW_ACCOUNT = 'Nuestros reporteros acaban de llegar. Registra unos cuantos entrenos más.';

const dates = new Intl.DateTimeFormat('es-MX', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

// Fixed text of the screens and the player. Same keys as UI in texts.js.
export const UI = {
  sections: { news: 'Última Serie', records: 'Orgullo y PRjuicio', exes: 'Los EXpedientes', report: 'Rep-ortaje' },
  weekDates: (start, end) => dates.formatRange(start, end),
  days: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
  sample: 'Edición de muestra', weekly: 'Edición semanal',
  yourWeek: 'Tu semana en el gym', trained: 'con entreno',
  week: 'Semana', weekNumber: n => `semana ${n}`, weeks: n => count(n, 'semana'), sets: n => count(n, 'serie'),
  warmup: 'Calentamiento', workout: 'Entreno', thisWeek: 'Esta semana', usual: 'Lo normal',
  legDay: 'Día de pierna', missing: 'Se buscan',
  exclusive: 'Entrevista exclusiva.', backAfter: n => `De vuelta tras ${count(n, 'día')}`,
  notTrained: n => `${count(n, 'día')} sin entrenar`, lastTrained: n => `Último entreno: hace ${count(n, 'día')}`, day: n => `Día ${n}`,
  report: { workouts: n => noun(n, 'Entreno'), sets: n => noun(n, 'Serie'), tonnes: n => noun(n, 'Tonelada') },
  employee: 'Empleado de la semana', mostWanted: 'Más buscado',
  next: 'Próxima edición: lunes', tones: { light: 'Noticiero Suave', hevy: 'Noticiero Hevy' }, readAs: name => `Ver el ${name}`, replay: 'Ver de nuevo',
  madeUp: 'Edición de muestra con datos inventados.',
  credit: 'by ospiann',
  legal: 'Hecho por ospiann. Complemento independiente para Hevy. Hevy no lo opera, patrocina ni respalda.',
  privacy: 'Privacidad',
  pick: 'Elige tu edición', light: 'Cobertura deportiva seria de tu semana.', hevy: 'Misma semana. Menos paciencia.',
  open: 'Abrir', hold: 'Mantén presionado', pause: 'Pausar', play: 'Reproducir', nav: 'Secciones',
  share: 'Compartir', shareAll: 'Compartir todo', making: 'Creando…', makingAll: (a, b) => `Creando ${a} de ${b}…`, shareNow: 'Toca para compartir',
  desk: {
    line: 'Tus entrenos reales, convertidos en un periódico satírico.',
    connect: 'Conectar con Hevy', sample: 'Ver una edición de muestra',
    reads: 'Solo leemos tus entrenos y ejercicios. Nuestro servidor no los guarda.',
    printing: 'Imprimiendo tu edición…', pages: (a, b) => `${a} de ${b} páginas`, retry: 'Intentar otra vez', disconnect: 'Desconectar',
    // avisos: [título, texto]
    denied: ['Sin acceso no hay noticia', 'Rechazaste el acceso en Hevy. Conéctate cuando quieras o mira la edición de muestra.'],
    login: ['No se logró la conexión', 'Hevy no confirmó tu acceso. Intenta conectar otra vez.'],
    session: ['Tu pase de prensa venció', 'Conecta otra vez con Hevy para imprimir tu edición.'],
    limit: ['Demasiados lectores a la vez', 'Hevy no acepta más solicitudes por ahora. Espera 5 minutos e intenta otra vez.'],
    hevy: ['Hevy no contesta', 'No imprimimos tu edición porque falta una parte de tu historial. Intenta más tarde.'],
    setup: ['La redacción aún no tiene teléfono', 'Esta copia de The Daily Bulk no tiene credenciales de Hevy. Puedes ver la edición de muestra.'],
    offline: ['No pudimos desconectarte', 'Revisa tu conexión a internet e intenta otra vez.'],
    disconnected: ['Desconexión completa', 'Tus entrenos ya no están en este navegador. Para revocar también el acceso, abre Hevy y entra en «Apps and AI plugins».']
  }
};
