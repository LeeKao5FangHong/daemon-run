import { useId, type ReactNode } from 'react';

type ShowcaseSectionProps = {
  title: string;
  children: ReactNode;
};

export function ShowcaseSection({ title, children }: ShowcaseSectionProps) {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-4">
      <h2 id={titleId} className="text-title">
        {title}
      </h2>
      {children}
    </section>
  );
}
