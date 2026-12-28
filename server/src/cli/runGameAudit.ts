import 'dotenv/config';
import { runGameAuditCommand } from './gameAuditCommand.js';
import { createGameAuditCommandDeps } from './gameAuditCommandDeps.js';

void runGameAuditCommand(createGameAuditCommandDeps()).then((code) => {
  process.exitCode = code;
});
