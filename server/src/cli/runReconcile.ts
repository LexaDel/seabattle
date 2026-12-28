import 'dotenv/config';
import { runReconcileCommand } from './reconcileCommand.js';
import { createReconcileCommandDeps } from './reconcileCommandDeps.js';

void runReconcileCommand(createReconcileCommandDeps()).then((code) => {
  process.exitCode = code;
});
