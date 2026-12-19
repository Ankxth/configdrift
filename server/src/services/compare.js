// Each snapshot is { environment, keys }. Nothing here reads or writes the database.

export function compareEnvironments(snapshots) {
  const environments = snapshots.map((snapshot) => snapshot.environment).sort();

  // Map and Set, because a key can be called "constructor" or "__proto__"
  const foundIn = new Map();
  for (const { environment, keys } of snapshots) {
    for (const name of keys) {
      if (!foundIn.has(name)) foundIn.set(name, new Set());
      foundIn.get(name).add(environment);
    }
  }

  const keys = [...foundIn.keys()].sort().map((name) => ({
    name,
    presentIn: environments.filter((env) => foundIn.get(name).has(env)),
    missingIn: environments.filter((env) => !foundIn.get(name).has(env)),
  }));

  return {
    environments,
    keys,
    summary: {
      totalKeys: keys.length,
      keysWithDrift: keys.filter((key) => key.missingIn.length > 0).length,
    },
  };
}

// Keys that are in "from" but not in "other"
function onlyIn(from, other) {
  const otherSet = new Set(other);
  return from.filter((name) => !otherSet.has(name)).sort();
}

export function checkPair(base, target) {
  const missingInTarget = onlyIn(base.keys, target.keys);
  return {
    base: base.environment,
    target: target.environment,
    pass: missingInTarget.length === 0,
    missingInTarget,
    extraInTarget: onlyIn(target.keys, base.keys),
  };
}
