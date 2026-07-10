// 对局状态机：经济 / 商店 / 共享卡池 / 合成 / 回合流程 / AI 对手
import { AUGMENT_ROUNDS, AUGMENTS } from "../data/augments";
import { creepWaveFor, isPveRound } from "../data/creeps";
import { ITEM_MAP, ITEMS, MAX_ITEMS_PER_UNIT } from "../data/items";
import {
	MAX_LEVEL,
	POOL_COPIES,
	SHOP_ODDS,
	UNIT_MAP,
	UNITS,
	XP_TABLE,
} from "../data/units";
import { newTelemetry, type GameSummary, type Telemetry } from "../meta/types";
import { simulateCombat, type SideSetup } from "./combat";
import { Rng } from "./rng";
import { computeBonds, computeTraits } from "./traits";
import type {
	CombatResult,
	Faction,
	Phase,
	PlayerState,
	UnitInstance,
} from "./types";

export interface CombatPairing {
	aId: number;
	bId: number | null; // null = PvE
	ghost?: boolean; // b 为幽灵（其本人不受伤害）
	result: CombatResult;
}

const AI_NAMES = ["司马谈", "褚少孙", "刘向", "扬雄", "班彪", "郑玄", "服虔"];
const AI_PLANS: Faction[] = ["chunqiu", "zhanguo", "daqin", "chuhan", "xihan", "chuhan", "zhanguo"];
const BOARD_COLS = 7;
const BOARD_ROWS = 4;
const BENCH_SIZE = 9;

export class Game {
	players: PlayerState[] = [];
	pool = new Map<string, number>();
	round = 1;
	phase: Phase = "start";
	rng: Rng;
	private unitSeq = 1;
	pairings: CombatPairing[] = [];
	/** 本回合预配对（备战阶段即确定，供侦查对手） */
	plannedPairs: { aId: number; bId: number | null; ghost?: boolean }[] = [];
	/** 对局遥测（人类玩家，供成就判定） */
	telemetry: Telemetry = newTelemetry();
	/** 最后一次开战时的阵容快照（淘汰时棋子已归还卡池，记录用） */
	private lastBoard: { defId: string; star: number }[] = [];
	private lastBonds: string[] = [];
	/** 天命抉择候选（人类玩家） */
	augmentChoices: string[] | null = null;
	log: string[] = [];
	private listeners = new Set<() => void>();

	constructor(seed = 20260710) {
		this.rng = new Rng(seed);
		for (const u of UNITS) this.pool.set(u.id, POOL_COPIES[u.cost]);
		this.players.push(this.makePlayer(0, "太史公（你）", true));
		for (let i = 0; i < 7; i++) {
			const p = this.makePlayer(i + 1, AI_NAMES[i], false);
			p.aiPlan = AI_PLANS[i];
			this.players.push(p);
		}
	}

	subscribe(fn: () => void) {
		this.listeners.add(fn);
		return () => this.listeners.delete(fn);
	}
	private emit() {
		// 遥测：金币峰值（emit 在所有状态变更后触发，此处采样最省事）
		if (this.human.gold > this.telemetry.maxGold) {
			this.telemetry.maxGold = this.human.gold;
		}
		for (const fn of this.listeners) fn();
	}
	private addLog(msg: string) {
		this.log.push(`【第${this.round}回合】${msg}`);
		if (this.log.length > 60) this.log.shift();
	}

	private makePlayer(id: number, name: string, isHuman: boolean): PlayerState {
		return {
			id, name, isHuman,
			hp: 100, gold: 6, level: 1, xp: 0,
			winStreak: 0, loseStreak: 0,
			board: [], bench: [],
			shop: [null, null, null, null, null],
			shopLocked: false, augments: [], items: [],
			eliminated: false, placement: null,
		};
	}

	// ══════════ 开局 ══════════
	startGame() {
		this.phase = "planning";
		for (const p of this.players) this.rollShopFor(p, true);
		for (const p of this.players) if (!p.isHuman) this.botAct(p);
		this.planPairings();
		this.addLog("兰台开弈。前三回合为刑徒野怪，养成阵容。");
		this.emit();
	}

