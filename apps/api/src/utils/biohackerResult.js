function toPlainObject(value) {
  if (!value) return {};

  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  return typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function toArray(value) {
  return Array.isArray(value) ? value.filter(item => item != null) : [];
}

function toStringArray(value) {
  return toArray(value).filter(item => typeof item === 'string');
}

function normalizeBiohackerResult(result) {
  const safeResult = toPlainObject(result);
  const protocol = toPlainObject(safeResult.protocol);
  const lifestyle = toPlainObject(protocol.lifestyle);

  return {
    ...safeResult,
    healthReport: toPlainObject(safeResult.healthReport),
    monitoredIssues: toArray(safeResult.monitoredIssues),
    protocol: {
      ...protocol,
      lifestyle: {
        sleep: toStringArray(lifestyle.sleep),
        exercise: toStringArray(lifestyle.exercise),
        stress: toStringArray(lifestyle.stress),
        environment: toStringArray(lifestyle.environment),
      },
      nutrition: toArray(protocol.nutrition),
      peptides: toArray(protocol.peptides),
      supplements: toArray(protocol.supplements),
      diagnosticTests: toArray(protocol.diagnosticTests || protocol.diagnostic_tests),
    },
    disclaimer: typeof safeResult.disclaimer === 'string' ? safeResult.disclaimer : '',
  };
}

module.exports = {
  normalizeBiohackerResult,
};
