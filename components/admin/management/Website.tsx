import Link from "next/link";

export function Website() {
  return (
    <section>
      <h2>Public website</h2>
      <p>
        Open the current homepage in a new tab. Local content editing and draft
        previews are still in development.
      </p>
      <div className="ph-actions">
        <Link href="/" target="_blank" rel="noopener noreferrer">
          View homepage
        </Link>
        <Link href="/admin/settings/availability">Manage booking hours</Link>
      </div>
    </section>
  );
}
