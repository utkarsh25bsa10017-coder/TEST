import evidenceFile from "@/data/evidence.json";
import lastFile from "@/data/last.json";
import rehearsalFile from "@/data/rehearsal.json";
import type { Evidence, Rehearsal, Snapshot } from "./types";

/** Made by the bot: `python -m firm.site --export web/data`. */
export const evidence = evidenceFile as unknown as Evidence;
/** The bot's state when the site was published. It stands in when the newest one is not at hand. */
export const last = lastFile as unknown as Snapshot;
/** The practice run: the index as distances from its open, the firm's trades and what the AI seats said. No option prices by the minute. */
export const rehearsal = rehearsalFile as unknown as Rehearsal;
