import Link from "next/link";

export default function NotFound() {
  return (
    <section className="lead">
      <h1>There is no page here</h1>
      <p>
        <Link href="/">Go to today</Link>
      </p>
    </section>
  );
}
