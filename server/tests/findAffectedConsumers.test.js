const test = require('node:test');
const assert = require('node:assert');
const compareJson = require('../src/utils/compareJson');
const { findAffectedConsumers } = require('../src/utils/findAffectedConsumers');

const consumers = [
  { _id: 'c1', name: 'Profile Screen', type: 'screen', usedFields: ['user.profile.email', 'items[].id'] },
  { _id: 'c2', name: 'Billing Service', type: 'service', usedFields: ['user.billing.plan', 'username'] },
  { _id: 'c3', name: 'Health Ping', type: 'service', usedFields: [] },
];

test('marks only consumers using the exact changed field', () => {
  const changes = [{ path: 'user.profile.email', kind: 'removed', breaking: true }];
  const [result] = findAffectedConsumers(changes, consumers);

  assert.strictEqual(result.kind, 'removed');
  assert.strictEqual(result.breaking, true);
  assert.deepStrictEqual(
    result.affectedConsumers.map((c) => c.name),
    ['Profile Screen']
  );
  assert.deepStrictEqual(result.affectedConsumers[0].matchedFields, ['user.profile.email']);
});

test('non-breaking added changes affect no consumers', () => {
  const changes = compareJson({ user: { id: 1 } }, { user: { id: 1, nickname: 'A' } });
  const results = findAffectedConsumers(changes, consumers);

  assert.strictEqual(results.length, 1);
  assert.strictEqual(results[0].kind, 'added');
  assert.strictEqual(results[0].breaking, false);
  assert.deepStrictEqual(results[0].affectedConsumers, []);
});

test('removing a parent object marks consumers using nested fields as affected', () => {
  const before = { user: { profile: { email: 'a@b.com' }, billing: { plan: 'pro' } } };
  const after = {};
  const changes = compareJson(before, after);
  const [result] = findAffectedConsumers(changes, consumers);

  assert.strictEqual(result.path, 'user');
  assert.strictEqual(result.kind, 'removed');
  assert.strictEqual(result.breaking, true);
  assert.deepStrictEqual(
    result.affectedConsumers.map((c) => ({ name: c.name, matchedFields: c.matchedFields })),
    [
      { name: 'Profile Screen', matchedFields: ['user.profile.email'] },
      { name: 'Billing Service', matchedFields: ['user.billing.plan'] },
    ]
  );
});

test('changing a parent object type marks nested-field consumers as affected', () => {
  const before = { user: { profile: { email: 'a@b.com' } } };
  const after = { user: 'deleted' };
  const changes = compareJson(before, after);
  const [result] = findAffectedConsumers(changes, consumers);

  assert.strictEqual(result.path, 'user');
  assert.strictEqual(result.kind, 'type_changed');
  assert.strictEqual(result.breaking, true);
  assert.deepStrictEqual(
    result.affectedConsumers.map((c) => c.name),
    ['Profile Screen', 'Billing Service']
  );
});

test('removing a parent array marks consumers using array item fields as affected', () => {
  const before = { items: [{ id: 1, title: 'Book' }] };
  const after = {};
  const changes = compareJson(before, after);
  const [result] = findAffectedConsumers(changes, consumers);

  assert.strictEqual(result.path, 'items');
  assert.strictEqual(result.kind, 'removed');
  assert.strictEqual(result.breaking, true);
  assert.deepStrictEqual(
    result.affectedConsumers.map((c) => ({ name: c.name, matchedFields: c.matchedFields })),
    [{ name: 'Profile Screen', matchedFields: ['items[].id'] }]
  );
});

test('changing a parent array type marks consumers using array item fields as affected', () => {
  const before = { items: [{ id: 1 }] };
  const after = { items: { id: 1 } };
  const changes = compareJson(before, after);
  const [result] = findAffectedConsumers(changes, consumers);

  assert.strictEqual(result.path, 'items');
  assert.strictEqual(result.kind, 'type_changed');
  assert.strictEqual(result.breaking, true);
  assert.deepStrictEqual(
    result.affectedConsumers.map((c) => c.name),
    ['Profile Screen']
  );
});

test('changing an array element type marks consumers using nested fields in that element', () => {
  const before = { items: [{ id: 1 }] };
  const after = { items: ['1'] };
  const changes = compareJson(before, after);
  const [result] = findAffectedConsumers(changes, consumers);

  assert.strictEqual(result.path, 'items[]');
  assert.strictEqual(result.kind, 'type_changed');
  assert.deepStrictEqual(
    result.affectedConsumers.map((c) => c.name),
    ['Profile Screen']
  );
});

test('does not falsely match similar field prefixes like user vs username', () => {
  const changes = [{ path: 'user', kind: 'removed', breaking: true }];
  const onlyUsername = [
    { _id: 'c4', name: 'Login Banner', type: 'screen', usedFields: ['username'] },
  ];
  const [result] = findAffectedConsumers(changes, onlyUsername);

  assert.deepStrictEqual(result.affectedConsumers, []);
});

test('breaking change at (root) marks every consumer as affected, even with empty usedFields', () => {
  const changes = compareJson({ id: 1 }, [{ id: 1 }]);
  const [result] = findAffectedConsumers(changes, consumers);

  assert.strictEqual(result.path, '(root)');
  assert.strictEqual(result.kind, 'type_changed');
  assert.strictEqual(result.breaking, true);
  assert.deepStrictEqual(
    result.affectedConsumers.map((c) => c.name),
    ['Profile Screen', 'Billing Service', 'Health Ping']
  );
  assert.deepStrictEqual(result.affectedConsumers[2].matchedFields, []);
});
