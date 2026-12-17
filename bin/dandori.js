#!/usr/bin/env node
import { run } from '../src/cli.js';
import { DandoriError } from '../src/store.js';

try {
  console.log(await run(process.argv.slice(2)));
} catch (error) {
  if (!(error instanceof DandoriError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
