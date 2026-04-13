function toPlainObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function toArray(value) {
  return Array.isArray(value) ? value.filter(item => item != null) : [];
}

function toStringArray(value) {
  return toArray(value).filter(item => typeof item === 'string');
}

export function normalizeBiohackerResult(result) {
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

export function getProtocolSections(protocol) {
  const safeProtocol = normalizeBiohackerResult({ protocol }).protocol;

  return [
    { title: 'Peptides', items: safeProtocol.peptides },
    { title: 'Supplements', items: safeProtocol.supplements },
    { title: 'Nutrition', items: safeProtocol.nutrition },
    { title: 'Sleep', items: safeProtocol.lifestyle.sleep },
    { title: 'Exercise', items: safeProtocol.lifestyle.exercise },
    { title: 'Stress', items: safeProtocol.lifestyle.stress },
    { title: 'Environment', items: safeProtocol.lifestyle.environment },
    { title: 'Diagnostic Tests', items: safeProtocol.diagnosticTests },
  ].filter(section => section.items.length > 0);
}
