// 兵书装备：PvE 胜利掉落，装备给棋子在战斗中生效
export interface ItemDef {
	id: string;
	name: string;
	icon: string; // 单字图记
	desc: string;
}

export const ITEMS: ItemDef[] = [
	{ id: "sunzi", name: "孙子兵法", icon: "孙", desc: "攻击力 +35%" },
	{ id: "liutao", name: "太公六韬", icon: "韬", desc: "生命 +450" },
	{ id: "sanlue", name: "黄石公三略", icon: "略", desc: "开战法力全满，普攻回蓝 +6" },
	{ id: "wuzibing", name: "吴子兵法", icon: "吴", desc: "攻速 +30%" },
	{ id: "weiliao", name: "尉缭子", icon: "尉", desc: "护甲 +40，受击回蓝翻倍" },
];

export const ITEM_MAP: Record<string, ItemDef> = Object.fromEntries(
	ITEMS.map((i) => [i.id, i]),
);

/** 每个棋子最多可装备的兵书数 */
export const MAX_ITEMS_PER_UNIT = 2;
