import test from 'node:test';
import assert from 'node:assert/strict';
import survey from '../public/survey.js';
const job = over => ({ stages: [{ price: 1000 }], contract: 'unknown', trader: 'unknown', ...over });

test('company and agreement questions only appear when they apply', () => {
  assert.equal(survey.surveySteps(job()).length, 14);
  assert.ok(!survey.surveySteps(job({ trader: 'sole' })).includes('c-status'));
  assert.ok(survey.surveySteps(job({ trader: 'company' })).includes('c-status'));
  assert.ok(!survey.surveySteps(job({ contract: 'verbal' })).includes('terms'));
  assert.ok(survey.surveySteps(job({ contract: 'signed' })).includes('terms'));
});
test('paid and built wait for a price, and a job split into stages keeps its figures', () => {
  assert.ok(!survey.surveySteps(job({ stages: [{ price: '' }] })).includes('paid'));
  const split = survey.surveySteps(job({ stages: [{ price: 1 }, { price: 2 }] }));
  assert.ok(!split.includes('price') && !split.includes('paid') && split[0] === 'timing');
});
