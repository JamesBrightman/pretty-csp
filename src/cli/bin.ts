#!/usr/bin/env node
import { runCli } from './index';

void runCli(process.argv.slice(2), {
  out: (message) => console.log(message),
  error: (message) => console.error(message),
}).then((code) => {
  process.exitCode = code;
});