	/** 备战阶段即确定本回合配对（供玩家侦查对手针对性布阵） */
	private planPairings() {
		this.plannedPairs = [];
		const alivePlayers = this.players.filter((pl) => !pl.eliminated);
		if (isPveRound(this.round)) {
			for (const pl of alivePlayers) this.plannedPairs.push({ aId: pl.id, bId: null });
			return;
		}
		const shuffled = this.rng.shuffle(alivePlayers);
		for (let i = 0; i + 1 < shuffled.length; i += 2) {
			this.plannedPairs.push({ aId: shuffled[i].id, bId: shuffled[i + 1].id });
		}
		if (shuffled.length % 2 === 1) {
			const solo = shuffled[shuffled.length - 1];
			const ghostSrc = this.rng.pick(shuffled.filter((x) => x !== solo));
			this.plannedPairs.push({ aId: solo.id, bId: ghostSrc.id, ghost: true });
		}
	}

	/** 人类玩家本回合的对手（备战阶段可见）；null = PvE 野怪 */
	humanOpponent(): { id: number | null; ghost: boolean } | null {
		const pair = this.plannedPairs.find(
			(pr) => pr.aId === 0 || (pr.bId === 0 && !pr.ghost),
		);
		if (!pair) return null;
		if (pair.aId === 0) return { id: pair.bId, ghost: !!pair.ghost };
		return { id: pair.aId, ghost: false };
	}

	// ══════════ 商店与卡池 ══════════
	private shopOddsFor(p: PlayerState): [number, number, number, number, number] {
		const base = SHOP_ODDS[Math.min(p.level, 9)].slice() as [number, number, number, number, number];
		if (p.augments.includes("guoshi")) {
			base[3] *= 2;
			base[4] *= 2;
		}
		return base;
	}

	private drawFromPool(p: PlayerState): string | null {
		const odds = this.shopOddsFor(p);
		const total = odds.reduce((a, b) => a + b, 0);
		let roll = this.rng.next() * total;
		let cost = 1;
		for (let i = 0; i < 5; i++) {
			roll -= odds[i];
			if (roll <= 0) {
				cost = i + 1;
				break;
			}
		}
		// 该费用可抽的棋子（池内有剩余）
		let candidates = UNITS.filter((u) => u.cost === cost && (this.pool.get(u.id) ?? 0) > 0);
		if (candidates.length === 0) {
			candidates = UNITS.filter((u) => (this.pool.get(u.id) ?? 0) > 0);
		}
		if (candidates.length === 0) return null;
		// 按剩余份数加权
		const weights = candidates.map((u) => this.pool.get(u.id) ?? 0);
		const wTotal = weights.reduce((a, b) => a + b, 0);
		let r = this.rng.next() * wTotal;
		for (let i = 0; i < candidates.length; i++) {
			r -= weights[i];
			if (r <= 0) return candidates[i].id;
		}
		return candidates[candidates.length - 1].id;
	}

	private rollShopFor(p: PlayerState, free = false) {
		// 商店里未买的牌回池
		for (const id of p.shop) {
			if (id) this.pool.set(id, (this.pool.get(id) ?? 0) + 1);
		}
		p.shop = [];
		for (let i = 0; i < 5; i++) {
			const id = this.drawFromPool(p);
			if (id) this.pool.set(id, (this.pool.get(id) ?? 0) - 1);
			p.shop.push(id);
		}
		void free;
	}

	// ══════════ 人类玩家操作 ══════════
	get human(): PlayerState {
		return this.players[0];
	}

