// Asks the questions and prints the result, for the tests that press keys.
import { parseFlags } from '../src/options.ts';
import { completeOptions } from '../src/prompts.ts';

console.log(`RESULT ${JSON.stringify(await completeOptions(parseFlags(process.argv.slice(2))))}`);
