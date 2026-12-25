/** Keeps the public recording out of sight while a signed-in visitor's own figures load. The CSS looks at <html data-member>. */
export function Hold({ children }: { children: React.ReactNode }) {
  return (
    <>
      <p className="holding" role="status">
        Loading the live accounts…
      </p>
      <div className="held">{children}</div>
    </>
  );
}