	buyUnit(slot: number): string | null {
		const p = this.human;
		const defId = p.shop[slot];
		if (!defId || this.phase !== "planning") return "无法购买";
		const def = UNIT_MAP[defId];
		if (p.gold < def.cost) return "金币不足";
		if (p.bench.length >= BENCH_SIZE) {
			// 备战席满但能直接合成的情况仍允许
			const owned = [...p.bench, ...p.board].filter(
				(u) => u.defId === defId && u.star === 1,
			).length;
			if (owned < 2) return "备战席已满";
		}
		p.gold -= def.cost;
		p.shop[slot] = null;
		const inst: UnitInstance = { uid: this.unitSeq++, defId, star: 1, pos: null };
		p.bench.push(inst);
		this.tryMerge(p, defId);
		this.emit();
		return null;
	}

	sellUnit(uid: number): void {
		const p = this.human;
		const all = [...p.bench, ...p.board];
		const inst = all.find((u) => u.uid === uid);
		if (!inst) return;
		const def = UNIT_MAP[inst.defId];
		// 卖出价：1星=原价，2星=3倍-1，3星=9倍-2（近似 TFT）
		const price = inst.star === 1 ? def.cost : inst.star === 2 ? def.cost * 3 - 1 : def.cost * 9 - 2;
		p.gold += price;
		// 兵书退回库存
		if (inst.items?.length) p.items.push(...inst.items);
		// 归还卡池（按合成份数）
		const copies = inst.star === 1 ? 1 : inst.star === 2 ? 3 : 9;
		this.pool.set(inst.defId, (this.pool.get(inst.defId) ?? 0) + copies);
		p.bench = p.bench.filter((u) => u.uid !== uid);
		p.board = p.board.filter((u) => u.uid !== uid);
		this.emit();
	}

	rollShop(): string | null {
		const p = this.human;
		if (this.phase !== "planning") return "非备战阶段";
		if (p.gold < 2) return "金币不足";
		p.gold -= 2;
		this.rollShopFor(p);
		this.emit();
		return null;
	}

	buyXp(): string | null {
		const p = this.human;
		if (this.phase !== "planning") return "非备战阶段";
		if (p.level >= MAX_LEVEL) return "已满级";
		if (p.gold < 4) return "金币不足";
		p.gold -= 4;
		this.grantXp(p, 4);
		this.emit();
		return null;
	}

	/** 上场/移动：uid 放到 (col,row)；若该格有人则交换 */
	placeUnit(uid: number, col: number, row: number): string | null {
		const p = this.human;
		if (this.phase !== "planning") return "非备战阶段";
		const all = [...p.bench, ...p.board];
		const inst = all.find((u) => u.uid === uid);
		if (!inst) return "棋子不存在";
		const occupant = p.board.find((u) => u.pos!.col === col && u.pos!.row === row);
		const fromBench = inst.pos === null;
		if (fromBench && !occupant && p.board.length >= p.level) return "人口已满";
		if (occupant && occupant.uid !== uid) {
			if (fromBench) {
				// 交换：场上的回备战席
				occupant.pos = null;
				p.board = p.board.filter((u) => u.uid !== occupant.uid);
				p.bench.push(occupant);
			} else {
				occupant.pos = { ...inst.pos! };
			}
		}
		if (fromBench) {
			p.bench = p.bench.filter((u) => u.uid !== uid);
			p.board.push(inst);
		}
		inst.pos = { col, row };
		this.emit();
		return null;
	}

	/** 下场回备战席 */
	benchUnit(uid: number): string | null {
		const p = this.human;
		if (this.phase !== "planning") return "非备战阶段";
		const inst = p.board.find((u) => u.uid === uid);
		if (!inst) return null;
		if (p.bench.length >= BENCH_SIZE) return "备战席已满";
		inst.pos = null;
		p.board = p.board.filter((u) => u.uid !== uid);
		p.bench.push(inst);
		this.emit();
		return null;
	}

	toggleLock() {
		this.human.shopLocked = !this.human.shopLocked;
		this.emit();
	}

