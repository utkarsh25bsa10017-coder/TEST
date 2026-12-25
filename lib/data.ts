import evidenceFile from "@/data/evidence.json";
import rehearsalFile from "@/data/rehearsal.json";
import type { Evidence, Rehearsal } from "./types";

/** Made by the bot: `python -m firm.site --export web/data`. */
export const evidence = evidenceFile as unknown as Evidence;
/** The practice run that visitors see: the index as distances from its open, the firm's own trades and what the AI seats said. No option prices by the minute. */
export const rehearsal = rehearsalFile as unknown as Rehearsal;
