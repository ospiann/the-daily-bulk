import { ORDER, RECORDS } from '/engine/news.js';
import { variantsOf } from '/engine/texts.js';
import { CHARACTERS, EXAMPLES, MOMENTS } from '/preview/items.js';

const form = document.querySelector('#options');
const list = document.querySelector('#list');
const frame = document.querySelector('#frame');

// Each group is a list of rows: [label, [[button text, selection]]].
const newsRows = ids => ids.map(id => [id, Array.from({ length: variantsOf(id) }, (_, i) => [i + 1, `news:${id}:${i + 1}`])]);
const groups = {
  'Full edition': [['', [['Edición completa', 'full']]]],
  'Barbell Wire': newsRows([...ORDER.filter(id => !RECORDS.includes(id)), 'max-rpe', 'one-set', 'quiet-week']
    .filter((id, i, all) => all.indexOf(id) === i)),
  'PR & Prejudice': newsRows(RECORDS),
  'The Ex Files': CHARACTERS.map(who => [who, [
    ...MOMENTS.map(days => [days, `ex:${who}:${days}:ex`]),
    ['vuelta', `ex:${who}:90:back`],
    ['primo', `ex:${who}:45:cousin`]
  ]]),
  'Rep Report': [['', [['Employee of the Week', 'report:employee'], ['Most Wanted', 'report:wanted']]], ['resumen', [['con corrección', 'report:1'], ['sin corrección', 'report:0']]]],
  'Opening and closing': [['', [['apertura', 'opening'], ['cierre', 'ending']]]]
};

for (const [title, rows] of Object.entries(groups)) {
  const section = document.createElement('section');
  section.innerHTML = `<h2></h2>`;
  section.firstChild.textContent = title;
  for (const [label, buttons] of rows) {
    const row = document.createElement('div');
    row.className = 'row';
    if (label) row.append(Object.assign(document.createElement('span'), { textContent: label }));
    for (const [text, sel] of buttons) {
      const button = Object.assign(document.createElement('button'), { type: 'button', textContent: text });
      button.dataset.sel = sel;
      button.setAttribute('aria-label', label ? `${label} ${text}` : text);
      row.append(button);
    }
    section.append(row);
  }
  list.append(section);
}

form.elements.exercise.append(...EXAMPLES.map(({ title }) => new Option(title)));

const saved = new URLSearchParams(location.hash.slice(1));
let sel = saved.get('sel') || 'full';
for (const [name, value] of saved) {
  const field = form.elements[name];
  if (!field) continue;
  if (field.type === 'checkbox') field.checked = true;
  else field.value = value;
}

let runs = 0;
function show() {
  const query = new URLSearchParams(new FormData(form));
  query.set('sel', sel);
  history.replaceState(null, '', '#' + query);
  for (const b of list.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.sel === sel);
  // The query changes so the frame reloads; replace keeps the back button clean.
  frame.contentWindow.location.replace(`/preview/stage?run=${++runs}#${query}`);
}

list.addEventListener('click', e => {
  const button = e.target.closest('button');
  if (button) { sel = button.dataset.sel; show(); }
});
form.addEventListener('change', show);
form.addEventListener('submit', e => { e.preventDefault(); show(); });
document.querySelector('#replay').onclick = show;
show();
