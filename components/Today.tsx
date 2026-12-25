"use client";

import { END } from "@/lib/day";
import { longDate, sentence } from "@/lib/format";
import type { Rehearsal, Snapshot } from "@/lib/types";
import { DayView } from "./DayView";
import { useLive } from "./Live";
import { Mode } from "./Mode";
import { Notes } from "./Notes";

/** Before the day's first minute is recorded, or while there is no day to show. */
function Before({ firm }: { firm: Snapshot }) {
  const early = firm.sent.slice(11, 16) < "09:16";
  return (
    <>
      <section className="lead">
        {firm.running ? (
          <>
            <h1>{early ? "Waiting for the market to open" : "Waiting for prices"}</h1>
            <p>{early ? "The firm is awake. The market opens at 9:15 am, and the first check is at 11:00 am." : sentence(firm.now?.stage ?? "")}</p>
          </>
        ) : (
          <>
            <h1>{`${firm.days === 0 ? "The first session is" : "Next session:"} ${longDate(firm.next)}`}</h1>
            <p>Start the firm on the Mac before 11:00 am that day, with ./firm.sh, and leave the lid open. This page then follows it by itself.</p>
          </>
        )}
      </section>
      <Notes accounts={firm.accounts} day={null} n={0} latest chase={firm.limits.chase} />
    </>
  );
}

function Running({ firm }: { firm: Snapshot }) {
  const { day, now } = firm;
  if (!day?.path?.c.length) return <Before firm={firm} />;
  const open = firm.running && now?.day === day.date;
  return <DayView key={`${day.date}${open}`} day={day} accounts={firm.accounts} chase={firm.limits.chase} live={open && day.path.c.length < END ? { now, heard: firm.heard } : undefined} />;
}

export function Today({ rehearsal }: { rehearsal: Rehearsal }) {
  const { state, firm } = useLive();
  if (state === "ok" && !firm) {
    return (
      <section className="lead">
        <h1>Nothing from the Mac yet</h1>
        <p>You are signed in and the database answers, but the firm has not sent anything. Run ./firm.sh --site on the Mac once more.</p>
      </section>
    );
  }
  return (
    <>
      <Mode rehearsal={rehearsal} intro="Paper Firm trades SENSEX options with practice money. Fixed rules find the trades, and AI seats can shrink or stop them." />
      {firm ? <Running firm={firm} /> : <DayView day={rehearsal.day} accounts={rehearsal.accounts} chase={rehearsal.limits.chase} autoplay />}
    </>
  );
}
