import {readFileSync, renameSync, writeFileSync} from 'node:fs';

const day = 24 * 60 * 60 * 1000;
const limit = 100;

// One loopback server owns the ledger. Reserve before sending anything to the provider.
export function createBudget(file, now = Date.now) {
  let calls = [];
  if (file) {
    try {
      calls = JSON.parse(readFileSync(file, 'utf8'));
      if (!Array.isArray(calls) || !calls.every(Number.isSafeInteger)) throw Error('Invalid CricAPI usage ledger');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return (required = 1) => {
    const time = now();
    const recent = calls.filter(at => at > time - day);
    if (recent.length + required > limit) {
      const error = Error('Daily CricAPI budget reached');
      const slotsNeeded = recent.length + required - limit;
      const oldestFirst = recent.toSorted((a,b) => a-b);
      error.retryAt = oldestFirst[slotsNeeded - 1] + day;
      throw error;
    }
    recent.push(time);
    if (file) {
      writeFileSync(file + '.tmp', JSON.stringify(recent), {mode:0o600});
      renameSync(file + '.tmp', file);
    }
    calls = recent;
  };
}
