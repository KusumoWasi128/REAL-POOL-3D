import React, { useMemo, useState } from 'react';
import { ArrowUpCircle, Check, History, Lock, ShoppingBag, Sparkles, Wrench, X } from 'lucide-react';
import { EQUIPMENT_CATALOG, getEquipmentById } from '../../equipment/EquipmentCatalog';
import { EquipmentManager } from '../../equipment/EquipmentManager';
import { AchievementManager } from '../../progression/AchievementManager';
import { saveManager } from '../../storage/SaveManager';
import {
  EquipmentCategory,
  EquipmentItem,
  EquipmentRarity,
  SaveDataV1,
} from '../../types/game';

interface EquipmentShopModalProps {
  save: SaveDataV1;
  initialTab: 'equipment' | 'shop';
  onClose: () => void;
  onEquipmentChanged: () => void;
}

const RARITY_ORDER: Record<EquipmentRarity, number> = {
  [EquipmentRarity.COMMON]: 1,
  [EquipmentRarity.UNCOMMON]: 2,
  [EquipmentRarity.RARE]: 3,
  [EquipmentRarity.EPIC]: 4,
  [EquipmentRarity.LEGENDARY]: 5,
};

export const EquipmentShopModal: React.FC<EquipmentShopModalProps> = ({
  save,
  initialTab,
  onClose,
  onEquipmentChanged,
}) => {
  const [tab, setTab] = useState<'equipment' | 'shop' | 'history'>(initialTab);
  const [category, setCategory] = useState<EquipmentCategory | 'all'>('all');
  const [rarity, setRarity] = useState<EquipmentRarity | 'all'>('all');
  const [sortBy, setSortBy] = useState<'rarity' | 'power' | 'aim' | 'price'>('rarity');
  const [confirmUpgradeId, setConfirmUpgradeId] = useState<string | null>(null);
  const [flashMessage, setFlashMessage] = useState<string | null>(null);

  const effectiveStats = EquipmentManager.getEffectivePlayerStats(save);

  const filteredItems = useMemo(() => {
    return EQUIPMENT_CATALOG.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (rarity !== 'all' && item.rarity !== rarity) return false;
      if (tab === 'shop' && save.ownedEquipment[item.id]) return false;
      return true;
    }).sort((a, b) => {
      if (sortBy === 'rarity') return RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity];
      if (sortBy === 'power') return b.baseStats.power - a.baseStats.power;
      if (sortBy === 'aim') return b.baseStats.aim - a.baseStats.aim;
      return a.priceCoins - b.priceCoins;
    });
  }, [category, rarity, sortBy, tab, save.ownedEquipment]);

  const showToast = (msg: string) => {
    setFlashMessage(msg);
    window.setTimeout(() => setFlashMessage(null), 2600);
  };

  const handleBuy = (item: EquipmentItem) => {
    const check = EquipmentManager.canPurchase(save, item);
    if (!check.ok) {
      showToast(check.reason || 'Cannot purchase item');
      return;
    }
    saveManager.update((s) => {
      if (EquipmentManager.purchaseItem(s, item)) {
        EquipmentManager.equipItem(s, item.id);
        AchievementManager.syncProgress(s);
      }
    }, true);
    onEquipmentChanged();
    showToast(`Purchased & equipped ${item.name}!`);
  };

  const handleEquip = (itemId: string) => {
    saveManager.update((s) => {
      EquipmentManager.equipItem(s, itemId);
    }, true);
    onEquipmentChanged();
    showToast('Equipment updated!');
  };

  const handleConfirmUpgrade = () => {
    if (!confirmUpgradeId) return;
    let ok = false;
    let errMsg = '';
    saveManager.update((s) => {
      const res = EquipmentManager.upgradeItem(s, confirmUpgradeId);
      ok = res.ok;
      errMsg = res.error || '';
    }, true);
    setConfirmUpgradeId(null);
    if (ok) {
      onEquipmentChanged();
      showToast('Upgrade complete! Stats increased.');
    } else {
      showToast(errMsg || 'Upgrade failed');
    }
  };

  const confirmItem = confirmUpgradeId ? getEquipmentById(confirmUpgradeId) : null;
  const confirmOwned = confirmUpgradeId ? save.ownedEquipment[confirmUpgradeId] : null;
  const confirmCost = confirmItem && confirmOwned
    ? EquipmentManager.getUpgradeCost(confirmItem, confirmOwned.level)
    : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3">
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl border border-[#d4af37]/40 bg-[#081810] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1c3b2b] px-5 py-3">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-extrabold text-[#d4af37]">
              {tab === 'shop' ? 'EQUIPMENT SHOP' : 'ARMORY & INVENTORY'}
            </h2>
            <div className="flex rounded-lg border border-[#28503b] bg-[#06120c] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTab('equipment')}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-md font-bold cursor-pointer ${
                  tab === 'equipment' ? 'bg-[#d4af37] text-[#06100b]' : 'text-[#b5c7bc]'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" /> Inventory
              </button>
              <button
                type="button"
                onClick={() => setTab('shop')}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-md font-bold cursor-pointer ${
                  tab === 'shop' ? 'bg-[#d4af37] text-[#06100b]' : 'text-[#b5c7bc]'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" /> Local Shop
              </button>
              <button
                type="button"
                onClick={() => setTab('history')}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-md font-bold cursor-pointer ${
                  tab === 'history' ? 'bg-[#d4af37] text-[#06100b]' : 'text-[#b5c7bc]'
                }`}
              >
                <History className="w-3.5 h-3.5" /> Upgrades
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
              <span className="text-[#d4af37]">{save.profile.coins} Coins</span>
              <span className="text-sky-400">{save.profile.gems} Gems</span>
              <span className="text-emerald-400">{save.profile.upgradeMaterials} Kits</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#9eb8a8] hover:bg-[#123021] hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Active Loadout Stats Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#06120c] border-b border-[#193627] px-5 py-2 text-xs">
          <div className="flex items-center gap-4 tabular-nums">
            <span className="text-[#9eb8a8] font-semibold">Combined Loadout:</span>
            <span>Aim <strong className="text-[#d4af37]">{effectiveStats.aim}</strong></span>
            <span>Power <strong className="text-[#d4af37]">{effectiveStats.power}</strong></span>
            <span>Spin <strong className="text-[#d4af37]">{effectiveStats.spin}</strong></span>
            <span>Control <strong className="text-[#d4af37]">{effectiveStats.control}</strong></span>
          </div>
          {flashMessage && (
            <span className="rounded bg-emerald-500/20 px-2.5 py-0.5 text-emerald-300 font-bold">
              {flashMessage}
            </span>
          )}
        </div>

        {/* Filters */}
        {tab !== 'history' && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#193627] px-5 py-2 bg-[#07150e]">
            <div className="flex flex-wrap gap-1">
              {(['all', EquipmentCategory.CUE, EquipmentCategory.GLOVE, EquipmentCategory.TIP, EquipmentCategory.CHALK] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold uppercase cursor-pointer ${
                    category === c ? 'bg-[#d4af37] text-[#06100b]' : 'bg-[#0b2116] text-[#9eb8a8]'
                  }`}
                >
                  {c === 'all' ? 'All Items' : c}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 text-xs">
              <select
                value={rarity}
                onChange={(e) => setRarity(e.target.value as EquipmentRarity | 'all')}
                className="rounded border border-[#254935] bg-[#0b2116] px-2 py-1 text-xs text-[#f4efe6]"
              >
                <option value="all">All Rarities</option>
                {Object.values(EquipmentRarity).map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'rarity' | 'power' | 'aim' | 'price')}
                className="rounded border border-[#254935] bg-[#0b2116] px-2 py-1 text-xs text-[#f4efe6]"
              >
                <option value="rarity">Sort: Rarity</option>
                <option value="aim">Sort: Aim</option>
                <option value="power">Sort: Power</option>
                <option value="price">Sort: Price</option>
              </select>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="pool-scroll overflow-y-auto p-4">
          {tab === 'history' ? (
            <div className="space-y-2">
              {save.upgradeHistory.length === 0 ? (
                <div className="rounded-xl border border-[#234532] bg-[#0b2116] p-6 text-center text-xs text-[#9eb8a8]">
                  No equipment upgrades performed yet.
                </div>
              ) : (
                save.upgradeHistory.map((h, i) => (
                  <div
                    key={`${h.itemId}_${i}`}
                    className="flex items-center justify-between rounded-xl border border-[#1d3a2a] bg-[#0b2116] px-4 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#f4efe6]">{h.itemName}</span>
                      <span className="ml-2 text-emerald-400 font-semibold">
                        Lv.{h.fromLevel} → Lv.{h.toLevel}
                      </span>
                    </div>
                    <div className="text-[#9eb8a8] tabular-nums">
                      -{h.costCoins} Coins · -{h.costMaterials} Kits
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-xl border border-[#234532] bg-[#0b2116] p-6 text-center text-xs text-[#9eb8a8]">
              {tab === 'shop'
                ? 'You already own every item matching these filters!'
                : 'No items match your current filter.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredItems.map((item) => {
                const owned = save.ownedEquipment[item.id];
                const equippedId = save.equipped[item.category];
                const isEquipped = equippedId === item.id;
                const equippedItem = getEquipmentById(equippedId);
                const equippedOwned = save.ownedEquipment[equippedId];
                const equippedStats = equippedItem
                  ? EquipmentManager.getItemStatsAtLevel(equippedItem, equippedOwned?.level ?? 1)
                  : item.baseStats;

                const curLevel = owned?.level ?? 1;
                const stats = EquipmentManager.getItemStatsAtLevel(item, curLevel);
                const upCost = owned ? EquipmentManager.getUpgradeCost(item, curLevel) : null;

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between ${
                      isEquipped
                        ? 'border-[#d4af37] bg-[#112f1f]'
                        : owned
                        ? 'border-[#264b36] bg-[#0b2116]'
                        : 'border-[#1a3325] bg-[#08170f]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="inline-block w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: item.accentHex }}
                        />
                        <span className="text-sm font-bold text-[#f4efe6] flex-1 truncate">{item.name}</span>
                        <span className="rounded bg-[#06120c] px-2 py-0.5 text-[10px] font-bold text-[#d4af37]">
                          {item.rarity}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-[#9eb8a8] mt-1">
                        <span className="uppercase">{item.category}</span>
                        <span>{owned ? `Lv.${curLevel}/${item.maxLevel}` : 'Locked'}</span>
                      </div>
                      <p className="text-[11px] text-[#a5bdb0] mt-1.5 leading-snug">{item.description}</p>

                      {/* Stat comparison bars */}
                      <div className="mt-2.5 space-y-1 text-[11px] tabular-nums">
                        {(['aim', 'power', 'spin', 'control'] as const).map((k) => {
                          const val = stats[k];
                          const diff = val - equippedStats[k];
                          return (
                            <div key={k} className="flex items-center gap-2">
                              <span className="w-12 capitalize text-[#9eb8a8]">{k}</span>
                              <div className="flex-1 h-1.5 rounded-full bg-[#06120c] overflow-hidden">
                                <div className="h-full bg-[#d4af37]" style={{ width: `${val}%` }} />
                              </div>
                              <span className="w-6 text-right font-bold text-[#f4efe6]">{val}</span>
                              {!isEquipped && diff !== 0 && (
                                <span
                                  className={`w-7 text-right font-bold ${
                                    diff > 0 ? 'text-emerald-400' : 'text-rose-400'
                                  }`}
                                >
                                  {diff > 0 ? `+${diff}` : diff}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-3 pt-2 border-t border-[#193627] flex items-center justify-between gap-2">
                      {owned ? (
                        <>
                          {isEquipped ? (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                              <Check className="w-3.5 h-3.5" /> Equipped
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleEquip(item.id)}
                              className="rounded-lg border border-[#d4af37] px-3 py-1 text-xs font-bold text-[#d4af37] hover:bg-[#19402b] cursor-pointer"
                            >
                              Equip
                            </button>
                          )}

                          {curLevel < item.maxLevel && upCost ? (
                            <button
                              type="button"
                              onClick={() => setConfirmUpgradeId(item.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#d4af37] px-2.5 py-1 text-[11px] font-extrabold text-[#06100b] hover:bg-[#e7c44f] cursor-pointer"
                            >
                              <ArrowUpCircle className="w-3.5 h-3.5" />
                              Upgrade ({upCost.coins}c · {upCost.materials}k)
                            </button>
                          ) : (
                            <span className="text-[11px] font-bold text-[#d4af37]">MAX LEVEL</span>
                          )}
                        </>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#d4af37] tabular-nums">
                            <Lock className="w-3 h-3" />
                            {item.priceCoins > 0 ? `${item.priceCoins}c` : ''}
                            {item.priceGems > 0 ? ` + ${item.priceGems}g` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleBuy(item)}
                            className="rounded-lg bg-[#d4af37] px-3 py-1 text-xs font-extrabold text-[#06100b] hover:bg-[#e7c44f] cursor-pointer"
                          >
                            Buy
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Upgrade Confirmation Modal */}
        {confirmItem && confirmOwned && confirmCost && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-sm rounded-xl border border-[#d4af37] bg-[#0a2115] p-5 space-y-3 shadow-2xl">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#d4af37]">
                <Sparkles className="w-4 h-4" /> Confirm Equipment Upgrade
              </div>
              <p className="text-xs text-[#d6e0da]">
                Upgrade <strong>{confirmItem.name}</strong> from Level {confirmOwned.level} to Level{' '}
                {confirmOwned.level + 1}? All attributes increase by +3.
              </p>
              <div className="rounded-lg bg-[#06120c] border border-[#1d3a2a] p-2.5 text-xs flex justify-between tabular-nums">
                <span>Cost:</span>
                <span className="font-bold text-[#d4af37]">
                  {confirmCost.coins} Coins + {confirmCost.materials} Upgrade Kits
                </span>
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setConfirmUpgradeId(null)}
                  className="rounded-lg border border-[#2f5b43] px-3 py-1.5 text-xs font-semibold text-[#c5d4cb] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmUpgrade}
                  className="rounded-lg bg-[#d4af37] px-4 py-1.5 text-xs font-extrabold text-[#06100b] cursor-pointer"
                >
                  Confirm Upgrade
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
