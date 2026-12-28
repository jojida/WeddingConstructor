const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, filename);
const { TEMPLATES, templateSampleDate, sampleWeddingDate } = require('../src/lib/constants.ts');
const { demoInviteData } = require('../src/lib/demo-invite.ts');

test('Vitrage keeps a winter date and leaves time for guests to respond', () => {
  const vitrage = TEMPLATES.find(t => t.id === 'vitrage');
  for (let month = 0; month < 24; month++) {
    const now = Date.UTC(2027, month, 28);
    const date = templateSampleDate(vitrage, now);
    assert.match(date, /^\d{4}-12-12$/);
    assert.ok(date >= sampleWeddingDate(90, now));
    assert.ok(date < sampleWeddingDate(90, Date.UTC(2028, month, 28)));
  }
});

test('a date entered by the couple overrides the seasonal example', () => {
  assert.equal(demoInviteData('vitrage', '2028-08-01').weddingDate, '2028-08-01');
});
