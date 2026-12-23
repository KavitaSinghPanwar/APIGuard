const test = require('node:test');
const assert = require('node:assert');
const compareJson = require('../src/utils/compareJson');

test('a rename shows as removed and added', () => {
  const result = compareJson({ userName: 'A' }, { name: 'A' });
  assert.deepStrictEqual(result.map((c) => c.kind), ['removed', 'added']);
});

test('finds a type change inside an array', () => {
  const [change] = compareJson({ items: [{ id: 1 }] }, { items: [{ id: '1' }] });
  assert.strictEqual(change.path, 'items[].id');
  assert.strictEqual(change.breaking, true);
});

test('a changed value with the same type is fine', () => {
  assert.deepStrictEqual(compareJson({ age: 20 }, { age: 30 }), []);
});
