"use client";

/** Jumps past the menu, for people who use the keyboard. It leaves the address alone, because on the Trades page that names the chosen trade. */
export function Skip() {
  return (
    <a
      className="skip"
      href="#main"
      onClick={(e) => {
        e.preventDefault();
        document.getElementById("main")!.focus();
      }}
    >
      Skip to the page
    </a>
  );
}
