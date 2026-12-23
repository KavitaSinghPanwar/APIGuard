const typeOf = (v) =>
  v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;

function compareJson(before, after, path = '', changes = []) {
  const oldType = typeOf(before);
  const newType = typeOf(after);

  if (oldType !== newType) {
    changes.push({ path: path || '(root)', kind: 'type_changed', oldType, newType, breaking: true });
  } else if (oldType === 'object') {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    for (const key of keys) {
      const next = path ? `${path}.${key}` : key;
      if (!Object.hasOwn(after, key)) {
        changes.push({ path: next, kind: 'removed', breaking: true });
      } else if (!Object.hasOwn(before, key)) {
        changes.push({ path: next, kind: 'added', breaking: false });
      } else {
        compareJson(before[key], after[key], next, changes);
      }
    }
  } else if (oldType === 'array' && before.length && after.length) {
    compareJson(before[0], after[0], `${path}[]`, changes);
  }
  return changes;
}

module.exports = compareJson;
