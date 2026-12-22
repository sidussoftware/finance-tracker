import { PageHeader } from "./ui";

export function ComingSoon({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} />
      <p className="text-sm text-ink-2">In arrivo.</p>
    </>
  );
}