	/** 装备兵书（人类玩家） */
	equipItem(itemIdx: number, uid: number): string | null {
		const p = this.human;
		const itemId = p.items[itemIdx];
		if (!itemId) return "兵书不存在";
		const inst = [...p.board, ...p.bench].find((u) => u.uid === uid);
		if (!inst) return "棋子不存在";
		if (inst.defId.startsWith("creep_")) return "无法装备";
		inst.items = inst.items ?? [];
		if (inst.items.length >= MAX_ITEMS_PER_UNIT) return "该棋子兵书已满（2 本）";
		inst.items.push(itemId);
		p.items.splice(itemIdx, 1);
		this.telemetry.itemsEquipped++;
		this.addLog(`${UNIT_MAP[inst.defId].name} 研习《${ITEM_MAP[itemId].name}》`);
		this.emit();
		return null;
	}

	/** AI 自动把库存兵书装给最强棋子 */
	private botEquip(p: PlayerState) {
		while (p.items.length > 0) {
			const power = (u: UnitInstance) => UNIT_MAP[u.defId].cost * u.star * u.star;
			const target = [...p.board, ...p.bench]
				.filter((u) => (u.items?.length ?? 0) < MAX_ITEMS_PER_UNIT)
				.sort((x, y) => power(y) - power(x))[0];
			if (!target) break;
			target.items = target.items ?? [];
			target.items.push(p.items.shift()!);
		}
	}

	chooseAugment(id: string) {
		if (this.phase !== "augment") return;
		const p = this.human;
		p.augments.push(id);
		this.applyInstantAugment(p, id);
		this.augmentChoices = null;
		this.phase = "planning";
		this.addLog(`你选择了天命「${AUGMENTS.find((a) => a.id === id)?.name}」`);
		this.emit();
	}

	private applyInstantAugment(p: PlayerState, id: string) {
		if (id === "tuntian") p.gold += 18;
		if (id === "zhaoxian") this.grantXp(p, 12);
	}

	// ══════════ 合成升星 ══════════
	private tryMerge(p: PlayerState, defId: string) {
		for (const star of [1, 2] as const) {
			const same = [...p.board, ...p.bench].filter(
				(u) => u.defId === defId && u.star === star,
			);
			if (same.length >= 3) {
				// 保留场上位置优先的一只升星
				const keep = same.find((u) => u.pos !== null) ?? same[0];
				const remove = same.filter((u) => u !== keep).slice(0, 2);
				keep.star = (star + 1) as 2 | 3;
				if (p.isHuman && keep.star === 3 && !this.telemetry.threeStars.includes(defId)) {
					this.telemetry.threeStars.push(defId);
				}
				// 被合成棋子的兵书移交：优先给合成体，装不下退回库存
				for (const r of remove) {
					for (const item of r.items ?? []) {
						keep.items = keep.items ?? [];
						if (keep.items.length < MAX_ITEMS_PER_UNIT) keep.items.push(item);
						else p.items.push(item);
					}
				}
				p.board = p.board.filter((u) => !remove.includes(u));
				p.bench = p.bench.filter((u) => !remove.includes(u));
				if (p.isHuman) this.addLog(`${UNIT_MAP[defId].name} 升至 ${star + 1} 星！`);
				this.tryMerge(p, defId); // 链式（2星×3 → 3星）
			}
		}
	}

	private grantXp(p: PlayerState, amount: number) {
		if (p.level >= MAX_LEVEL) return;
		p.xp += amount;
		while (p.level < MAX_LEVEL && p.xp >= XP_TABLE[p.level]) {
			p.xp -= XP_TABLE[p.level];
			p.level++;
		}
		if (p.isHuman && p.level > this.telemetry.maxLevel) {
			this.telemetry.maxLevel = p.level;
		}
	}

	// ══════════ 战斗 ══════════
	private setupFor(p: PlayerState): SideSetup {
		return {
			units: p.board,
			traits: computeTraits(p.board),
			bonds: computeBonds(p.board),
			augments: p.augments,
		};
	}

	private creepSetup(round: number): SideSetup {
		const wave = creepWaveFor(round);
		const units: UnitInstance[] = wave.map((w) => ({
			uid: 90000 + this.unitSeq++,
			defId: w.defId,
			star: 1,
			pos: { col: w.col, row: w.row },
		}));
		return { units, traits: [], bonds: [], augments: [] };
	}

