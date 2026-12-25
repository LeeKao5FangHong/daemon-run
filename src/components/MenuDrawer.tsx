import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router';

import { zhTW } from '@/locales/zh-TW';

import { Mascot } from './Mascot';
import { CloseIcon } from './icons/CloseIcon';
import { LogoutIcon } from './icons/LogoutIcon';

type MenuItem = {
  to: string;
  label: string;
  icon?: ReactNode;
  // 有給就改用這個（開視窗），不換頁
  onSelect?: () => void;
  // 換頁時帶的 state
  state?: unknown;
  // 逐步導覽用的標記
  tourId?: string;
  // 這一項下方畫一條分隔線（只在手機版）
  hasDividerAfter?: boolean;
};

export type MenuProfile = {
  // 個人資料還沒讀到或讀取失敗時沒有，只顯示吉祥物
  name?: string;
  // 有給時整塊頭像可以點
  to?: string;
  onSelect?: () => void;
};

type MenuDrawerProps = {
  isOpen: boolean;
  items: readonly MenuItem[];
  // 放在選單最下方、上面有分隔線的項目
  footerItems?: readonly MenuItem[];
  // 引導「打開選單」後標亮最下方的項目（FR-EDIT-15、16）
  isFooterHighlighted?: boolean;
  profile?: MenuProfile;
  onClose: () => void;
  // 按「登出」：收起選單後交給版面處理
  onLogout?: () => void;
};

// 圖示固定占一格；沒有圖示的項目留同樣寬的空位，文字才對齊
function MenuItemContent({ item }: { item: MenuItem }) {
  return (
    <>
      <span className="flex size-6 shrink-0 items-center justify-center">{item.icon}</span>
      {item.label}
    </>
  );
}

// 圖示線條一律 2px（以「設定」圖示為準）：有些圖示的 viewBox 是 36，縮小後會比較細
const ICON_STROKE = '[&_svg_*]:stroke-2 [&_svg_*]:[vector-effect:non-scaling-stroke]';

// Penpot 65：每列高 50px，目前頁面是黃綠底深藍框的膠囊（框線與加粗，不只靠顏色）
const ROW_CLASS =
  'focus-ring flex min-h-12.5 shrink-0 items-center gap-3.5 rounded-full border-[1.5px] px-5 text-[1.0625rem]';

function menuLinkClass({ isActive }: { isActive: boolean }) {
  return `${ROW_CLASS} ${isActive ? 'border-primary bg-lime font-bold' : 'border-transparent font-medium hover:bg-surface-hover'}`;
}

// 選單最上方的頭像與名稱
function ProfileHead({ profile, onClose }: { profile: MenuProfile; onClose: () => void }) {
  const className = 'flex items-center gap-6 px-2.5';
  const content = (
    <>
      <Mascot className="mascot-look-down h-15 shrink-0" />
      {profile.name && <span className="text-[1.375rem] font-bold">{profile.name}</span>}
    </>
  );
  if (!profile.to) return <div className={className}>{content}</div>;
  return (
    <Link
      to={profile.to}
      data-sfx="button"
      // 吉祥物對螢幕閱讀器隱藏；沒有名稱時連結沒有文字，改用固定的用途說明（NFR-COM-06）
      aria-label={profile.name ? undefined : zhTW.nav.profile}
      className={`focus-ring press-bounce rounded-card ${className}`}
      onClick={(event) => {
        if (profile.onSelect) {
          event.preventDefault();
          profile.onSelect();
        }
        onClose();
      }}
    >
      {content}
    </Link>
  );
}

