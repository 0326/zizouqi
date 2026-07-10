import type { UnitDef } from "../engine/types";

// PvE 野怪（不入卡池，不占人物名单）
export const CREEPS: UnitDef[] = [
	{
		id: "creep_xingtu", name: "骊山刑徒", glyph: "徒", accent: "#5d5d5d",
		cost: 1, canonStar: 4, faction: "daqin", cls: "mengjiang", range: 1,
		hp: 380, ad: 32, atkSpeed: 0.7, armor: 10, manaMax: 999, manaStart: 0,
		skill: { name: "苦役", desc: "无", type: "strike", ratio: 1 },
		title: "野怪", quote: "",
	},
	{
		id: "creep_youqi", name: "匈奴游骑", glyph: "骑", accent: "#6b4c2a",
		cost: 1, canonStar: 4, faction: "daqin", cls: "mengjiang", range: 3,
		hp: 320, ad: 40, atkSpeed: 0.8, armor: 5, manaMax: 999, manaStart: 0,
		skill: { name: "骑射", desc: "无", type: "strike", ratio: 1 },
		title: "野怪", quote: "",
	},
	{
		id: "creep_wuzhui", name: "乌骓幻影", glyph: "骓", accent: "#2c2c34",
		cost: 3, canonStar: 4, faction: "chuhan", cls: "mengjiang", range: 1,
		hp: 900, ad: 70, atkSpeed: 0.9, armor: 25, manaMax: 999, manaStart: 0,
		skill: { name: "踏营", desc: "无", type: "strike", ratio: 1 },
		title: "精英野怪", quote: "",
	},
];

/** 各 PvE 回合的野怪阵容（本方半场坐标） */
export const CREEP_WAVES: Record<number, { defId: string; col: number; row: number }[]> = {
	1: [
		{ defId: "creep_xingtu", col: 2, row: 0 },
		{ defId: "creep_xingtu", col: 4, row: 0 },
	],
	2: [
		{ defId: "creep_xingtu", col: 1, row: 0 },
		{ defId: "creep_xingtu", col: 3, row: 0 },
		{ defId: "creep_xingtu", col: 5, row: 0 },
	],
	3: [
		{ defId: "creep_xingtu", col: 2, row: 0 },
		{ defId: "creep_xingtu", col: 4, row: 0 },
		{ defId: "creep_youqi", col: 3, row: 2 },
	],
	// 之后每 7 回合一次精英野怪
	boss: [
		{ defId: "creep_wuzhui", col: 3, row: 0 },
		{ defId: "creep_youqi", col: 1, row: 2 },
		{ defId: "creep_youqi", col: 5, row: 2 },
	],
} as never;

export const PVE_ROUNDS = new Set([1, 2, 3]);
export const isPveRound = (round: number) =>
	PVE_ROUNDS.has(round) || (round > 3 && round % 7 === 0);
export const creepWaveFor = (round: number) => {
	if (round <= 3) return CREEP_WAVES[round];
	return (CREEP_WAVES as Record<string, { defId: string; col: number; row: number }[]>)["boss"];
};