	/** 进入战斗阶段：按预配对模拟全部对局 */
	startCombat() {
		if (this.phase !== "planning") return;
		this.phase = "combat";
		// 遥测：本局激活过的羁绊 / 同场羁绊峰值 / 6 档阵营羁绊；快照阵容
		const humanBonds = computeBonds(this.human.board).map((b) => b.id);
		this.lastBoard = this.human.board.map((u) => ({ defId: u.defId, star: u.star }));
		this.lastBonds = humanBonds;
		for (const b of humanBonds) {
			if (!this.telemetry.bonds.includes(b)) this.telemetry.bonds.push(b);
		}
		if (humanBonds.length > this.telemetry.maxBondsAtOnce) {
			this.telemetry.maxBondsAtOnce = humanBonds.length;
		}
		if (
			computeTraits(this.human.board).some(
				(t) => t.tier > 0 && t.thresholds[t.tier - 1] >= 6,
			)
		) {
			this.telemetry.traitTier6 = true;
		}
		this.pairings = [];
		const seed = this.rng.int(2 ** 31);
		for (let i = 0; i < this.plannedPairs.length; i++) {
			const pr = this.plannedPairs[i];
			const pa = this.players[pr.aId];
			const bSetup =
				pr.bId === null
					? this.creepSetup(this.round)
					: this.setupFor(this.players[pr.bId]);
			const result = simulateCombat(this.setupFor(pa), bSetup, seed + i);
			this.pairings.push({ aId: pr.aId, bId: pr.bId, ghost: pr.ghost, result });
		}
		this.emit();
	}

	/** 人类玩家的本回合战斗 */
	humanPairing(): CombatPairing | null {
		return (
			this.pairings.find(
				(pr) => pr.aId === 0 || (pr.bId === 0 && !pr.ghost),
			) ?? null
		);
	}

