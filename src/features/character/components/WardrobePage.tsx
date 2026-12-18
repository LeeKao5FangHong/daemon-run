import { useId, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { Button } from '@/components/Button';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { SceneryPageFrame } from '@/components/SceneryPageFrame';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { useCharacterLook } from '../hooks/useCharacterLook';
import { useSaveCharacterLook } from '../hooks/useSaveCharacterLook';
import { useSeenOnLeaveTab } from '../hooks/useNewOutfitSeen';
import { useColors, useShopItems } from '../hooks/useShopItems';
import { isSameLook, selectAccessory, selectColor, slotOf, toDraft } from '../lookDraft';
import { toMascotLook } from '../mascotLook';
import { useNewOutfits } from '../newOutfitStore';
import type { AccessoryCategory, SaveLookInput } from '../types';
import { AccessoryGrid } from './AccessoryGrid';
import { ColorSwatchList } from './ColorSwatchList';
import { CharacterStage } from './CharacterStage';
import { TABPANEL_CREAM_CLASS } from './folderTab';
import { WARDROBE_TABS, WardrobeTabs, type WardrobeTab } from './WardrobeTabs';
import { TryOnLabels, type TryOnEntry } from './TryOnPanel';
import { WardrobeLeaveDialog } from './WardrobeLeaveDialog';

const text = zhTW.character.wardrobe;

const isTab = (value: string | null): value is WardrobeTab =>
  WARDROBE_TABS.includes(value as WardrobeTab);

// 角色衣櫃（FR-CHAR-03..07）：上方預覽，下方分頁。選擇後預覽即時更新，按「儲存」才寫入
export function WardrobePage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const panelId = useId();
  const look = useCharacterLook();
  const colors = useColors();
  const accessories = useShopItems();
  const save = useSaveCharacterLook();
  // 草稿只存在這個畫面；null 表示還沒有任何變更
  const [draft, setDraft] = useState<SaveLookInput | null>(null);
  // 試穿：沒擁有的顏色或配件先放在預覽上看看，不算已選擇、不會儲存、也不算變更
  const [tryOn, setTryOn] = useState<Partial<Record<WardrobeTab, string>>>({});
  const [isLeaveOpen, setLeaveOpen] = useState(false);
  // 新獲得、還沒看過的服裝與顏色：卡片加 NEW、所屬分頁加「!」；消除方式見 useNewOutfitSeen
  const newIds: ReadonlySet<string> = new Set(useNewOutfits().unseenIds);

  // 有新服裝或新顏色的分頁
  const newTabs = new Set<WardrobeTab>([
    ...(accessories.data ?? []).filter((item) => newIds.has(item.id)).map((item) => item.category),
    ...((colors.data ?? []).some((color) => newIds.has(color.id)) ? (['color'] as const) : []),
  ]);

  const tabParam = params.get('tab');
  const tab: WardrobeTab = isTab(tabParam) ? tabParam : 'color';
  const equipId = params.get('equip');
  // 看過的分類，切走或離開衣櫃時新品提示一併清掉
  useSeenOnLeaveTab(tab, (leaving) =>
    leaving === 'color'
      ? (colors.data ?? []).map((color) => color.id)
      : (accessories.data ?? []).filter((item) => item.category === leaving).map((item) => item.id),
  );

  // 商店「立即穿戴」帶來的配件：載入完成後放進草稿，還沒儲存（AC-SHOP-05）
  const [isEquipApplied, setEquipApplied] = useState(false);
  if (!isEquipApplied && equipId && look.data && accessories.data) {
    setEquipApplied(true);
    const item = accessories.data.find((entry) => entry.id === equipId && entry.isOwned);
    if (item) setDraft(selectAccessory(toDraft(look.data), item.category, item.id));
  }

  const saved = look.data ? toDraft(look.data) : undefined;
  const current = draft ?? saved;
  const isDirty = !!draft && !!saved && !isSameLook(draft, saved);

  const previewLook = useMemo(
    () =>
      current && colors.data && accessories.data
        ? toMascotLook(
            {
              colorId: tryOn.color ?? current.colorId,
              faceId: tryOn.face ?? current.faceId,
              hatId: tryOn.hat ?? current.hatId,
              accessoryId: tryOn.accessory ?? current.accessoryId,
            },
            colors.data,
            accessories.data,
          )
        : undefined,
    [current, tryOn, colors.data, accessories.data],
  );
  const setTryOnFor = (key: WardrobeTab, id: string | null) =>
    setTryOn((previous) => {
      if (id === null) {
        if (!(key in previous)) return previous;
        const { [key]: _removed, ...rest } = previous;
        return rest;
      }
      return { ...previous, [key]: id };
    });

  // 試穿中的物品，依分頁順序（顏色、面飾、帽子、配件）從左排到右
  const tryOnEntries = WARDROBE_TABS.flatMap((key): TryOnEntry[] => {
    const id = tryOn[key];
    if (!id) return [];
    if (key === 'color') {
      const color = colors.data?.find((entry) => entry.id === id);
      return color ? [{ key, name: color.name }] : [];
    }
    const item = accessories.data?.find((entry) => entry.id === id);
    return item ? [{ key, name: item.name }] : [];
  });
  const isTryingOn = tryOnEntries.length > 0;

  const goBack = () => void navigate('/character');
  const handleBack = () => (isDirty ? setLeaveOpen(true) : goBack());

  const change = (next: SaveLookInput) => {
    setDraft(next);
    save.reset();
  };

  const handleSave = () => {
    if (!draft) return;
    save.mutate(draft, {
      onSuccess: () => {
        setDraft(null);
        showToast(text.saved);
      },
    });
  };

  const hasChanges = isDirty || Object.keys(tryOn).length > 0;
  const handleReset = () => {
    setDraft(null);
    setTryOn({});
    save.reset();
  };
  const footer = (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      {isTryingOn && (
        <p className="flex h-full min-w-0 flex-1 items-center justify-center text-center text-small font-bold">
          {text.tryOnCannotSave}
        </p>
      )}
      <Button
        variant="white"
        size="pill"
        className="ml-auto h-10! w-22! shrink-0 text-button!"
        disabled={!hasChanges}
        onClick={handleReset}
      >
        {text.reset}
      </Button>
      <Button
        size="pill"
        className="h-10! w-22! shrink-0 text-button!"
        disabled={!isDirty || save.isPending || isTryingOn}
        onClick={handleSave}
      >
        {save.isPending ? text.saving : text.save}
      </Button>
    </div>
  );

  const isError = look.isError || colors.isError || accessories.isError;
  const isPending = !current || !colors.data || !accessories.data;

  let body;
  if (isError) {
    body = (
      <ErrorState
        title={text.loadFailedTitle}
        onRetry={() => {
          void look.refetch();
          void colors.refetch();
          void accessories.refetch();
        }}
      />
    );
  } else if (isPending || !previewLook) {
    body = <LoadingState heightClass="min-h-[50dvh]" />;
  } else {
    const category = (tab === 'color' ? undefined : tab) as AccessoryCategory | undefined;
    body = (
      <div className="flex flex-col">
        <section aria-label={text.previewLabel}>
          <CharacterStage look={previewLook}>
            <TryOnLabels
              entries={tryOnEntries}
              onRemove={(key) => setTryOnFor(key as WardrobeTab, null)}
            />
          </CharacterStage>
        </section>
        {/* 分頁與面板要貼在一起（分頁往下蓋住面板上緣的距離是照這個間距算的） */}
        <div className="mt-[15px] flex flex-col gap-5">
          <WardrobeTabs
            newTabs={newTabs}
            tab={tab}
            panelId={panelId}
            onChange={(next) => setParams({ tab: next }, { replace: true })}
          />
          <div
            role="tabpanel"
            id={panelId}
            aria-labelledby={`wardrobe-tab-${tab}`}
            className={`${TABPANEL_CREAM_CLASS} pt-3! pb-2!`}
          >
            {category ? (
              <AccessoryGrid
                key={category}
                items={accessories.data.filter((item) => item.category === category)}
                selectedId={current[slotOf(category)]}
                onSelect={(id) => change(selectAccessory(current, category, id))}
                footer={footer}
                newIds={newIds}
                tryOnId={tryOn[tab] ?? null}
                onTryOn={(id) => setTryOnFor(tab, id)}
              />
            ) : (
              <ColorSwatchList
                colors={colors.data}
                newIds={newIds}
                selectedId={current.colorId}
                onSelect={(id) => change(selectColor(current, id))}
                footer={footer}
                tryOnId={tryOn.color ?? null}
                onTryOn={(id) => setTryOnFor('color', id)}
              />
            )}
          </div>
        </div>
        {save.isError && (
          <p role="alert" className="text-center text-body font-bold text-error">
            {text.saveFailed}
          </p>
        )}
      </div>
    );
  }

  return (
    <SceneryPageFrame
      title={text.title}
      backFallback="/character"
      onBack={handleBack}
      isBottomFlush
    >
      {body}
      <WardrobeLeaveDialog
        isOpen={isLeaveOpen}
        onStay={() => setLeaveOpen(false)}
        onDiscard={() => {
          setLeaveOpen(false);
          setDraft(null);
          setTryOn({});
          goBack();
        }}
      />
    </SceneryPageFrame>
  );
}
