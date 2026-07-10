import type { AugmentDef } from "../engine/types";

// 天命抉择：第 4、11、18 回合三选一（效果在 engine/game.ts / combat.ts 生效）
export const AUGMENTS: AugmentDef[] = [
	{ id: "fuguo", name: "富国", desc: "利息上限由 5 金提高到 7 金" },
	{ id: "tuntian", name: "屯田", desc: "立即获得 18 金" },
	{ id: "qiangbing", name: "强兵", desc: "全队攻击力 +12%" },
	{ id: "jianbi", name: "坚壁", desc: "全队生命 +12%" },
	{ id: "zhaoxian", name: "招贤", desc: "立即获得 12 经验" },
	{ id: "boyi", name: "博弈", desc: "每回合免费刷新商店 1 次" },
	{ id: "yishi", name: "轶事", desc: "每回合结算额外 +2 金" },
	{ id: "guoshi", name: "国士", desc: "商店出现 4/5 费棋子的概率翻倍" },
	{ id: "susheng", name: "速胜", desc: "战斗前 8 秒全队攻速 +25%" },
];

export const AUGMENT_MAP: Record<string, AugmentDef> = Object.fromEntries(
	AUGMENTS.map((a) => [a.id, a]),
);

/** 出现天命抉择的回合 */
export const AUGMENT_ROUNDS = [4, 11, 18];
