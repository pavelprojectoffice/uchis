/* Учись — ядро: генераторы заданий (математика 5 класс), адаптация, кошелёк минут с кредитом.
   Работает в браузере (window.UchisCore) и в Node (для тестов). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.UchisCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- помощники ----------
  let rnd = Math.random;
  const setRandom = (f) => { rnd = f || Math.random; };
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // число по-русски: десятичная запятая, пробел в тысячах (от 10 000)
  function fmt(n) {
    if (typeof n === 'string') return n;
    let s = (Math.round(n * 1e6) / 1e6).toString();
    let [i, f] = s.split('.');
    const neg = i.startsWith('-'); if (neg) i = i.slice(1);
    if (i.length > 4) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return (neg ? '−' : '') + i + (f ? ',' + f : '');
  }
  const frac = (a, b) => a + '/' + b;
  function reduce(a, b) { const g = gcd(a, b); return [a / g, b / g]; }

  // разбор ответа ребёнка
  function parseAnswer(raw) {
    if (raw == null) return null;
    let s = String(raw).trim().replace(/\s| /g, '').replace(/−|–/g, '-').replace(',', '.');
    if (!s) return null;
    const m = s.match(/^(-?\d+)\/(\d+)$/);
    if (m) { const b = +m[2]; if (!b) return null; return { num: +m[1], den: b, value: +m[1] / b, isFrac: true }; }
    if (/^-?\d+(\.\d+)?$/.test(s)) return { value: parseFloat(s), isFrac: false };
    return null;
  }
  function checkAnswer(item, raw) {
    if (item.kind === 'choice') return String(raw) === String(item.answer);
    const p = parseAnswer(raw); if (!p) return false;
    const want = parseAnswer(item.answer);
    if (!want) return false;
    if (item.kind === 'frac') {
      // принимаем равные дроби (2/4 = 1/2) и целое, если дробь равна целому
      if (want.isFrac && p.isFrac) return p.num * want.den === want.num * p.den;
      return Math.abs(p.value - want.value) < 1e-9;
    }
    return Math.abs(p.value - want.value) < 1e-9;
  }

  // ---------- навыки и генераторы ----------
  // каждый генератор возвращает: prompt, kind (int|dec|frac|choice|steps), answer, choices?, explain, base (секунд), check?
  const SKILLS = {};
  function skill(id, title, rule, base, gen) { SKILLS[id] = { id, title, rule, base, gen }; }

  skill('mental', 'Устный счёт', 'Складывай и вычитай по разрядам: сначала сотни, потом десятки, потом единицы.',
    [15, 20, 30, 35, 40], (L) => {
      const ranges = [[10, 99, 10, 99], [100, 999, 10, 99], [100, 999, 100, 999], [1000, 9999, 100, 999], [10000, 99999, 1000, 9999]][L - 1];
      let a = ri(ranges[0], ranges[1]), b = ri(ranges[2], ranges[3]);
      const plus = rnd() < 0.5;
      if (!plus && b > a) [a, b] = [b, a];
      const r = plus ? a + b : a - b;
      return { prompt: `${fmt(a)} ${plus ? '+' : '−'} ${fmt(b)} = ?`, kind: 'int', answer: String(r),
        explain: `${fmt(a)} ${plus ? '+' : '−'} ${fmt(b)} = ${fmt(r)}. Удобно считать по разрядам, а потом проверить обратным действием: ${plus ? `${fmt(r)} − ${fmt(b)} = ${fmt(a)}` : `${fmt(r)} + ${fmt(b)} = ${fmt(a)}`}.` };
    });

  skill('multdiv', 'Умножение и деление', 'Деление проверяется умножением: если a : b = c, то c · b = a.',
    [8, 12, 25, 40, 60], (L) => {
      if (L === 1) { const a = ri(2, 9), b = ri(2, 9); return { prompt: `${a} · ${b} = ?`, kind: 'int', answer: String(a * b), explain: `${a} · ${b} = ${a * b} (таблица умножения).` }; }
      if (L === 2) { const a = ri(2, 9), b = ri(2, 9); return { prompt: `${a * b} : ${a} = ?`, kind: 'int', answer: String(b), explain: `${a * b} : ${a} = ${b}, потому что ${b} · ${a} = ${a * b}.` }; }
      if (L === 3) { const a = ri(12, 99), b = ri(3, 9); return { prompt: `${a} · ${b} = ?`, kind: 'int', answer: String(a * b), explain: `Разложи на десятки и единицы: ${a} · ${b} = ${Math.floor(a / 10) * 10} · ${b} + ${a % 10} · ${b} = ${Math.floor(a / 10) * 10 * b} + ${(a % 10) * b} = ${a * b}.` }; }
      if (L === 4) {
        if (rnd() < 0.5) { const a = ri(2, 9) * 10, b = ri(2, 9) * 10; return { prompt: `${a} · ${b} = ?`, kind: 'int', answer: String(a * b), explain: `Умножь без нулей и допиши нули: ${a / 10} · ${b / 10} = ${a * b / 100}, дописываем два нуля: ${fmt(a * b)}.` }; }
        const a = ri(102, 999), b = ri(3, 9); return { prompt: `${a} · ${b} = ?`, kind: 'int', answer: String(a * b), explain: `По разрядам: ${Math.floor(a / 100) * 100} · ${b} + ${a % 100} · ${b} = ${Math.floor(a / 100) * 100 * b} + ${(a % 100) * b} = ${fmt(a * b)}.` };
      }
      const b = ri(3, 9), c = ri(105, 999), a = b * c;
      return { prompt: `${fmt(a)} : ${b} = ?`, kind: 'int', answer: String(c), explain: `${fmt(a)} : ${b} = ${c}. Проверка: ${c} · ${b} = ${fmt(a)}.`,
        check: { prompt: `Как проверить, что ${fmt(a)} : ${b} = ${c}?`, choices: [`${c} · ${b}`, `${c} + ${b}`, `${fmt(a)} · ${b}`], answer: `${c} · ${b}` } };
    });

  skill('order', 'Порядок действий', 'Сначала действия в скобках, затем степени, затем умножение и деление (слева направо), затем сложение и вычитание (слева направо).',
    [30, 35, 50, 60, 70], (L) => {
      let expr, val, steps, first;
      if (L === 1) { const a = ri(10, 60), b = ri(2, 9), c = ri(2, 9); expr = `${a} + ${b} · ${c}`; val = a + b * c; steps = `${b} · ${c} = ${b * c}; ${a} + ${b * c} = ${val}`; first = 'умножение'; }
      else if (L === 2) { const a = ri(3, 20), b = ri(3, 20), c = ri(2, 9); expr = `(${a} + ${b}) · ${c}`; val = (a + b) * c; steps = `${a} + ${b} = ${a + b}; ${a + b} · ${c} = ${val}`; first = 'сложение'; }
      else if (L === 3) { const a = ri(4, 12), b = ri(4, 12), d = ri(2, 9), q = ri(2, 9), c = d * q; expr = `${a} · ${b} − ${c} : ${d}`; val = a * b - q; steps = `${a} · ${b} = ${a * b}; ${c} : ${d} = ${q}; ${a * b} − ${q} = ${val}`; first = 'умножение'; }
      else if (L === 4) { const b = ri(3, 12), c = ri(3, 12), d = ri(2, 6), a = (b + c) * d + ri(5, 99); expr = `${a} − (${b} + ${c}) · ${d}`; val = a - (b + c) * d; steps = `${b} + ${c} = ${b + c}; ${b + c} · ${d} = ${(b + c) * d}; ${a} − ${(b + c) * d} = ${val}`; first = 'сложение'; }
      else { const a = ri(3, 12), b = ri(3, 9), c = ri(2, 9); expr = `${a}² + ${b} · ${c}`; val = a * a + b * c; steps = `${a}² = ${a * a}; ${b} · ${c} = ${b * c}; ${a * a} + ${b * c} = ${val}`; first = 'возведение в степень'; }
      const all = ['сложение', 'вычитание', 'умножение', 'деление', 'возведение в степень'];
      const choices = shuffle([first].concat(shuffle(all.filter((x) => x !== first)).slice(0, 2)));
      return { prompt: `Вычисли: ${expr}`, kind: 'int', answer: String(val), explain: `По порядку: ${steps}.`,
        check: { prompt: `Какое действие в «${expr}» выполняется первым?`, choices, answer: first } };
    });

  skill('powers', 'Квадрат и куб числа', 'a² = a · a, a³ = a · a · a.',
    [8, 12, 20, 30, 40], (L) => {
      if (L === 1) { const a = ri(2, 10); return { prompt: `${a}² = ?`, kind: 'int', answer: String(a * a), explain: `${a}² = ${a} · ${a} = ${a * a}.` }; }
      if (L === 2) { const a = ri(11, 20); return { prompt: `${a}² = ?`, kind: 'int', answer: String(a * a), explain: `${a}² = ${a} · ${a} = ${a * a}.` }; }
      if (L === 3) { const a = pick([2, 3, 4, 5, 10]); return { prompt: `${a}³ = ?`, kind: 'int', answer: String(a ** 3), explain: `${a}³ = ${a} · ${a} · ${a} = ${a ** 3}.`,
        check: { prompt: `Что означает ${a}³?`, choices: shuffle([`${a} · ${a} · ${a}`, `${a} · 3`, `${a} + ${a} + ${a}`]), answer: `${a} · ${a} · ${a}` } }; }
      if (L === 4) { const a = ri(2, 9), b = ri(2, 9); return { prompt: `${a}² + ${b}² = ?`, kind: 'int', answer: String(a * a + b * b), explain: `${a}² = ${a * a}, ${b}² = ${b * b}, сумма ${a * a + b * b}.` }; }
      let a = ri(3, 5), b = ri(2, 9); while (b * b > a ** 3) b--; const v = a ** 3 - b * b;
      return { prompt: `${a}³ − ${b}² = ?`, kind: 'int', answer: String(v), explain: `${a}³ = ${a ** 3}, ${b}² = ${b * b}, разность ${fmt(v)}.` };
    });

  const isPrime = (n) => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
  skill('divis', 'Делимость и остатки', 'На 2 — последняя цифра чётная; на 5 — 0 или 5; на 10 — 0; на 3 и на 9 — сумма цифр делится на 3 или на 9.',
    [12, 15, 20, 30, 25], (L) => {
      const digitSum = (n) => String(n).split('').reduce((s, d) => s + +d, 0);
      if (L <= 3) {
        const d = L === 1 ? pick([2, 5, 10]) : L === 2 ? 3 : 9;
        let n = ri(100, 9999); if (rnd() < 0.5) n = n - (n % d) || d * 37;
        const yes = n % d === 0;
        const why = d === 2 ? `последняя цифра ${n % 10} ${n % 2 ? 'нечётная' : 'чётная'}` : d === 5 ? `последняя цифра ${n % 10}` : d === 10 ? `последняя цифра ${n % 10}` : `сумма цифр ${digitSum(n)} ${digitSum(n) % d ? 'не делится' : 'делится'} на ${d}`;
        return { prompt: `Делится ли ${fmt(n)} на ${d}?`, kind: 'choice', choices: ['Да', 'Нет'], answer: yes ? 'Да' : 'Нет', explain: `${yes ? 'Да' : 'Нет'}: ${why}.` };
      }
      if (L === 4) { const b = ri(3, 9), q = ri(11, 120), r = ri(1, b - 1), a = b * q + r; return { prompt: `Найди остаток: ${a} : ${b}`, kind: 'int', answer: String(r), explain: `${b} · ${q} = ${b * q}, ${a} − ${b * q} = ${r}. Остаток ${r} (он всегда меньше делителя ${b}).` }; }
      const n = ri(21, 99); const p = isPrime(n);
      let divs = []; for (let i = 2; i < n; i++) if (n % i === 0) divs.push(i);
      return { prompt: `Число ${n} простое?`, kind: 'choice', choices: ['Да', 'Нет'], answer: p ? 'Да' : 'Нет', explain: p ? `Да: ${n} делится только на 1 и на себя.` : `Нет: ${n} делится, например, на ${divs[0]} (${n} = ${divs[0]} · ${n / divs[0]}).` };
    });

  skill('fractions', 'Обыкновенные дроби', 'При одинаковых знаменателях складываем и вычитаем числители. Чтобы найти часть k/n от числа, делим число на n и умножаем на k.',
    [25, 25, 30, 40, 70], (L) => {
      if (L === 1 || L === 2) {
        const n = ri(5, 15); let a = ri(1, n - 2), b = ri(1, n - 1 - a);
        if (L === 1) { const [x, y] = reduce(a + b, n); return { prompt: `${frac(a, n)} + ${frac(b, n)} = ?`, hint: 'Ответ дробью через «/», например 3/7', kind: 'frac', answer: frac(a + b, n), explain: `Знаменатели одинаковые, складываем числители: ${a} + ${b} = ${a + b}. Ответ ${frac(a + b, n)}${x !== a + b ? ` = ${frac(x, y)}` : ''}.`,
          check: { prompt: 'Что делаем со знаменателем при сложении дробей с одинаковыми знаменателями?', choices: shuffle(['Оставляем тем же', 'Складываем', 'Умножаем']), answer: 'Оставляем тем же' } }; }
        if (a < b) [a, b] = [b, a]; if (a === b) a++;
        return { prompt: `${frac(a, n)} − ${frac(b, n)} = ?`, hint: 'Ответ дробью через «/»', kind: 'frac', answer: frac(a - b, n), explain: `Вычитаем числители: ${a} − ${b} = ${a - b}, знаменатель тот же. Ответ ${frac(a - b, n)}.` };
      }
      if (L === 3) { const n = pick([2, 3, 4, 5, 6, 8, 10]), k = ri(1, n - 1), N = n * ri(3, 15); return { prompt: `Найди ${frac(k, n)} от ${N}`, kind: 'int', answer: String(N / n * k), explain: `${N} : ${n} = ${N / n} (это одна ${n}-я часть), ${N / n} · ${k} = ${N / n * k}.`,
        check: { prompt: `Как найти ${frac(k, n)} от числа?`, choices: shuffle([`Разделить на ${n} и умножить на ${k}`, `Умножить на ${n} и разделить на ${k}`, `Разделить на ${k} и умножить на ${n}`]), answer: `Разделить на ${n} и умножить на ${k}` } }; }
      if (L === 4) { const n = pick([3, 4, 5, 6, 8, 10]), k = ri(1, n - 1), one = ri(3, 12), X = one * k; return { prompt: `${frac(k, n)} числа равны ${X}. Найди число.`, kind: 'int', answer: String(one * n), explain: `${X} : ${k} = ${one} (одна ${n}-я часть), ${one} · ${n} = ${one * n}.`,
        check: { prompt: 'Как найти число по его части k/n?', choices: shuffle(['Разделить на k и умножить на n', 'Разделить на n и умножить на k', 'Умножить на k и на n']), answer: 'Разделить на k и умножить на n' } }; }
      const [b, d] = pick([[2, 3], [2, 5], [3, 4], [4, 6], [2, 7], [3, 5], [4, 5], [6, 8]]);
      const a = ri(1, b - 1), c = ri(1, d - 1); const L2 = b * d / gcd(b, d);
      const num = a * (L2 / b) + c * (L2 / d); const [x, y] = reduce(num, L2);
      return { prompt: `${frac(a, b)} + ${frac(c, d)} = ?`, hint: 'Ответ дробью через «/»', kind: 'frac', answer: frac(num, L2), explain: `Приводим к общему знаменателю ${L2}: ${frac(a * (L2 / b), L2)} + ${frac(c * (L2 / d), L2)} = ${frac(num, L2)}${x !== num ? ` = ${frac(x, y)}` : ''}.`,
        check: { prompt: 'Что нужно сделать первым при сложении дробей с разными знаменателями?', choices: shuffle(['Привести к общему знаменателю', 'Сложить знаменатели', 'Сложить числители']), answer: 'Привести к общему знаменателю' } };
    });

  const dec = (intHundredths, places = 2) => { const v = intHundredths / 10 ** places; return fmt(v); };
  skill('decimals', 'Десятичные дроби', 'Складывай и вычитай «запятая под запятой». При умножении на 10, 100 запятая сдвигается вправо, при делении — влево.',
    [12, 25, 35, 20, 45], (L) => {
      if (L === 1) {
        const a = ri(100, 999); let b = rnd() < 0.5 ? Math.round(a / 10) * 10 + ri(-9, 9) * 10 : a + ri(-30, 30); if (rnd() < 0.15) b = a;
        const A = a / 100, B = b / 100; const sign = A > B ? '>' : A < B ? '<' : '=';
        const sb = rnd() < 0.5 && b % 10 === 0 ? fmt(B) : dec(b);
        return { prompt: `Сравни: ${dec(a)} ? ${sb}`, kind: 'choice', choices: ['>', '<', '='], answer: sign, explain: `Сравниваем по разрядам: ${dec(a)} ${sign} ${sb} (можно дописать нули справа, чтобы знаков после запятой было поровну).` };
      }
      if (L === 2) { const a = ri(11, 999), b = ri(11, 999); return { prompt: `${dec(a, 1)} + ${dec(b, 1)} = ?`, kind: 'dec', answer: String((a + b) / 10), explain: `Запятая под запятой: ${dec(a, 1)} + ${dec(b, 1)} = ${dec(a + b, 1)}.` }; }
      if (L === 3) { let a = ri(500, 9999), b = ri(101, 4999); if (b > a) [a, b] = [b, a]; const A = a / 10 * 10; // a в десятых, b в сотых
        const r = a * 10 - b; return { prompt: `${dec(a, 1)} − ${dec(b, 2)} = ?`, kind: 'dec', answer: String(r / 100), explain: `Допиши ноль: ${dec(a * 10, 2)} − ${dec(b, 2)} = ${dec(r, 2)}. Запятая под запятой.` }; }
      if (L === 4) { const a = ri(101, 9999), op = pick(['·10', '·100', ':10', ':100']); const v = a / 1000; const r = op === '·10' ? a / 100 : op === '·100' ? a / 10 : op === ':10' ? a / 10000 : a / 100000;
        return { prompt: `${fmt(v)} ${op.replace(':', ' : ').replace('·', ' · ')} = ?`, kind: 'dec', answer: String(r), explain: `${op[0] === '·' ? 'Умножение' : 'Деление'} на ${op.slice(1)} сдвигает запятую ${op[0] === '·' ? 'вправо' : 'влево'} на ${op.length - 2} ${op.length - 2 === 1 ? 'знак' : 'знака'}: ${fmt(r)}.`,
          check: { prompt: `Куда сдвигается запятая при ${op[0] === '·' ? 'умножении' : 'делении'} на ${op.slice(1)}?`, choices: ['Вправо', 'Влево'], answer: op[0] === '·' ? 'Вправо' : 'Влево' } }; }
      if (rnd() < 0.5) { const a = ri(101, 999), b = ri(2, 9); return { prompt: `${dec(a, 2)} · ${b} = ?`, kind: 'dec', answer: String(a * b / 100), explain: `Умножаем как целые: ${a} · ${b} = ${a * b}, в множителе два знака после запятой, ставим запятую: ${dec(a * b, 2)}.` }; }
      const a = ri(2, 9), b = ri(2, 9); return { prompt: `0,${a} · 0,${b} = ?`, kind: 'dec', answer: String(a * b / 100), explain: `${a} · ${b} = ${a * b}, всего два знака после запятой: ${dec(a * b, 2)}.`,
        check: { prompt: 'Сколько знаков после запятой будет в произведении 0,a · 0,b?', choices: ['Два', 'Один', 'Ни одного'], answer: 'Два' } };
    });

  skill('rounding', 'Округление', 'Смотри на цифру справа от разряда округления: 0–4 — вниз, 5–9 — вверх.',
    [12, 15, 15, 15, 18], (L) => {
      if (L <= 3) { const p = [10, 100, 1000][L - 1], name = ['десятков', 'сотен', 'тысяч'][L - 1]; const n = ri(p * 1.1, p * 99); const r = Math.round(n / p) * p;
        return { prompt: `Округли ${fmt(n)} до ${name}`, kind: 'int', answer: String(r), explain: `Цифра справа от разряда ${name}: ${Math.floor(n / (p / 10)) % 10}, поэтому ${fmt(n)} ≈ ${fmt(r)}.` }; }
      const places = L === 4 ? 1 : 2, name = L === 4 ? 'десятых' : 'сотых';
      const n = ri(1001, 99999); const v = n / 1000; const r = Math.round(v * 10 ** places + 1e-9) / 10 ** places;
      return { prompt: `Округли ${fmt(v)} до ${name}`, kind: 'dec', answer: String(r), explain: `Смотрим на следующую цифру после ${name}: ${fmt(v)} ≈ ${fmt(r)}.` };
    });

  skill('geometry', 'Периметр, площадь, объём', 'Периметр прямоугольника P = 2 · (a + b), площадь S = a · b, объём прямоугольного параллелепипеда V = a · b · c.',
    [25, 25, 30, 35, 30], (L) => {
      const a = ri(3, 25), b = ri(2, 20);
      if (L === 1) return { prompt: `Прямоугольник ${a} см на ${b} см. Найди периметр (см).`, kind: 'int', answer: String(2 * (a + b)), explain: `P = 2 · (${a} + ${b}) = ${2 * (a + b)} см.`,
        check: { prompt: 'Как найти периметр прямоугольника?', choices: shuffle(['2 · (a + b)', 'a · b', 'a + b']), answer: '2 · (a + b)' } };
      if (L === 2) return { prompt: `Прямоугольник ${a} м на ${b} м. Найди площадь (м²).`, kind: 'int', answer: String(a * b), explain: `S = ${a} · ${b} = ${a * b} м².`,
        check: { prompt: 'Как найти площадь прямоугольника?', choices: shuffle(['a · b', '2 · (a + b)', 'a + b']), answer: 'a · b' } };
      if (L === 3) return { prompt: `Площадь прямоугольника ${a * b} см², одна сторона ${a} см. Найди другую сторону (см).`, kind: 'int', answer: String(b), explain: `b = S : a = ${a * b} : ${a} = ${b} см.` };
      if (L === 4) { const c = ri(2, 12); return { prompt: `Коробка ${a} × ${b} × ${c} см. Найди объём (см³).`, kind: 'int', answer: String(a * b * c), explain: `V = ${a} · ${b} · ${c} = ${fmt(a * b * c)} см³.`,
        check: { prompt: 'Как найти объём коробки?', choices: shuffle(['a · b · c', '2 · (a + b + c)', 'a · b']), answer: 'a · b · c' } }; }
      const k = ri(2, 15); const pair = pick([['м²', 'дм²', 100], ['дм²', 'см²', 100], ['м', 'см', 100], ['км', 'м', 1000]]);
      return { prompt: `${k} ${pair[0]} = ? ${pair[1]}`, kind: 'int', answer: String(k * pair[2]), explain: `1 ${pair[0]} = ${fmt(pair[2])} ${pair[1]}, значит ${k} ${pair[0]} = ${fmt(k * pair[2])} ${pair[1]}.` };
    });

  skill('equations', 'Уравнения', 'Неизвестное слагаемое = сумма − известное слагаемое; неизвестный множитель = произведение : известный множитель; вычитаемое = уменьшаемое − разность; делимое = частное · делитель.',
    [20, 25, 25, 25, 45], (L) => {
      const x = ri(2, 99);
      if (L === 1) { const a = ri(10, 500), b = x + a; return { prompt: `x + ${a} = ${b}. Найди x.`, kind: 'int', answer: String(x), explain: `x = ${b} − ${a} = ${x}.`,
        check: { prompt: 'Как найти неизвестное слагаемое?', choices: shuffle(['Из суммы вычесть известное слагаемое', 'Сложить сумму и слагаемое', 'Разделить сумму на слагаемое']), answer: 'Из суммы вычесть известное слагаемое' } }; }
      if (L === 2) { const a = x + ri(10, 400), b = a - x; return { prompt: `${a} − x = ${b}. Найди x.`, kind: 'int', answer: String(x), explain: `Вычитаемое = уменьшаемое − разность: x = ${a} − ${b} = ${x}.`,
        check: { prompt: 'Как найти неизвестное вычитаемое?', choices: shuffle(['Из уменьшаемого вычесть разность', 'К разности прибавить уменьшаемое', 'Разность умножить на уменьшаемое']), answer: 'Из уменьшаемого вычесть разность' } }; }
      if (L === 3) { const a = ri(3, 12), b = a * x; return { prompt: `${a} · x = ${b}. Найди x.`, kind: 'int', answer: String(x), explain: `x = ${b} : ${a} = ${x}.`,
        check: { prompt: 'Как найти неизвестный множитель?', choices: shuffle(['Произведение разделить на известный множитель', 'Произведение умножить на множитель', 'Из произведения вычесть множитель']), answer: 'Произведение разделить на известный множитель' } }; }
      if (L === 4) { const a = ri(3, 12), q = ri(5, 60); return { prompt: `x : ${a} = ${q}. Найди x.`, kind: 'int', answer: String(q * a), explain: `Делимое = частное · делитель: x = ${q} · ${a} = ${q * a}.` }; }
      const a = ri(2, 9), b = ri(5, 90), c = a * x + b;
      return { prompt: `${a} · x + ${b} = ${c}. Найди x.`, kind: 'int', answer: String(x), explain: `${a} · x = ${c} − ${b} = ${c - b}; x = ${c - b} : ${a} = ${x}.`,
        check: { prompt: `С чего начать решение ${a} · x + ${b} = ${c}?`, choices: shuffle([`Найти ${a} · x = ${c} − ${b}`, `Разделить ${c} на ${a}`, `Сложить ${c} и ${b}`]), answer: `Найти ${a} · x = ${c} − ${b}` } };
    });

  // текстовые задачи — пошагово: у каждого шага свой таймер
  skill('words', 'Текстовые задачи', 'Разбей задачу на шаги: что известно, что нужно найти, какое действие даёт ответ на каждый вопрос. Путь = скорость · время.',
    [35, 40, 40, 40, 40], (L) => {
      const goods = pick([['тетрадь', 'тетрадей'], ['ручка', 'ручек'], ['булочка', 'булочек'], ['карандаш', 'карандашей']]);
      if (L === 1) { const p = ri(12, 95), q = ri(3, 9); return { prompt: `Одна ${goods[0]} стоит ${p} руб. Сколько стоят ${q} ${goods[1]}?`, kind: 'int', answer: String(p * q), explain: `${p} · ${q} = ${p * q} руб.` }; }
      if (L === 2) { const p = ri(12, 60), q = ri(3, 8), z = ri(40, 150);
        return { prompt: `Купили ${q} ${goods[1]} по ${p} руб. и блокнот за ${z} руб.`, kind: 'steps', steps: [
          { prompt: `Сколько стоят ${goods[1]}?`, answer: String(p * q) }, { prompt: 'Сколько заплатили всего?', answer: String(p * q + z) }],
          answer: String(p * q + z), explain: `${p} · ${q} = ${p * q}; ${p * q} + ${z} = ${p * q + z} руб.` }; }
      if (L === 3) { const v1 = ri(10, 18), t1 = ri(2, 4), v2 = ri(8, 16), t2 = ri(1, 3);
        return { prompt: `Велосипедист ехал ${t1} ч со скоростью ${v1} км/ч, потом ${t2} ч со скоростью ${v2} км/ч.`, kind: 'steps', steps: [
          { prompt: 'Сколько км он проехал за первую часть пути?', answer: String(v1 * t1) }, { prompt: 'А за вторую?', answer: String(v2 * t2) }, { prompt: 'Какой весь путь (км)?', answer: String(v1 * t1 + v2 * t2) }],
          answer: String(v1 * t1 + v2 * t2), explain: `${v1} · ${t1} = ${v1 * t1}; ${v2} · ${t2} = ${v2 * t2}; ${v1 * t1} + ${v2 * t2} = ${v1 * t1 + v2 * t2} км.` }; }
      if (L === 4) { const v1 = ri(40, 80), v2 = ri(40, 90), t = ri(2, 5);
        return { prompt: `Из двух городов навстречу друг другу выехали две машины: ${v1} км/ч и ${v2} км/ч. Они встретились через ${t} ч.`, kind: 'steps', steps: [
          { prompt: 'Какая скорость сближения (км/ч)?', answer: String(v1 + v2) }, { prompt: 'Какое расстояние между городами (км)?', answer: String((v1 + v2) * t) }],
          answer: String((v1 + v2) * t), explain: `При движении навстречу скорости складываются: ${v1} + ${v2} = ${v1 + v2} км/ч; ${v1 + v2} · ${t} = ${(v1 + v2) * t} км.` }; }
      const v = ri(12, 30), c = ri(2, 4), t = ri(2, 5);
      return { prompt: `Собственная скорость лодки ${v} км/ч, скорость течения ${c} км/ч. Лодка плыла ${t} ч против течения.`, kind: 'steps', steps: [
        { prompt: 'Какая скорость против течения (км/ч)?', answer: String(v - c) }, { prompt: 'Какой путь проплыла лодка (км)?', answer: String((v - c) * t) }],
        answer: String((v - c) * t), explain: `Против течения: ${v} − ${c} = ${v - c} км/ч; ${v - c} · ${t} = ${(v - c) * t} км.` };
    });

  // прикидка: очень мало времени, точный расчёт и ИИ не успевают
  skill('estimate', 'Прикидка', 'Округли числа до первой значащей цифры и посчитай примерно.',
    [8, 8, 10, 10, 12], (L) => {
      const sig1 = (n) => { const p = 10 ** Math.floor(Math.log10(n)); return Math.round(n / p) * p; };
      let a, b, r, op;
      if (L <= 2) { a = ri(L === 1 ? 190 : 1900, L === 1 ? 990 : 9900); b = ri(11, 99); op = '·'; r = a * b; }
      else if (L === 3) { a = ri(1100, 9900); b = ri(110, 990); op = '·'; r = a * b; }
      else { b = ri(11, 99); const q = ri(110, 990); a = b * q + ri(0, b - 1); op = ':'; r = a / b; }
      const c = sig1(r); const opts = shuffle([c, c * 10, Math.max(1, c / 10), sig1(c * 3)]).filter((x, i, arr) => arr.indexOf(x) === i);
      return { prompt: `Примерно сколько ${fmt(a)} ${op} ${fmt(b)}?`, kind: 'choice', choices: opts.map(fmt), answer: fmt(c), explain: `${fmt(sig1(a))} ${op} ${fmt(sig1(b))} ≈ ${fmt(c)} (точно ${fmt(Math.round(r))}).` };
    });

  // найди ошибку в чужом решении
  skill('finderror', 'Найди ошибку', 'Проверяй каждую строку отдельно: верен ли порядок действий и само вычисление.',
    [30, 35, 40, 45, 50], (L) => {
      const k = L <= 2 ? 1 : L <= 4 ? 3 : 10;
      const a = ri(20, 99) * k, b = ri(3, 9 + L * 2), c = ri(3, 9 + L), d = ri(5, 40) * k;
      const v1 = b * c, v2 = a + v1, v3 = v2 - d;
      const bad = ri(1, 3), delta = pick([-10, -2, -1, 1, 2, 10]);
      let w1 = v1, w2, w3;
      if (bad === 1) w1 = v1 + delta;
      w2 = a + w1; if (bad === 2) w2 = w2 + delta;
      w3 = w2 - d; if (bad === 3) w3 = w3 + delta;
      const lines = [`1) ${b} · ${c} = ${w1}`, `2) ${a} + ${w1} = ${w2}`, `3) ${w2} − ${d} = ${w3}`];
      return { prompt: `Петя вычислил ${a} + ${b} · ${c} − ${d}:\n${lines.join('\n')}\nВ какой строке ошибка?`, kind: 'choice', choices: ['1', '2', '3'], answer: String(bad),
        explain: `Верно: 1) ${b} · ${c} = ${v1}; 2) ${a} + ${v1} = ${v2}; 3) ${v2} − ${d} = ${v3}. Ошибка в строке ${bad}.` };
    });

  const SKILL_IDS = Object.keys(SKILLS);

  // ---------- адаптация ----------
  const TIME_MULT = { off: Infinity, soft: 1.6, normal: 1, strict: 0.75 };
  function newProgress(grade) { const start = clamp((grade || 5) - 2.5, 1, 4); const p = {}; SKILL_IDS.forEach((id) => { p[id] = { r: start, n: 0, ok: 0, ema: null, recent: [] }; }); return p; }
  function levelFor(prog) { let L = Math.round(prog.r); if (rnd() < 0.2) L -= 1; return clamp(L, 1, 5); }
  function chooseSkill(progress, enabled, lastSkill) {
    const ids = (enabled && enabled.length ? enabled : SKILL_IDS).filter((id) => SKILLS[id]);
    const pool = ids.length > 1 ? ids.filter((id) => id !== lastSkill) : ids;
    const w = pool.map((id) => { const p = progress[id] || { r: 2.5, recent: [] }; const errs = p.recent.length ? p.recent.filter((x) => !x).length / p.recent.length : 0.3; return 1 + Math.max(0, 3.5 - p.r) + 2 * errs; });
    let t = rnd() * w.reduce((s, x) => s + x, 0);
    for (let i = 0; i < pool.length; i++) { t -= w[i]; if (t <= 0) return pool[i]; }
    return pool[pool.length - 1];
  }
  function makeItem(skillId, level) {
    const s = SKILLS[skillId]; const it = s.gen(level);
    it.skill = skillId; it.level = level; it.base = s.base[level - 1]; it.id = Math.random().toString(36).slice(2);
    if (it.kind === 'steps') it.steps.forEach((st) => { st.kind = 'int'; });
    return it;
  }
  function timeLimit(item, prog, mode) {
    const mult = TIME_MULT[mode] ?? 1; if (!isFinite(mult)) return null;
    let lim = item.base * mult;
    if (prog && prog.ema && prog.n >= 5 && mode !== 'soft') lim = Math.min(lim, Math.max(8, prog.ema * 2.2));
    return Math.round(Math.max(6, lim));
  }
  function updateProgress(prog, outcome, seconds) {
    // outcome: 'ok' | 'wrong' | 'timeout' | 'checkfail'
    const d = { ok: 0.3, wrong: -0.45, timeout: -0.3, checkfail: -0.6 }[outcome] || 0;
    prog.r = clamp(prog.r + d, 1, 5); prog.n += 1;
    if (outcome === 'ok') { prog.ok += 1; if (seconds) prog.ema = prog.ema ? prog.ema * 0.7 + seconds * 0.3 : seconds; }
    prog.recent.push(outcome === 'ok'); if (prog.recent.length > 10) prog.recent.shift();
    return prog;
  }

  // подозрительные сессии: признаки помощи со стороны
  function analyzeSession(sess, history) {
    const reasons = [];
    if (sess.leftApp > 0) reasons.push(`выходил из приложения во время задачи (${sess.leftApp} раз)`);
    if (sess.checksFailed > 0) reasons.push(`не ответил на контрольный вопрос «как решал» (${sess.checksFailed})`);
    const hard = sess.items.filter((x) => x.ok && x.level >= 3 && x.sec);
    if (hard.length >= 4) {
      const m = hard.reduce((s, x) => s + x.sec, 0) / hard.length;
      const sd = Math.sqrt(hard.reduce((s, x) => s + (x.sec - m) ** 2, 0) / hard.length);
      if (m >= 20 && sd / m < 0.25) reasons.push(`одинаковые паузы перед ответом (~${Math.round(m)} с) на задачах разной сложности`);
    }
    const prev = (history || []).flatMap((s) => s.items).slice(-40);
    if (prev.length >= 30) {
      const pa = prev.filter((x) => x.ok).length / prev.length; const sa = sess.items.length ? sess.items.filter((x) => x.ok).length / sess.items.length : 0;
      if (sa >= 0.9 && pa < 0.6) reasons.push(`резкий рост точности: ${Math.round(sa * 100)}% против обычных ${Math.round(pa * 100)}%`);
    }
    return reasons;
  }

  // ---------- кошелёк минут ----------
  const DEFAULT_SETTINGS = {
    grade: 5, tasksPerSession: 5, minutesPerSession: 15, maxEarnPerDay: 90, dailyFreeMinutes: 0,
    borrowDailyCap: 30, debtLimit: 60, interestRate: 0.2, penaltyMultiplier: 1.5, reconcileTolerance: 5,
    timeMode: 'normal', checkProbability: 0.5, ruleRepayFirst: true, ruleCreditRating: true, ruleEscalation: true, enabledSkills: SKILL_IDS.slice(),
  };
  const dayKey = (d) => { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const nextDay = (k) => { const [y, m, d] = k.split('-').map(Number); return dayKey(new Date(y, m - 1, d + 1)); };

  function newWallet(now) {
    return { balance: 0, debt: 0, day: dayKey(now), today: { earned: 0, borrowed: 0, spent: 0, repaid: 0, interest: 0, penalty: 0 }, penaltyDay: false, rating: 0, cleanStreak: 0, bonusLimit: 0, breakToday: false, days: [], ledger: [], spends: [], lastSeen: +(now || new Date()) };
  }
  function log(w, type, min, note, now) { w.ledger.push({ ts: +(now || new Date()), type, min, note: note || '' }); if (w.ledger.length > 500) w.ledger.shift(); }

  // закрытие прошедших дней: проценты на долг, штрафной режим, бесплатные минуты
  function rollover(w, s, now) {
    now = now || new Date(); const today = dayKey(now); const events = [];
    if (+now < w.lastSeen - 10 * 60e3) events.push({ type: 'clockBack' });
    w.lastSeen = Math.max(w.lastSeen, +now);
    if (today <= w.day) return events;
    let guard = 0;
    while (w.day < today && guard++ < 400) {
      const closing = w.day; const endDebt = w.debt;
      w.days.push(Object.assign({ day: closing, endBalance: w.balance, endDebt }, w.today)); if (w.days.length > 120) w.days.shift();
      w.day = nextDay(closing);
      w.today = { earned: 0, borrowed: 0, spent: 0, repaid: 0, interest: 0, penalty: 0 };
      w.penaltyDay = endDebt > 0;
      // кредитный рейтинг: долг на конец дня — ступень вниз; 3 чистых дня — ступень вверх; 7 чистых при лучшем рейтинге — бонус +5
      if (w.rating == null) { w.rating = 0; w.cleanStreak = 0; w.bonusLimit = 0; }
      if (endDebt > 0) { w.cleanStreak = 0; w.bonusLimit = 0; if (s.ruleCreditRating && w.rating < 3) { w.rating += 1; events.push({ type: 'ratingDown', rating: w.rating }); } }
      else { w.cleanStreak += 1;
        if (s.ruleCreditRating && w.rating > 0 && w.cleanStreak >= 3) { w.rating -= 1; w.cleanStreak = 0; events.push({ type: 'ratingUp', rating: w.rating }); }
        else if (s.ruleCreditRating && w.rating === 0 && w.cleanStreak >= 7) { w.bonusLimit = Math.min(10, w.bonusLimit + 5); w.cleanStreak = 0; events.push({ type: 'bonus', bonus: w.bonusLimit }); } }
      // эскалация: второй день с долгом за неделю — вечер без гаджетов
      const debtDays = w.days.slice(-7).filter((x) => x.endDebt > 0).length;
      w.breakToday = !!(s.ruleEscalation && endDebt > 0 && debtDays >= 2);
      if (endDebt > 0) { const add = Math.ceil(endDebt * s.interestRate); w.debt += add; w.today.interest = add; log(w, 'interest', add, `проценты ${Math.round(s.interestRate * 100)}% на долг ${endDebt} мин`, now); events.push({ type: 'interest', add, day: closing }); }
      if (s.dailyFreeMinutes > 0) { w.balance += s.dailyFreeMinutes; log(w, 'free', s.dailyFreeMinutes, 'бесплатные минуты дня', now); }
    }
    return events;
  }
  function earn(w, s, minutes, now) {
    const room = Math.max(0, s.maxEarnPerDay - w.today.earned); const m = Math.min(minutes, room);
    const repay = Math.min(w.debt, m); w.debt -= repay; w.balance += m - repay;
    w.today.earned += m; w.today.repaid += repay; if (w.debt === 0) w.penaltyDay = false;
    log(w, 'earn', m, repay ? `из них ${repay} мин погасили долг` : '', now);
    return { credited: m, repaid: repay, capped: minutes - m };
  }
  const RATING_NAMES = ['отличный', 'хороший', 'слабый', 'заморожен'];
  function borrowCap(w, s) { const k = s.ruleCreditRating ? [1, 2 / 3, 1 / 3, 0][w.rating || 0] : 1; return Math.round(s.borrowDailyCap * k) + (s.ruleCreditRating ? (w.bonusLimit || 0) : 0); }
  function canBorrow(w, s) {
    if (s.ruleRepayFirst && w.penaltyDay && w.debt > 0) return { ok: false, max: 0, why: 'Вчера день закончился с долгом: кредит заморожен, пока долг не погашен.' };
    if (w.debt >= s.debtLimit) return { ok: false, max: 0, why: `Долг ${w.debt} мин — это не меньше лимита ${s.debtLimit} мин. Сначала погаси часть долга.` };
    const cap = borrowCap(w, s); const max = Math.max(0, cap - w.today.borrowed);
    if (!cap) return { ok: false, max: 0, why: 'Кредитный рейтинг заморожен. Три дня без долга вернут лимит.' };
    if (!max) return { ok: false, max: 0, why: `Сегодня уже взято ${w.today.borrowed} мин — это дневной лимит (${cap} мин).` };
    return { ok: true, max };
  }
  function borrow(w, s, minutes, now) {
    const c = canBorrow(w, s); if (!c.ok) return c; const m = Math.min(minutes, c.max);
    w.debt += m; w.balance += m; w.today.borrowed += m; log(w, 'borrow', m, '', now); return { ok: true, borrowed: m };
  }
  function spendAllowed(w, s) {
    if (s.ruleRepayFirst && w.penaltyDay && w.debt > 0) return { ok: false, why: 'Вчерашний день закончился с долгом. Сегодня сначала погаси долг заданиями — потом можно тратить.' };
    return { ok: true };
  }
  function startSpend(w, s, minutes, now) {
    now = now || new Date(); const a = spendAllowed(w, s); if (!a.ok) return a;
    if (activeSpend(w, now)) return { ok: false, why: 'Таймер уже идёт.' };
    if (minutes > w.balance) return { ok: false, why: `На балансе только ${w.balance} мин.` };
    w.balance -= minutes; w.today.spent += minutes;
    const sp = { start: +now, minutes, until: +now + minutes * 60e3, stoppedAt: null, day: dayKey(now) }; w.spends.push(sp); if (w.spends.length > 300) w.spends.shift();
    log(w, 'spend', minutes, '', now); return { ok: true, spend: sp };
  }
  function activeSpend(w, now) { now = +(now || new Date()); return w.spends.find((x) => !x.stoppedAt && x.until > now) || null; }
  function stopSpend(w, now) {
    now = +(now || new Date()); const sp = activeSpend(w, now); if (!sp) return 0;
    sp.stoppedAt = now; const back = Math.floor((sp.until - now) / 60e3); sp.refund = Math.max(0, back);
    if (back > 0) { w.balance += back; w.today.spent -= back; log(w, 'refund', back, 'закончил раньше', now); }
    return back;
  }
  function declaredMinutes(w, day, now) {
    now = +(now || new Date());
    // задекларировано = списанные с баланса минуты (за вычетом возврата при досрочной остановке)
    return w.spends.filter((x) => x.day === day).reduce((sum, x) => sum + x.minutes - (x.refund || 0), 0);
  }
  // вечерняя сверка: фактическое время по «Экранному времени» против задекларированного
  function reconcile(w, s, day, actualMinutes, now) {
    const declared = declaredMinutes(w, day, now); const extra = Math.max(0, actualMinutes - declared - s.reconcileTolerance);
    const penalty = Math.ceil(extra * s.penaltyMultiplier);
    if (penalty > 0) { w.debt += penalty; if (day === w.day) w.today.penalty += penalty; else { const d = w.days.find((x) => x.day === day); if (d) d.penalty = (d.penalty || 0) + penalty; } log(w, 'penalty', penalty, `сверка ${day}: факт ${actualMinutes}, задекларировано ${declared}`, now); }
    else log(w, 'reconcile', 0, `сверка ${day}: факт ${actualMinutes}, задекларировано ${declared} — сходится`, now);
    return { declared, extra, penalty };
  }
  // сколько минут даёт сессия
  function sessionMinutes(s, credits, n) { return Math.round(s.minutesPerSession * credits / Math.max(1, n)); }

  return { RATING_NAMES, borrowCap, SKILLS, SKILL_IDS, DEFAULT_SETTINGS, TIME_MULT, setRandom, fmt, parseAnswer, checkAnswer, newProgress, levelFor, chooseSkill, makeItem, timeLimit, updateProgress, analyzeSession,
    dayKey, nextDay, newWallet, rollover, earn, canBorrow, borrow, spendAllowed, startSpend, activeSpend, stopSpend, declaredMinutes, reconcile, sessionMinutes };
});
