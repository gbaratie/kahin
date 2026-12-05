import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_QUIZ_IMPORT_BYTES, parseQuizImport } from '../src/qcm/quizImport';

const source = readFileSync(
  new URL('../../../docs/examples/qcm-import.json', import.meta.url),
  'utf-8'
);
const example = () => JSON.parse(source);

test('loads the documented example and keeps the selected answer in order', () => {
  const draft = parseQuizImport('\uFEFF' + source);
  assert.equal(draft.coefficient, 1);
  assert.equal(
    draft.questions[0].choices[draft.questions[0].correctChoiceIndex],
    '14 h 45'
  );
  assert.equal(draft.questions[0].timerSeconds, 20);
  assert.equal(draft.questions[0].playMode, 'discovery');
});

test('rejects invalid JSON and oversized input', () => {
  assert.throws(() => parseQuizImport('not JSON'), /JSON valide/);
  assert.throws(
    () => parseQuizImport('é'.repeat(MAX_QUIZ_IMPORT_BYTES / 2 + 1)),
    /256 Kio/
  );
});

test('rejects ambiguous or missing answers without changing answer positions', () => {
  for (const index of [undefined, -1, 0.5, 4, '1', [1, 2]]) {
    const data = example();
    data.questions[0].correctChoiceIndex = index;
    assert.throws(
      () => parseQuizImport(JSON.stringify(data)),
      /une seule bonne réponse/
    );
  }
  const data = example();
  data.questions[0].choices[0].label = ' 14 h  45 ';
  assert.throws(
    () => parseQuizImport(JSON.stringify(data)),
    /choix sont identiques/
  );
  data.questions[0].choices[0].label = '';
  assert.throws(() => parseQuizImport(JSON.stringify(data)), /non vide/);
});

test('rejects existing IDs, unsupported types and unrecognised fields', () => {
  for (const fields of [
    { id: 'existing-question' },
    { themeId: 'existing-theme' },
    { correctChoices: [0, 1] },
    { type: 'word_cloud' },
    { timerSeconds: 301 },
    { playMode: 'unknown' },
  ]) {
    const data = example();
    Object.assign(data.questions[0], fields);
    assert.throws(() => parseQuizImport(JSON.stringify(data)), /Question 1/);
  }
});