	/** 战斗回放结束后调用：结算伤害、金币、淘汰，推进回合 */
	endCombat() {
		if (this.phase !== "combat") return;
		for (const pr of this.pairings) {
			const pa = this.players[pr.aId];
			const pb = pr.bId != null ? this.players[pr.bId] : null;
			const r = pr.result;
			const survA = r.survivors.filter((s) => s.side === 0);
			const survB = r.survivors.filter((s) => s.side === 1);
			const dmg = (surv: typeof survA) =>
				3 + Math.floor(this.round / 3) + surv.reduce((acc, s) => acc + s.star, 0) * 2;

			if (r.winner === 0) {
				this.applyResult(pa, true);
				if (pb && !pr.ghost) {
					this.applyResult(pb, false);
					pb.hp -= dmg(survA);
					if (pa.isHuman) this.addLog(`你战胜了 ${pb.name}`);
					if (pb.isHuman) this.addLog(`你不敌 ${pa.name}，受到 ${dmg(survA)} 点伤害`);
				} else if (pr.bId === null && pa.isHuman) {
					this.addLog("你击退了野怪，+1 金");
				}
				if (pr.bId === null) {
					pa.gold += 1;
					// 遥测：精英野怪（乌骓幻影）回合获胜
					if (pa.isHuman && this.round > 3 && this.round % 7 === 0) {
						this.telemetry.bossWin = true;
					}
					// 野怪掉落兵书（第 3 回合与之后每个 Boss 回合）
					if (this.round === 3 || (this.round > 3 && this.round % 7 === 0)) {
						const item = this.rng.pick(ITEMS).id;
						pa.items.push(item);
						if (pa.isHuman) this.addLog(`野怪掉落兵书《${ITEM_MAP[item].name}》！`);
						else this.botEquip(pa);
					}
				}
			} else if (r.winner === 1) {
				this.applyResult(pa, false);
				pa.hp -= pr.bId === null ? 2 : dmg(survB);
				if (pb && !pr.ghost) {
					this.applyResult(pb, true);
					if (pb.isHuman) this.addLog(`你战胜了 ${pa.name}`);
				}
				if (pa.isHuman)
					this.addLog(
						pr.bId === null
							? "野怪未能清除，受到 2 点伤害"
							: `你不敌 ${pb?.name}，受到 ${dmg(survB)} 点伤害`,
					);
			} else {
				// 平局：双方小额伤害
				pa.hp -= 2;
				if (pb && !pr.ghost) pb.hp -= 2;
				pa.winStreak = 0;
				pa.loseStreak = 0;
				if (pb) {
					pb.winStreak = 0;
					pb.loseStreak = 0;
				}
				if (pa.isHuman || pb?.isHuman) this.addLog("平局，双方各受 2 点伤害");
			}
		}

		// 淘汰判定（同回合多人出局时按剩余血量差排名，名次递减）
		let rank = this.players.filter((p) => !p.eliminated).length;
		const dying = this.players
			.filter((p) => !p.eliminated && p.hp <= 0)
			.sort((a, b) => a.hp - b.hp); // 血量更低（伤更重）者名次更靠后
		for (const p of dying) {
			{
				p.eliminated = true;
				p.hp = 0;
				p.placement = rank--;
				// 棋子归还卡池
				for (const u of [...p.board, ...p.bench]) {
					const copies = u.star === 1 ? 1 : u.star === 2 ? 3 : 9;
					this.pool.set(u.defId, (this.pool.get(u.defId) ?? 0) + copies);
				}
				for (const id of p.shop) {
					if (id) this.pool.set(id, (this.pool.get(id) ?? 0) + 1);
				}
				p.board = [];
				p.bench = [];
				p.shop = [null, null, null, null, null];
				this.addLog(`${p.name} 被淘汰（第 ${p.placement} 名）`);
			}
		}

		// 终局判定
		const aliveNow = this.players.filter((p) => !p.eliminated);
		if (this.human.eliminated || aliveNow.length <= 1) {
			if (!this.human.eliminated) {
				this.human.placement = 1;
				this.addLog("你赢得了整场兰台之弈！");
			}
			this.telemetry.finalHp = this.human.hp;
			this.phase = "gameover";
			this.emit();
			return;
		}

		// 回合推进 + 收入 + 商店
		this.round++;
		for (const p of aliveNow) {
			this.grantXp(p, 2);
			p.gold += this.incomeFor(p);
			if (!p.shopLocked) this.rollShopFor(p);
			else p.shopLocked = false;
		}
		for (const p of aliveNow) if (!p.isHuman) this.botAct(p);

		this.planPairings();

		// 天命抉择回合
		if (AUGMENT_ROUNDS.includes(this.round) && !this.human.eliminated) {
			this.augmentChoices = this.rng
				.shuffle(AUGMENTS.map((a) => a.id))
				.slice(0, 3);
			// AI 随机选
			for (const p of aliveNow) {
				if (!p.isHuman) {
					const pick = this.rng.pick(AUGMENTS).id;
					p.augments.push(pick);
					this.applyInstantAugment(p, pick);
				}
			}
			this.phase = "augment";
		} else {
			this.phase = "planning";
		}
		this.emit();
	}

	private applyResult(p: PlayerState, won: boolean) {
		if (won) {
			p.winStreak++;
			p.loseStreak = 0;
			p.gold += 1; // 胜利奖励
			if (p.isHuman && p.winStreak > this.telemetry.maxWinStreak) {
				this.telemetry.maxWinStreak = p.winStreak;
			}
		} else {
			p.loseStreak++;
			p.winStreak = 0;
		}
	}

	private incomeFor(p: PlayerState): number {
		const base = 5;
		const cap = p.augments.includes("fuguo") ? 7 : 5;
		const interest = Math.min(cap, Math.floor(p.gold / 10));
		const streak = Math.max(p.winStreak, p.loseStreak);
		const streakGold = streak >= 6 ? 3 : streak >= 4 ? 2 : streak >= 2 ? 1 : 0;
		let extra = 0;
		if (p.augments.includes("yishi")) extra += 2;
		const xihan = computeTraits(p.board).find((t) => t.id === "xihan")?.tier ?? 0;
		if (xihan) extra += xihan; // 丝路：+1/+2
		return base + interest + streakGold + extra;
	}

