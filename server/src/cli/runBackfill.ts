import 'dotenv/config';
import { runBackfillCommand } from './backfillCommand.js';
import { createBackfillCommandDeps } from './backfillCommandDeps.js';

void runBackfillCommand(createBackfillCommandDeps()).then((code) => {
  process.exitCode = code;
});
