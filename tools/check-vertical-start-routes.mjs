import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const verticalDir = path.join(root, 'definitions', 'verticals');
const routesSource = await readFile(path.join(root, 'client/src/lib/routes.ts'), 'utf8');
const routerSource = await readFile(path.join(root, 'client/src/app/PageRouter.tsx'), 'utf8');
const parserSource = await readFile(path.join(root, 'client/src/app/parseRoute.ts'), 'utf8');

function objectBlock(source, marker) {
  const markerIndex = source.indexOf(marker);
  if (markerIndex < 0) throw new Error(`Could not find route map ${marker}`);
  const openIndex = source.indexOf('Object.freeze({', markerIndex);
  const closeIndex = source.indexOf('\n});', openIndex);
  if (openIndex < 0 || closeIndex < 0) throw new Error(`Could not read route map ${marker}`);
  return source.slice(openIndex, closeIndex);
}

function objectKeys(block) {
  return new Set([...block.matchAll(/(?:'([^']+)'|([A-Za-z_$][\w$]*))\s*:/g)]
    .map((match) => match[1] || match[2]));
}

function stringEntries(block) {
  return new Map([...block.matchAll(/(?:'([^']+)'|([A-Za-z_$][\w$]*))\s*:\s*'([^']+)'/g)]
    .map((match) => [match[1] || match[2], match[3]]));
}

const aliases = stringEntries(objectBlock(routesSource, 'WORKBENCH_ROUTES'));
const pageRoutes = objectKeys(objectBlock(routerSource, 'const ROUTES'));
const reportTargets = new Map([
  ['reports/logistics/delivery-board', 'logistics-delivery-board'],
  ['reports/manufacturing/wip', 'manufacturing-wip'],
]);
const parserReportRoutes = new Set([...parserSource.matchAll(/a === 'reports' && b === '([^']+)' && c === '([^']+)'/g)]
  .map((match) => `reports/${match[1]}/${match[2]}`));
const issues = [];

for (const [alias, target] of aliases) {
  if (!pageRoutes.has(target)) issues.push(`Workbench alias "${alias}" targets missing page route "${target}".`);
}

for (const file of (await readdir(verticalDir)).filter((name) => name.endsWith('.json')).sort()) {
  const vertical = JSON.parse(await readFile(path.join(verticalDir, file), 'utf8'));
  const route = vertical.startRoute;
  const routePath = typeof route === 'string' ? route.replace(/^#\/?/, '').split('?')[0] : '';
  const parts = routePath.split('/').filter(Boolean);
  if (!route || !route.startsWith('#/') || !parts.length) {
    issues.push(`[${vertical.id}] startRoute is not a usable hash route.`);
    continue;
  }
  if (parts.length === 1) {
    const target = aliases.get(parts[0]);
    if (!target) issues.push(`[${vertical.id}] startRoute ${route} has no workbench alias.`);
    else if (!pageRoutes.has(target)) issues.push(`[${vertical.id}] startRoute ${route} resolves to missing page ${target}.`);
    continue;
  }
  const reportPath = parts.join('/');
  if (!parserReportRoutes.has(reportPath)) {
    issues.push(`[${vertical.id}] startRoute ${route} has no direct route in parseRoute.ts.`);
    continue;
  }
  const target = reportTargets.get(reportPath);
  if (!target) issues.push(`[${vertical.id}] startRoute ${route} has no verified report page target.`);
  else if (!pageRoutes.has(target)) issues.push(`[${vertical.id}] startRoute ${route} resolves to missing page ${target}.`);
}

if (issues.length) {
  console.error(issues.map((issue) => `- ${issue}`).join('\n'));
  process.exitCode = 1;
} else {
  console.log(`All ${(await readdir(verticalDir)).filter((name) => name.endsWith('.json')).length} vertical start routes resolve to existing workbench pages.`);
}
