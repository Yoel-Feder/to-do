import Link from "next/link";

export default function NotFound() {
  return (
    <main className="card">
      <h1>Not found</h1>
      <p>This page doesn’t exist, or it isn’t yours to see.</p>
      <Link href="/">Go to my boards</Link>
    </main>
  );
}
