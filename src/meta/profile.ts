// 个人档案：段位 / 对战记录 / 成就解锁 —— 全部 localStorage 持久化
import type { GameSummary } from "./types";

const RANK_KEY = "lantai-zizouqi-rank";
const RECORDS_KEY = "lantai-zizouqi-records";
const ACH_KEY = "lantai-zizouqi-achievements";

/* ══════════ 段位：史官仕途 ══════════ */
// 每段 300 胜点（三小阶 × 100），布衣为起步段，太史公为无上限顶段
export interface RankTier {
	name: string;
	from: number; // 起始胜点
	single?: boolean; // 无小阶
}
export const RANK_TIERS: RankTier[] = [
	{ name: "布衣", from: 0, single: true },
	{ name: "郎官", from: 100 },
	{ name: "博士", from: 400 },
	{ name: "御史", from: 700 },
	{ name: "太史丞", from: 1000 },
	{ name: "太史令", from: 1300 },
	{ name: "兰台令", from: 1600 },
	{ name: "太史公", from: 1900, single: true },
];

/** 名次 → 胜点增减 */
export const RANK_DELTA: Record<number, number> = {
	1: 120, 2: 80, 3: 50, 4: 25, 5: 0, 6: -20, 7: -35, 8: -50,
};

export interface RankInfo {
	points: number;
	tier: RankTier;
	tierIndex: number;
	/** 小阶：3=III 2=II 1=I；顶段/布衣为 0 */
	stage: number;
	/** 当前小阶内进度 0-100 */
	progress: number;
	/** 展示名："御史·二" / "布衣" / "太史公 · 2040 功名" */
	label: string;
}

export function rankOf(points: number): RankInfo {
	let tierIndex = 0;
	for (let i = RANK_TIERS.length - 1; i >= 0; i--) {
		if (points >= RANK_TIERS[i].from) {
			tierIndex = i;
			break;
		}
	}
	const tier = RANK_TIERS[tierIndex];
	if (tier.single) {
		const label =
			tierIndex === RANK_TIERS.length - 1
				? `${tier.name} · ${points} 功名`
				: tier.name;
		return {
			points, tier, tierIndex, stage: 0,
			progress: Math.min(100, points),
			label,
		};
	}
	const within = points - tier.from; // 0-299
	const stageIdx = Math.floor(within / 100); // 0,1,2
	const stage = 3 - stageIdx; // 3=III … 1=I
	const stageName = ["三", "二", "一"][stageIdx];
	return {
		points, tier, tierIndex, stage,
		progress: within % 100,
		label: `${tier.name} · ${stageName}`,
	};
}

export function loadRankPoints(): number {
	try {
		const v = Number(localStorage.getItem(RANK_KEY));
		return Number.isFinite(v) && v > 0 ? v : 0;
	} catch {
		return 0;
	}
}

function saveRankPoints(points: number) {
	localStorage.setItem(RANK_KEY, String(points));
}

/* ══════════ 对战记录 ══════════ */
export interface MatchRecord {
	at: number; // 时间戳
	placement: number;
	rounds: number;
	level: number;
	board: { defId: string; star: number }[];
	bonds: string[]; // 终局激活的羁绊
	augments: string[];
	pointsDelta: number;
}

export function loadRecords(): MatchRecord[] {
	try {
		return JSON.parse(localStorage.getItem(RECORDS_KEY) || "[]");
	} catch {
		return [];
	}
}

function saveRecords(records: MatchRecord[]) {
	localStorage.setItem(RECORDS_KEY, JSON.stringify(records.slice(0, 50)));
}

/* ══════════ 成就解锁存档 ══════════ */
export interface AchievementSave {
	unlocked: Record<string, number>; // id → 解锁时间戳
	bondsSeen: string[]; // 历史激活过的羁绊（跨局累计）
}

export function loadAchSave(): AchievementSave {
	try {
		const raw = JSON.parse(localStorage.getItem(ACH_KEY) || "{}");
		return { unlocked: raw.unlocked ?? {}, bondsSeen: raw.bondsSeen ?? [] };
	} catch {
		return { unlocked: {}, bondsSeen: [] };
	}
}

function saveAchSave(save: AchievementSave) {
	localStorage.setItem(ACH_KEY, JSON.stringify(save));
}

/* ══════════ 终局统一结算 ══════════ */
import { evaluateAchievements } from "./achievements";
import { loadStats } from "../ui/stats";

export interface GameEndResult {
	before: RankInfo;
	after: RankInfo;
	delta: number;
	newAchievements: string[]; // 本局新解锁的成就 id
}

/** 终局调用一次：写入段位/记录/成就，返回变化供结算界面展示 */
export function applyGameEnd(summary: GameSummary): GameEndResult {
	// 段位
	const oldPoints = loadRankPoints();
	const delta = RANK_DELTA[summary.placement] ?? 0;
	const newPoints = Math.max(0, oldPoints + delta);
	saveRankPoints(newPoints);
	const before = rankOf(oldPoints);
	const after = rankOf(newPoints);

	// 对战记录
	const records = loadRecords();
	records.unshift({
		at: Date.now(),
		placement: summary.placement,
		rounds: summary.rounds,
		level: summary.level,
		board: summary.board,
		bonds: summary.bonds,
		augments: summary.augments,
		pointsDelta: delta,
	});
	saveRecords(records);

	// 成就
	const save = loadAchSave();
	for (const b of summary.telemetry.bonds) {
		if (!save.bondsSeen.includes(b)) save.bondsSeen.push(b);
	}
	const stats = loadStats(); // 注意：调用方需先 recordGame 再 applyGameEnd
	const newly = evaluateAchievements(summary, save, stats, after);
	const now = Date.now();
	for (const id of newly) save.unlocked[id] = now;
	saveAchSave(save);

	return { before, after, delta, newAchievements: newly };
}
