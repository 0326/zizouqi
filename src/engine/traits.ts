import { BONDS, TRAIT_MAP } from "../data/traits";
import { UNIT_MAP } from "../data/units";
import type { BondDef, UnitInstance } from "./types";

export interface ActiveTrait {
	id: string;
	kind: "faction" | "class";
	name: string;
	count: number;
	tier: number; // 0 = 未激活；1..n = 激活档位
	thresholds: number[];
	descs: string[];
}

/** 统计棋盘上的阵营/职业羁绊（同名棋子只计一次） */
export function computeTraits(board: UnitInstance[]): ActiveTrait[] {
	const seen = new Set<string>();
	const counts = new Map<string, number>();
	for (const inst of board) {
		if (seen.has(inst.defId)) continue;
		seen.add(inst.defId);
		const def = UNIT_MAP[inst.defId];
		for (const key of [def.faction, def.cls]) {
			counts.set(key, (counts.get(key) ?? 0) + 1);
		}
	}
	const out: ActiveTrait[] = [];
	for (const [id, count] of counts) {
		const t = TRAIT_MAP[id];
		if (!t) continue;
		let tier = 0;
		for (let i = 0; i < t.thresholds.length; i++) {
			if (count >= t.thresholds[i]) tier = i + 1;
		}
		out.push({
			id, kind: t.kind, name: t.name, count, tier,
			thresholds: t.thresholds, descs: t.descs,
		});
	}
	// 激活的在前，按档位、数量排序
	out.sort((a, b) => b.tier - a.tier || b.count - a.count);
	return out;
}

/** 检出已集齐的羁绊（史记人物关系） */
export function computeBonds(board: UnitInstance[]): BondDef[] {
	const ids = new Set(board.map((b) => b.defId));
	return BONDS.filter((bond) => bond.members.every((m) => ids.has(m)));
}
