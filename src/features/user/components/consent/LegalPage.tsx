import { Link, Navigate, useParams } from 'react-router';

import { ErrorState } from '@/components/ErrorState';
import { IconButton } from '@/components/IconButton';
import { BackIcon } from '@/components/icons/BackIcon';
import { LoadingState } from '@/components/LoadingState';
import { useLegalVersions } from '@/features/user/hooks/useConsent';
import { useGoBack } from '@/hooks/useGoBack';
import { LEGAL_PATHS } from '@/lib/legal';
import { zhTW } from '@/locales/zh-TW';
import type { LegalDocument } from '@/types/legal';

import { LegalContent } from './LegalContent';

const text = zhTW.legal;
const LINK_CLASS = 'focus-ring rounded-sm font-bold underline underline-offset-4';

// 條款的公開網頁，不用登入（FR-CONS-01、03）：目前版本、版本清單與舊版
export function LegalPage({ document }: { document: LegalDocument }) {
  const { version } = useParams();
  const goBack = useGoBack('/');
  const { data: versions, isError, refetch } = useLegalVersions(document);
  const path = LEGAL_PATHS[document];
  const shown = version ? versions?.find((item) => item.version === version) : versions?.[0];
  const isOld = shown !== undefined && shown !== versions?.[0];

  // 沒有這一版：回到目前版本
  if (versions && !shown) return <Navigate to={path} replace />;

  return (
    <main className="relative h-dvh overflow-y-auto px-4 py-6 text-primary">
      <article className="mx-auto flex w-full max-w-180 flex-col gap-4 rounded-card border-2 border-primary bg-surface p-5 md:p-8">
        <header className="flex items-center gap-2">
          <IconButton isQuiet aria-label={zhTW.nav.back} onClick={goBack}>
            <BackIcon />
          </IconButton>
          <h1 className="text-title">{text.names[document]}</h1>
        </header>
        {isError ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : !shown ? (
          <LoadingState heightClass="min-h-60" />
        ) : (
          <>
            {isOld && (
              <p className="flex flex-wrap gap-x-3 gap-y-1 rounded-input border-2 border-primary bg-cream px-4 py-3 text-body">
                <strong>{text.oldVersion}</strong>
                <Link to={path} className={LINK_CLASS}>
                  {text.seeCurrent}
                </Link>
              </p>
            )}
            <p className="text-small text-muted">{text.version(shown.version)}</p>
            <LegalContent blocks={shown.blocks} />
            <section
              aria-labelledby="legal-versions"
              className="mt-4 border-t-2 border-primary/10 pt-4"
            >
              <h2 id="legal-versions" className="text-button font-bold">
                {text.versions}
              </h2>
              <ul className="mt-2 flex flex-col gap-2">
                {versions?.map((item, index) => (
                  <li
                    key={item.version}
                    className="flex flex-wrap items-baseline gap-x-3 text-body"
                  >
                    <Link
                      to={index === 0 ? path : `${path}/${item.version}`}
                      aria-current={item === shown ? 'page' : undefined}
                      className={LINK_CLASS}
                    >
                      {item.version}
                    </Link>
                    <span>{item.summary}</span>
                    {index === 0 && (
                      <span className="text-small text-muted">{text.currentVersion}</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </article>
    </main>
  );
}
