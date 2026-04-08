#!/usr/bin/env node
import dotenv from "dotenv";
dotenv.config({ override: true });
import { Command } from "commander";
import { auditCommand } from "./commands/audit";
import { improveCommand } from "./commands/improve";

const program = new Command();

program
  .name("vril")
  .description("vrillabs CLI")
  .version("0.1.0");

program
  .command("audit <projectPath>")
  .description("Audit a project")
  .action(auditCommand);

program
  .command("improve <projectPath>")
  .description("Improve a project")
  .action(improveCommand);

program.parse(process.argv);
