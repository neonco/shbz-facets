const makeGraph=(()=>{
// Детерминированный ГПСЧ: одинаковый seed -> одинаковый вариант задания.
// Нужен, чтобы вариант ученика можно было воспроизвести при апелляции
// и напечатать бумажную копию.

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function shuffle(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function gcd(a, b) {
  while (b) [a, b] = [b, a % b];
  return a;
}

const NAME_SETS = [
  ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'],
  ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ж', 'К'],
];

const R = 17;            // радиус кружка
const GAP_X = 86;               // шаг между городами по горизонтали
const ROWS = [38, 100, 162];

/** Города расставлены слева направо по порядку номеров, по вертикали – в одной из трёх строк. */
function placeCities(rng) {
  const pos = {};
  let prev = -1;
  for (let id = 0; id < 8; id++) {
    let row;
    do { row = randInt(rng, 0, 2); } while (row === prev && rng() < 0.7);
    prev = row;
    // первый и последний города – посередине, как «исток» и «сток»
    const y = id === 0 || id === 7 ? ROWS[1] : ROWS[row];
    pos[id] = { x: 50 + id * GAP_X, y };
  }
  return { pos, width: 100 + 7 * GAP_X, height: 200 };
}

/** Расстояние от точки до отрезка. */
function distToSegment(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Пересекаются ли два отрезка во внутренних точках (общий конец не считается). */
function properlyCross(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

/** Число путей из вершины 0 в последнюю (вершины пронумерованы так, что дороги идут от меньшего номера к большему). */
function countPaths(n, edges) {
  const ways = new Array(n).fill(0);
  ways[0] = 1;
  for (let v = 1; v < n; v++) for (const [a, b] of edges) if (b === v) ways[v] += ways[a];
  return { total: ways[n - 1], ways };
}

/** Рисунок: кружки с буквами и стрелки между ними (данные для проверки лежат в data-атрибутах). */
function renderSvg(names, pos, width, height, edges) {
  const lines = edges.map(([a, b]) => {
    const dx = pos[b].x - pos[a].x;
    const dy = pos[b].y - pos[a].y;
    const len = Math.hypot(dx, dy);
    const [ux, uy] = [dx / len, dy / len];
    const x1 = pos[a].x + ux * R;
    const y1 = pos[a].y + uy * R;
    const x2 = pos[b].x - ux * (R + 2);
    const y2 = pos[b].y - uy * (R + 2);
    return `<line data-edge="${names[a]}-${names[b]}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#222" stroke-width="2" marker-end="url(#arrow)"/>`;
  }).join('');
  const nodes = names.map((name, id) =>
    `<circle data-node="${name}" cx="${pos[id].x}" cy="${pos[id].y}" r="${R}" fill="#fff" stroke="#222" stroke-width="2"/>` +
    `<text x="${pos[id].x}" y="${pos[id].y + 6}" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="600" fill="#222">${name}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Схема дорог между городами">` +
    `<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#222"/></marker></defs>` +
    `<rect width="${width}" height="${height}" fill="#fff"/>${lines}${nodes}</svg>`;
}

function generate(rng) {
  for (let guard = 0; guard < 6000; guard++) {
    const names = pick(rng, NAME_SETS);
    const { pos, width, height } = placeCities(rng);

    // кандидаты: дороги вперёд на 1–3 города, не задевающие чужие города
    const candidates = [];
    for (let a = 0; a < 8; a++) {
      for (let b = a + 1; b < 8 && b - a <= 4; b++) {
        const touches = Object.keys(pos).some((k) => {
          const id = Number(k);
          return id !== a && id !== b && distToSegment(pos[id], pos[a], pos[b]) < R + 9;
        });
        if (!touches) candidates.push([a, b]);
      }
    }
    const edges = candidates.filter(([a, b]) => rng() < [0, 0.85, 0.6, 0.5, 0.4][b - a]);
    if (edges.length < 9 || edges.length > 15) continue;
    // не более двух пересечений дорог
    let crossings = 0;
    for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++) {
      if (properlyCross(pos[edges[i][0]], pos[edges[i][1]], pos[edges[j][0]], pos[edges[j][1]])) crossings++;
    }
    if (crossings > 3) continue;
    // у каждого города есть дорога внутрь (кроме первого) и наружу (кроме последнего)
    const hasIn = (v) => edges.some(([, b]) => b === v);
    const hasOut = (v) => edges.some(([a]) => a === v);
    if (![1, 2, 3, 4, 5, 6, 7].every(hasIn) || ![0, 1, 2, 3, 4, 5, 6].every(hasOut)) continue;

    const { total, ways } = countPaths(8, edges);
    if (total < 7 || total > 48) continue;
    const edgeNames = edges.map(([a, b]) => `${names[a]}${names[b]}`);
    return {
      type: 'number',
      params: { names, edges: edges.map(([a, b]) => [names[a], names[b]]) },
      statement:
        `На рисунке – схема дорог, связывающих города ${names.slice(0, -1).join(', ')} и ${names[7]}. ` +
        'По каждой дороге можно двигаться только в одном направлении, указанном стрелкой. ' +
        `Сколько существует различных путей из города ${names[0]} в город ${names[7]}?`,
      assets: [{ kind: 'svg', svg: renderSvg(names, pos, width, height, edges), alt: `Схема дорог между городами ${names.join(', ')}` }],
      answer: total,
      solution: [
        `Дороги: ${edgeNames.join(', ')}. Считаем число путей из ${names[0]} в каждый город по порядку: в город ${names[0]} – 1 путь.`,
        `Число путей в город равно сумме чисел путей в города, из которых в него ведут дороги: ` +
          `${names.slice(1).map((n, i) => {
            const v = i + 1;
            const from = edges.filter(([, b]) => b === v).map(([a]) => a);
            return from.length > 1 ? `${n} = ${from.map((a) => ways[a]).join(' + ')} = ${ways[v]}` : `${n} = ${ways[v]}`;
          }).join('; ')}.`,
        `В город ${names[7]} ведут ${total} ${total % 10 === 1 && total % 100 !== 11 ? 'путь' : 'путей'}.`,
      ],
    };
  }
  throw new Error('o9-09: не подобрана схема');
}

return seed=>generate(mulberry32(seed))})();
const checkGraph=(()=>{
// Валидатор задания 9 ОГЭ. Граф читается ИЗ РИСУНКА (SVG, который видит ученик): центры кружков
// и концы стрелок по координатам, а не из params. Дороги проверяются геометрически (стрелка
// действительно соединяет подписанные города, не задевает чужих), число путей считается
// перебором всех путей (в генераторе – подсчёт по вершинам).

const num = (tag, attr) => Number(new RegExp(`${attr}="(-?[\\d.]+)"`).exec(tag)?.[1]);

function distToSegment(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
function cross(a, b, c, d) {
  const o = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}

function validate(v) {
  const issues = [];
  const err = (code, msg) => issues.push({ level: 'error', code, msg });
  const statement = String(v.statement ?? '');
  const svg = v.assets?.[0]?.svg;
  if (v.assets?.[0]?.kind !== 'svg' || typeof svg !== 'string') { err('no-picture', 'нет рисунка'); return issues; }

  const nodes = {};
  for (const m of svg.matchAll(/<circle[^>]*data-node="([^"]+)"[^>]*>/g)) nodes[m[1]] = { x: num(m[0], 'cx'), y: num(m[0], 'cy'), r: num(m[0], 'r') };
  const names = Object.keys(nodes);
  if (names.length !== 8) { err('nodes-count', `на рисунке ${names.length} городов вместо восьми`); return issues; }
  for (const n of names) if (!new RegExp(`>${n}</text>`).test(svg)) err('label-missing', `у города ${n} нет подписи`);

  const edges = [];
  for (const m of svg.matchAll(/<line[^>]*data-edge="([^"-]+)-([^"]+)"[^>]*>/g)) {
    const [from, to] = [m[1], m[2]];
    if (!nodes[from] || !nodes[to]) { err('edge-unknown-node', `стрелка ведёт к неизвестному городу ${from}→${to}`); continue; }
    const a = { x: num(m[0], 'x1'), y: num(m[0], 'y1') };
    const b = { x: num(m[0], 'x2'), y: num(m[0], 'y2') };
    // начало у кружка «откуда», конец у кружка «куда»
    if (Math.abs(Math.hypot(a.x - nodes[from].x, a.y - nodes[from].y) - nodes[from].r) > 1.5) err('edge-start', `стрелка ${from}→${to} начинается не у города ${from}`);
    if (Math.abs(Math.hypot(b.x - nodes[to].x, b.y - nodes[to].y) - nodes[to].r) > 4.5) err('edge-end', `стрелка ${from}→${to} заканчивается не у города ${to}`);
    if (!/marker-end="url\(#arrow\)"/.test(m[0])) err('no-arrowhead', `у дороги ${from}→${to} нет стрелки`);
    for (const other of names) {
      if (other !== from && other !== to && distToSegment(nodes[other], a, b) < nodes[other].r + 6) err('edge-through-node', `дорога ${from}→${to} проходит у города ${other}`);
    }
    edges.push({ from, to, a, b });
  }
  if (new Set(edges.map((e) => `${e.from}>${e.to}`)).size !== edges.length) err('duplicate-edge', 'одна дорога нарисована дважды');
  if (edges.some((e) => e.from === e.to)) err('loop', 'петля');
  if (edges.some((e) => edges.some((f) => f.from === e.to && f.to === e.from))) err('two-way', 'есть дорога с двусторонним движением');
  let crossings = 0;
  for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++) if (cross(edges[i].a, edges[i].b, edges[j].a, edges[j].b)) crossings++;
  if (crossings > 3) err('crossings', `на рисунке ${crossings} пересечений дорог, допустимо не больше трёх`);
  if (edges.length < 9 || edges.length > 15) err('edges-count', 'дорог должно быть от 9 до 15');
  if (issues.length) return issues;

  // имена городов в условии
  const order = names;
  const first = order[0];
  const last = order[order.length - 1];
  const asked = /из города (\S+) в город (\S+)\?/.exec(statement);
  if (!asked || asked[1] !== first || asked[2] !== last) err('question-endpoints', 'в вопросе не те города, что на рисунке');
  if (!statement.includes(`связывающих города ${order.slice(0, -1).join(', ')} и ${last}`)) err('names-in-statement', 'перечень городов в условии не совпал с рисунком');
  if (!/только в одном направлении, указанном стрелкой/.test(statement)) err('no-direction-rule', 'нет правила про направление движения');

  // граф без циклов и подсчёт всех путей перебором
  const out = new Map(order.map((n) => [n, edges.filter((e) => e.from === n).map((e) => e.to)]));
  let total = 0;
  const onPath = new Set();
  let cyclic = false;
  (function walk(at) {
    if (cyclic) return;
    if (at === last) { total++; return; }
    onPath.add(at);
    for (const next of out.get(at)) {
      if (onPath.has(next)) { cyclic = true; break; }
      walk(next);
    }
    onPath.delete(at);
  })(first);
  if (cyclic) err('cycle', 'в графе есть цикл');
  if (total < 7 || total > 48) err('answer-range', `путей ${total}, нужно от 7 до 48`);
  if (total !== v.answer) err('answer-mismatch', `перебор даёт ${total} путей, в ключе ${v.answer}`);
  // каждый город лежит на каком-нибудь пути от первого к последнему
  const reach = (from, graph) => { const seen = new Set([from]); const stack = [from]; while (stack.length) { const x = stack.pop(); for (const y of graph.get(x) ?? []) if (!seen.has(y)) { seen.add(y); stack.push(y); } } return seen; };
  const back = new Map(order.map((n) => [n, edges.filter((e) => e.to === n).map((e) => e.from)]));
  const fromFirst = reach(first, out);
  const toLast = reach(last, back);
  for (const n of order) if (!fromFirst.has(n) || !toLast.has(n)) err('dead-city', `город ${n} не лежит ни на одном пути от ${first} к ${last}`);

  const solution = Array.isArray(v.solution) ? v.solution.join(' ') : '';
  if (!solution) err('no-solution', 'нет разбора');
  else if (!solution.includes(String(v.answer))) err('solution-misses-answer', 'в разборе нет ответа');
  return issues;
}

return validate})();