	/** 终局摘要（段位/记录/成就结算用） */
	summary(): GameSummary {
		const h = this.human;
		// 被淘汰时棋盘已清空，取最后一次开战的快照
		const board = h.board.length > 0
			? h.board.map((u) => ({ defId: u.defId, star: u.star }))
			: this.lastBoard;
		const bonds = h.board.length > 0
			? computeBonds(h.board).map((b) => b.id)
			: this.lastBonds;
		return {
			placement: h.placement ?? 8,
			rounds: this.round,
			level: h.level,
			board,
			bonds,
			augments: [...h.augments],
			telemetry: this.telemetry,
		};
	}

	// ══════════ AI 对手 ══════════
	private botAct(p: PlayerState) {
		// 1. 升级节奏：中后期或金币充裕时买经验
		const wantLevel = Math.min(9, 3 + Math.floor(this.round / 2));
		let guard = 0;
		while (
			p.level < wantLevel &&
			p.gold >= (this.round < 8 ? 8 : 12) &&
			p.level < MAX_LEVEL &&
			guard++ < 20
		) {
			p.gold -= 4;
			this.grantXp(p, 4);
		}
		// 2. 购买：优先已有同名（合成）与本命阵营，其次高费
		let rerolls = 0;
		const keepGold = this.round < 10 ? 10 : this.round < 16 ? 20 : 0;
		while (guard++ < 60) {
			let bought = false;
			for (let i = 0; i < p.shop.length; i++) {
				const id = p.shop[i];
				if (!id) continue;
				const def = UNIT_MAP[id];
				if (p.gold - def.cost < 0) continue;
				const ownedSame = [...p.board, ...p.bench].filter(
					(u) => u.defId === id && u.star < 3,
				).length;
				const isPlan = def.faction === p.aiPlan;
				const boardNotFull = p.board.length + p.bench.length < BENCH_SIZE + p.level;
				if (
					(ownedSame >= 1 || isPlan || def.cost >= 4 || boardNotFull) &&
					p.bench.length < BENCH_SIZE
				) {
					p.gold -= def.cost;
					p.shop[i] = null;
					p.bench.push({ uid: this.unitSeq++, defId: id, star: 1, pos: null });
					this.pool.set(id, this.pool.get(id) ?? 0); // 已在 roll 时扣池
					this.tryMerge(p, id);
					bought = true;
				}
			}
			if (p.gold > keepGold + 4 && rerolls < 4) {
				p.gold -= 2;
				this.rollShopFor(p);
				rerolls++;
			} else if (!bought) {
				break;
			}
		}
		// 3. 布阵：上满人口，近战前排、远程后排
		this.botPosition(p);
	}

	private botPosition(p: PlayerState) {
		const power = (u: UnitInstance) => UNIT_MAP[u.defId].cost * u.star * u.star;
		const all = [...p.board, ...p.bench].sort((x, y) => power(y) - power(x));
		const field = all.slice(0, p.level);
		const rest = all.slice(p.level);
		p.board = [];
		p.bench = rest;
		for (const u of rest) u.pos = null;
		const melee = field.filter((u) => UNIT_MAP[u.defId].range <= 1);
		const ranged = field.filter((u) => UNIT_MAP[u.defId].range > 1);
		const frontCols = [3, 2, 4, 1, 5, 0, 6];
		const backCols = [3, 2, 4, 1, 5, 0, 6];
		melee.forEach((u, i) => {
			u.pos = { col: frontCols[i % 7], row: i < 7 ? 0 : 1 };
			p.board.push(u);
		});
		ranged.forEach((u, i) => {
			u.pos = { col: backCols[i % 7], row: i < 7 ? 3 : 2 };
			p.board.push(u);
		});
	}
}