export function MenuDrawer({
  isOpen,
  items,
  footerItems = [],
  isFooterHighlighted = false,
  profile,
  onClose,
  onLogout,
}: MenuDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const footerRef = useRef<HTMLElement>(null);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isOpen) return undefined;
    dialog.showModal();
    // 點面板外的半透明背景也收起（背景的點擊會落在 dialog 本身，位置在它的左側外面）
    const closeOnBackdrop = (event: MouseEvent) => {
      if (event.target === dialog && event.clientX < dialog.getBoundingClientRect().left) {
        onCloseRef.current();
      }
    };
    dialog.addEventListener('click', closeOnBackdrop);
    return () => {
      dialog.removeEventListener('click', closeOnBackdrop);
      dialog.close();
    };
  }, [isOpen]);

  // 項目多、螢幕矮時最下方的項目在畫面外，標亮時捲過去
  useEffect(() => {
    if (isOpen && isFooterHighlighted) footerRef.current?.scrollIntoView?.({ block: 'end' });
  }, [isOpen, isFooterHighlighted]);

  // 外觀與速度比照排序面板（BottomSheet），改從右側滑入滑出。dialog 一直留在畫面上，收起時才有動畫
  return (
    <dialog
      ref={dialogRef}
      aria-label={zhTW.nav.menu}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="mr-0 ml-auto h-dvh max-h-none w-75 overflow-y-auto open:flex open:flex-col max-w-full translate-x-full rounded-l-[28px] border-2 border-r-0 border-primary bg-surface px-4 py-6 text-primary shadow-dialog transition-[translate,overlay,display] transition-discrete duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] backdrop:bg-overlay/0 backdrop:transition-[background-color,overlay,display] backdrop:transition-discrete backdrop:duration-300 open:translate-x-0 open:backdrop:bg-overlay/45 motion-reduce:transition-none motion-reduce:backdrop:transition-none starting:open:translate-x-full starting:open:backdrop:bg-overlay/0"
    >
      <div className="-mt-3 flex shrink-0 justify-end lg:mr-2">
        <button
          type="button"
          aria-label={zhTW.nav.closeMenu}
          data-menu-close
          onClick={onClose}
          className="flex size-11 cursor-pointer items-center justify-center rounded-full outline-hidden"
        >
          <CloseIcon />
        </button>
      </div>
      {profile && (
        <div className="shrink-0 px-2 pb-6">
          <ProfileHead profile={profile} onClose={onClose} />
          <div aria-hidden="true" className="mt-5 border-t border-line" />
        </div>
      )}
      {/* 選單裡的項目都播按鈕音效（data-sfx，見 SoundHost） */}
      <nav
        data-tour="menu-nav"
        aria-label={zhTW.nav.main}
        className={`flex flex-col gap-2.5 ${ICON_STROKE}`}
      >
        {items.map((item) => (
          <Fragment key={item.to}>
            <NavLink
              to={item.to}
              end={item.to === '/'}
              data-sfx="button"
              onClick={(event) => {
                if (item.onSelect) {
                  event.preventDefault();
                  item.onSelect();
                }
                onClose();
              }}
              className={menuLinkClass}
            >
              <MenuItemContent item={item} />
            </NavLink>
            {item.hasDividerAfter && (
              <div aria-hidden="true" className="mx-2 border-t border-line lg:hidden" />
            )}
          </Fragment>
        ))}
      </nav>
      <div className={`mx-2 mt-5 shrink-0 pt-4 ${ICON_STROKE}`}>
        <button
          type="button"
          onClick={() => {
            onClose();
            onLogout?.();
          }}
          className="focus-ring flex min-h-12.5 w-full cursor-pointer items-center gap-3.5 rounded-full px-3.5 text-[1.0625rem] font-bold text-error hover:bg-surface-hover"
        >
          <LogoutIcon />
          {zhTW.menu.logout}
        </button>
      </div>
      {footerItems.length > 0 && (
        <nav
          ref={footerRef}
          aria-label={zhTW.nav.more}
          className={`mt-auto flex shrink-0 flex-col gap-2 border-t-2 border-line pt-3 ${isFooterHighlighted ? 'pb-2' : ''} ${ICON_STROKE}`}
        >
          {footerItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              state={item.state}
              data-tour={item.tourId}
              onClick={onClose}
              data-sfx="button"
              // 帶查詢字串的項目是開啟面板，不是換頁，不標示為目前頁面
              className={({ isActive }) =>
                isFooterHighlighted
                  ? `${ROW_CLASS} border-primary bg-surface font-bold ring-4 ring-lime`
                  : menuLinkClass({ isActive: isActive && !item.to.includes('?') })
              }
            >
              <MenuItemContent item={item} />
            </NavLink>
          ))}
        </nav>
      )}
      {/* 固定在最下面、距底 3px。高度和負邊界相抵，不會推動上面的項目 */}
      <p
        className={`-mb-[21px] flex h-[21px] shrink-0 items-end justify-end px-2 text-caption leading-none text-muted ${footerItems.length > 0 ? '' : 'mt-auto'}`}
      >
        {zhTW.menu.version}
      </p>
    </dialog>
  );
}
