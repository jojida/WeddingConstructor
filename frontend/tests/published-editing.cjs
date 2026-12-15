const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const source = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/app/editor/SetupStep.tsx'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
}).outputText;

function setup(lockNames, weddingDate) {
  let cursor = 0;
  const state = [], submitted = [];
  const element = (type, props) => ({ type, props });
  const context = {
    exports: {}, Date,
    document: { getElementById: () => ({ focus() {} }) },
    require(name) {
      if (name === 'react') return {
        useEffect() {}, useMemo: fn => fn(), useRef: value => ({ current: value }),
        useState(value) {
          const index = cursor++;
          if (!(index in state)) state[index] = typeof value === 'function' ? value() : value;
          return [state[index], next => { state[index] = typeof next === 'function' ? next(state[index]) : next; }];
        },
      };
      if (name === 'react/jsx-runtime') return { jsx: element, jsxs: element };
      if (name === '@/lib/constants') return { TEMPLATES: [{ id: 'calla', name: 'Каллы' }], ALL_TEMPLATES: [] };
      if (name === '@/lib/preview-names') return { readPreviewNames: () => null };
      if (name === './PreviewDevice') return { useMediaQuery: () => false, DEVICE_OPTIONS: [] };
      if (name === 'next/link' || name === 'lucide-react' || name.endsWith('.css') || name === './SitePreview' || name === '@/components/TemplatePreview') return {};
      throw new Error(`Unexpected import ${name}`);
    },
  };
  vm.runInNewContext(source, context);
  const props = {
    templateId: 'calla', lockNames, device: 'window', onDevice() {},
    initialData: { groomName: 'Иван', brideName: 'Анна', weddingDate, weddingTime: '15:00', venue: 'Старое место' },
    previewBase: {}, onComplete: value => submitted.push(value),
  };
  const render = () => { cursor = 0; return context.exports.default(props); };
  function find(node, predicate) {
    if (!node || typeof node !== 'object') return undefined;
    if (predicate(node)) return node;
    for (const child of [node.props?.children].flat(Infinity)) {
      const match = find(child, predicate);
      if (match) return match;
    }
  }
  const input = id => find(render(), node => node.props?.id === `setup-${id}`).props;
  const submit = () => find(render(), node => node.type === 'button' && node.props.children === 'Продолжить →').props.onClick();
  return { input, submit, submitted };
}

const futureDate = () => {
  const date = new Date();
  date.setFullYear(date.getFullYear() + 1);
  return date.toISOString().slice(0, 10);
};

test('published setup locks both names and saves changes to date, time and place', () => {
  const form = setup(true, futureDate());
  for (const key of ['groomName', 'brideName']) assert.equal(form.input(key).disabled, true);
  const changes = { weddingDate: futureDate(), weddingTime: '17:00', venue: 'Новое место', venueAddress: 'Новый адрес', mapLink: 'https://maps.example.test/new' };
  for (const [key, value] of Object.entries(changes)) {
    assert.notEqual(form.input(key).disabled, true);
    form.input(key).onChange({ target: { value } });
  }
  form.submit();
  assert.equal(form.submitted.length, 1);
  for (const [key, value] of Object.entries(changes)) assert.equal(form.submitted[0][key], value);
  assert.equal(form.submitted[0].groomName, 'Иван');
  assert.equal(form.submitted[0].brideName, 'Анна');
});

test('existing published sites can update a place after their wedding date', () => {
  const form = setup(true, '2020-06-12');
  form.input('venue').onChange({ target: { value: 'Уточнённое место' } });
  form.submit();
  assert.equal(form.submitted.length, 1);
  assert.equal(form.submitted[0].venue, 'Уточнённое место');
  assert.equal(form.submitted[0].weddingDate, '2020-06-12');
});

test('draft names remain editable and new dates in the past are rejected', () => {
  const form = setup(false, futureDate());
  assert.notEqual(form.input('groomName').disabled, true);
  assert.notEqual(form.input('brideName').disabled, true);
  form.input('groomName').onChange({ target: { value: 'Пётр' } });
  form.submit();
  assert.equal(form.submitted[0].groomName, 'Пётр');
  form.input('weddingDate').onChange({ target: { value: '2020-06-12' } });
  form.submit();
  assert.equal(form.submitted.length, 1);
});
