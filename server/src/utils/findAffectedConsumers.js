function isFieldAffected(changePath, usedField) {
  if (changePath === '(root)') return true;
  if (usedField === changePath) return true;

  // Match nested object fields (user -> user.email) and array items (items -> items[].id)
  return (
    usedField.startsWith(`${changePath}.`) ||
    usedField.startsWith(`${changePath}[`)
  );
}

function findAffectedConsumers(changes, consumers) {
  return changes.map((change) => {
    if (!change.breaking) {
      return { ...change, affectedConsumers: [] };
    }

    const isRootChange = change.path === '(root)';
    const affectedConsumers = [];

    for (const consumer of consumers) {
      const usedFields = Array.isArray(consumer.usedFields) ? consumer.usedFields : [];
      const matchedFields = isRootChange
        ? [...usedFields]
        : usedFields.filter((field) => isFieldAffected(change.path, field));

      // A breaking change at (root) impacts every consumer, even if usedFields is empty
      if (isRootChange || matchedFields.length > 0) {
        affectedConsumers.push({
          consumer: consumer._id,
          name: consumer.name,
          type: consumer.type,
          matchedFields,
        });
      }
    }

    return { ...change, affectedConsumers };
  });
}

module.exports = { findAffectedConsumers, isFieldAffected };
