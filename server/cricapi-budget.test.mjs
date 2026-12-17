import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createBudget} from './cricapi-budget.mjs';

test('100 calls survive restart and each slot reopens after 24 hours', t => {
  const dir = mkdtempSync(join(tmpdir(),'cricapi-budget-'));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  const file = join(dir,'usage.json');
  let time = 0;
  let reserve = createBudget(file,()=>time);
  for (;time<99;time++) reserve();
  reserve = createBudget(file,()=>time);
  assert.throws(()=>reserve(2), {retryAt:86400000});
  reserve();
  assert.throws(()=>reserve(), {retryAt:86400000});
  time = 86400000;
  assert.throws(()=>reserve(2), {retryAt:86400001});
  reserve();
  assert.throws(()=>reserve(), {retryAt:86400001});
});
