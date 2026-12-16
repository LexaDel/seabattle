import 'dotenv/config';
import { createServerInstance } from './server.js';

const server = createServerInstance();

void server.start();
