import {
  EquipmentCategory,
  EquipmentItem,
  EquipmentStats,
  SaveDataV1,
} from '../types/game';
import { EQUIPMENT_CATALOG, getEquipmentById } from './EquipmentCatalog';

export class EquipmentManager {
  static getItemStatsAtLevel(item: EquipmentItem, level: number): EquipmentStats {
    const bonusPerLevel = 3; // modest +3 per level keeps skill dominant
    const delta = Math.max(0, level - 1) * bonusPerLevel;
    return {
      aim: Math.min(100, item.baseStats.aim + delta),
      power: Math.min(100, item.baseStats.power + delta),
      spin: Math.min(100, item.baseStats.spin + delta),
      control: Math.min(100, item.baseStats.control + delta),
    };
  }

  static getUpgradeCost(item: EquipmentItem, currentLevel: number): { coins: number; materials: number } {
    const rarityMult =
      item.rarity === 'Legendary'
        ? 2.2
        : item.rarity === 'Epic'
        ? 1.7
        : item.rarity === 'Rare'
        ? 1.4
        : item.rarity === 'Uncommon'
        ? 1.15
        : 1.0;
    return {
      coins: Math.round(180 * currentLevel * rarityMult),
      materials: Math.max(1, Math.floor(currentLevel * rarityMult)),
    };
  }

  static getEffectivePlayerStats(save: SaveDataV1): EquipmentStats {
    const slots = [
      { id: save.equipped.cue, weight: 0.55 },
      { id: save.equipped.glove, weight: 0.15 },
      { id: save.equipped.tip, weight: 0.16 },
      { id: save.equipped.chalk, weight: 0.14 },
    ];

    let aim = 0;
    let power = 0;
    let spin = 0;
    let control = 0;

    for (const s of slots) {
      const item = getEquipmentById(s.id);
      if (!item) continue;
      const owned = save.ownedEquipment[s.id];
      const lvl = owned?.level ?? 1;
      const st = this.getItemStatsAtLevel(item, lvl);
      aim += st.aim * s.weight;
      power += st.power * s.weight;
      spin += st.spin * s.weight;
      control += st.control * s.weight;
    }

    return {
      aim: Math.round(aim),
      power: Math.round(power),
      spin: Math.round(spin),
      control: Math.round(control),
    };
  }

  static getEquippedCueStyle(save: SaveDataV1): { accentHex: string; theme: string } {
    const cue = getEquipmentById(save.equipped.cue) ?? EQUIPMENT_CATALOG[0];
    return { accentHex: cue.accentHex, theme: cue.visualTheme };
  }

  static canPurchase(save: SaveDataV1, item: EquipmentItem): { ok: boolean; reason?: string } {
    if (save.ownedEquipment[item.id]) return { ok: false, reason: 'Already owned' };
    if (save.profile.coins < item.priceCoins) return { ok: false, reason: 'Not enough Coins' };
    if (save.profile.gems < item.priceGems) return { ok: false, reason: 'Not enough Gems' };
    return { ok: true };
  }

  static purchaseItem(save: SaveDataV1, item: EquipmentItem): boolean {
    if (!this.canPurchase(save, item).ok) return false;
    save.profile.coins -= item.priceCoins;
    save.profile.gems -= item.priceGems;
    save.ownedEquipment[item.id] = {
      id: item.id,
      level: 1,
      unlockedAt: Date.now(),
    };
    return true;
  }

  static equipItem(save: SaveDataV1, itemId: string): boolean {
    const item = getEquipmentById(itemId);
    if (!item || !save.ownedEquipment[itemId]) return false;
    save.equipped[item.category as EquipmentCategory] = itemId;
    return true;
  }

  static upgradeItem(save: SaveDataV1, itemId: string): { ok: boolean; error?: string } {
    const item = getEquipmentById(itemId);
    const owned = save.ownedEquipment[itemId];
    if (!item || !owned) return { ok: false, error: 'Item not owned' };
    if (owned.level >= item.maxLevel) return { ok: false, error: 'Already at Max Level' };

    const cost = this.getUpgradeCost(item, owned.level);
    if (save.profile.coins < cost.coins) return { ok: false, error: 'Insufficient Coins' };
    if (save.profile.upgradeMaterials < cost.materials) return { ok: false, error: 'Insufficient Upgrade Kits' };

    save.profile.coins -= cost.coins;
    save.profile.upgradeMaterials -= cost.materials;
    const fromLevel = owned.level;
    owned.level += 1;

    save.upgradeHistory.unshift({
      itemId: item.id,
      itemName: item.name,
      fromLevel,
      toLevel: owned.level,
      costCoins: cost.coins,
      costMaterials: cost.materials,
      timestamp: Date.now(),
    });
    if (save.upgradeHistory.length > 50) save.upgradeHistory.length = 50;

    return { ok: true };
  }
}
