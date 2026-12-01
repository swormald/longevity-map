import { readFileSync } from 'node:fs';
import Ajv from 'ajv';

const readData = name => JSON.parse(readFileSync(new URL(`../../../data/${name}`, import.meta.url), 'utf8'));
const sites = readData('sites.json');
const schema = readData('sites.schema.json');
const ajv = new Ajv({ allErrors: true });

ajv.addFormat('uri', {
  type: 'string',
  validate: value => URL.canParse(value),
});

if (!ajv.validate(schema, sites)) {
  console.error(ajv.errorsText(ajv.errors, { separator: '\n', dataVar: 'sites.json' }));
  process.exit(1);
}

const ids = new Set();
for (const { id } of sites) {
  if (ids.has(id)) {
    console.error(`Duplicate site ID: ${id}`);
    process.exit(1);
  }
  ids.add(id);
}

console.log(`Validated ${sites.length} site records.`);
