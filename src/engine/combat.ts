// 确定性战斗模拟器 —— tick 制（100ms），输出事件流供 UI 回放
import { UNIT_MAP } from "../data/units";
import { Rng } from "./rng";
import type { ActiveTrait } from "./traits";
import type {
	BondDef,
	CombatEvent,
	CombatResult,
	CombatUnitSnapshot,
	UnitInstance,
} from "./types";

export interface SideSetup {
	units: UnitInstance[]; // pos 为本方半场坐标：col 0-6，row 0-3（row 0 = 前排）
	traits: ActiveTrait[];
	bonds: BondDef[];
	augments: string[];
}

const TICK = 100; // ms
const MAX_MS = 32000;
const MOVE_CD = 450;
const COLS = 7;
const ROWS = 8;

interface CUnit {
	uid: number;
	defId: string;
	star: 1 | 2 | 3;
	side: 0 | 1;
	col: number;
	row: number;
	hp: number;
	maxHp: number;
	baseAd: number;
	adMult: number; // 乘法加成（羁绊/技能叠加）
	baseAs: number;
	asMult: number;
	armor: number;
	range: number;
	mana: number;
	manaMax: number;
	shield: number;
	dmgAmp: number; // 造成伤害放大
	spellAmp: number; // 技能倍率放大
	critChance: number;
	stunUntil: number;
	charmUntil: number; // 被魅惑：为敌方作战
	tauntTarget: number | null; // 被嘲讽：强制目标 uid
	tauntUntil: number;
	atkReady: number; // 下次可攻击时间
	moveReady: number;
	alive: boolean;
	guaranteedCrit: boolean; // 易水悲歌：首击必暴
	reviveOnce: boolean; // 卧薪尝胆：勾践免死一次
	firstAttackDone: boolean;
	manaPerAttackBonus: number; // 兵书「三略」等
	onHitManaMult: number; // 受击回蓝倍率（尉缭子）
}

function ad(u: CUnit): number {
	return u.baseAd * u.adMult;
}
function atkInterval(u: CUnit): number {
	return 1000 / (u.baseAs * u.asMult);
}

export function simulateCombat(a: SideSetup, b: SideSetup, seed: number): CombatResult {
	const rng = new Rng(seed);
	const events: CombatEvent[] = [];
	const units: CUnit[] = [];
	const setups = [a, b] as const;

	// ── 布阵：本方半场坐标 → 战斗棋盘统一坐标（side0 下半 4-7 行，side1 上半 0-3 行镜像）──
	for (const side of [0, 1] as const) {
		for (const inst of setups[side].units) {
			if (!inst.pos) continue;
			const def = UNIT_MAP[inst.defId];
			const starMul = inst.star === 1 ? 1 : inst.star === 2 ? 1.8 : 3.2;
			const col = side === 0 ? inst.pos.col : COLS - 1 - inst.pos.col;
			const row = side === 0 ? 4 + inst.pos.row : 3 - inst.pos.row;
			const u: CUnit = {
				uid: inst.uid, defId: inst.defId, star: inst.star, side,
				col, row,
				hp: def.hp * starMul, maxHp: def.hp * starMul,
				baseAd: def.ad * starMul, adMult: 1,
				baseAs: def.atkSpeed, asMult: 1,
				armor: def.armor, range: def.range,
				mana: def.manaStart, manaMax: def.manaMax,
				shield: 0, dmgAmp: 1, spellAmp: 1, critChance: 0.1,
				stunUntil: 0, charmUntil: 0, tauntTarget: null, tauntUntil: 0,
				atkReady: 0, moveReady: 0, alive: true,
				guaranteedCrit: false, reviveOnce: false, firstAttackDone: false,
				manaPerAttackBonus: 0, onHitManaMult: 1,
			};
			// 兵书装备
			for (const item of inst.items ?? []) {
				if (item === "sunzi") u.adMult *= 1.35;
				else if (item === "liutao") { u.maxHp += 450; u.hp += 450; }
				else if (item === "sanlue") { u.mana = u.manaMax; u.manaPerAttackBonus += 6; }
				else if (item === "wuzibing") u.asMult *= 1.3;
				else if (item === "weiliao") { u.armor += 40; u.onHitManaMult *= 2; }
			}
			units.push(u);
		}
	}

	// ── 开战羁绊静态效果 ──
	interface SideMods {
		chunqiuHeal: number;
		chuhanDeathAd: number;
		chuhanDeathHeal: number;
		daqinArmorTick: number;
		fajiaAsTick: number;
		xiangyuRage: boolean;
	}
	const mods: SideMods[] = [
		{ chunqiuHeal: 0, chuhanDeathAd: 0, chuhanDeathHeal: 0, daqinArmorTick: 0, fajiaAsTick: 0, xiangyuRage: false },
		{ chunqiuHeal: 0, chuhanDeathAd: 0, chuhanDeathHeal: 0, daqinArmorTick: 0, fajiaAsTick: 0, xiangyuRage: false },
	];

	for (const side of [0, 1] as const) {
		const my = units.filter((u) => u.side === side);
		const foes = units.filter((u) => u.side !== side);
		const setup = setups[side];
		const m = mods[side];
		const tier = (id: string) => setup.traits.find((t) => t.id === id)?.tier ?? 0;

		// 阵营
		const cq = tier("chunqiu");
		if (cq) {
			m.chunqiuHeal = [0, 60, 140, 260][cq];
			const hpMul = [1, 1, 1.1, 1.2][cq];
			for (const u of my) { u.maxHp *= hpMul; u.hp *= hpMul; }
		}
		const zg = tier("zhanguo");
		if (zg) for (const u of my) u.dmgAmp *= 1 + [0, 0.1, 0.22, 0.38][zg];
		const dq = tier("daqin");
		if (dq) {
			for (const u of my) u.armor += [0, 15, 30, 50][dq];
			m.daqinArmorTick = [0, 5, 10, 18][dq];
		}
		const ch = tier("chuhan");
		if (ch) {
			m.chuhanDeathAd = [0, 0.08, 0.15, 0.25][ch];
			m.chuhanDeathHeal = [0, 0, 80, 160][ch];
		}
		const xh = tier("xihan");
		if (xh) for (const u of my) u.asMult *= 1 + [0, 0.12, 0.28][xh];

		// 职业
		const dw = tier("diwang");
		if (dw) {
			for (const u of my) u.dmgAmp *= 1 + [0, 0.12, 0.25][dw];
			for (const u of my) {
				if (UNIT_MAP[u.defId].cls === "diwang") {
					const add = [0, 200, 450][dw];
					u.maxHp += add; u.hp += add;
				}
			}
		}
		const mj = tier("mengjiang");
		if (mj) for (const u of my) {
			if (UNIT_MAP[u.defId].cls === "mengjiang") u.adMult *= 1 + [0, 0.2, 0.45, 0.8][mj];
		}
		const js = tier("junshi");
		if (js) for (const u of my) {
			if (UNIT_MAP[u.defId].cls === "junshi") u.spellAmp *= 1 + [0, 0.3, 0.65][js];
		}
		const zh = tier("zongheng");
		if (zh) for (const f of foes) f.armor = Math.max(0, f.armor - [0, 12, 25][zh]);
		if (tier("fajia")) m.fajiaAsTick = [0, 0.04, 0.08][tier("fajia")];
		const zz = tier("zhuzi");
		if (zz) for (const u of my) u.mana = Math.min(u.manaMax, u.mana + u.manaMax * [0, 0.25, 0.55][zz]);
		if (tier("cike")) {
			for (const u of my) {
				if (UNIT_MAP[u.defId].cls === "cike") {
					u.critChance += 0.4;
					// 潜入敌方后排（对面最深一行）
					u.row = side === 0 ? 0 : ROWS - 1;
				}
			}
		}
		if (tier("jiaren")) {
			const strongest = foes.slice().sort((x, y) => ad(y) - ad(x))[0];
			if (strongest) strongest.charmUntil = 2000;
		}

		// 人物关系羁绊
		const hasBond = (id: string) => setup.bonds.some((bd) => bd.id === id);
		if (hasBond("sanjie")) for (const u of my) {
			u.dmgAmp *= 1.15; u.maxHp *= 1.1; u.hp *= 1.1;
		}
		if (hasBond("bawangbieji")) m.xiangyuRage = true;
		if (hasBond("woxinchangdan")) {
			const gj = my.find((u) => u.defId === "goujian");
			if (gj) gj.reviveOnce = true;
		}
		if (hasBond("fengqiuhuang")) for (const u of my) {
			if (u.defId === "simaxiangru" || u.defId === "zhuowenjun") u.asMult *= 1.4;
		}
		if (hasBond("kongyan")) for (const u of my) {
			if (u.defId === "kongzi" || u.defId === "yanhui") u.spellAmp *= 1.3;
		}
		if (hasBond("chuhanxiangzheng")) {
			for (const u of my) {
				if (u.defId === "xiangyu" || u.defId === "liubang") { u.maxHp *= 1.25; u.hp *= 1.25; }
				u.dmgAmp *= 1.1;
			}
		}
		if (hasBond("yishuibeige")) for (const u of my) {
			if (u.defId === "jingke" || u.defId === "gaojianli") {
				u.adMult *= 1.35; u.guaranteedCrit = true;
			}
		}

		// 天命抉择
		if (setup.augments.includes("qiangbing")) for (const u of my) u.adMult *= 1.12;
		if (setup.augments.includes("jianbi")) for (const u of my) { u.maxHp *= 1.12; u.hp *= 1.12; }
	}

	const snapshot: CombatUnitSnapshot[] = units.map((u) => ({
		uid: u.uid, defId: u.defId, star: u.star, side: u.side,
		col: u.col, row: u.row, hp: Math.round(u.hp), maxHp: Math.round(u.maxHp),
	}));

	// ── 工具 ──
	const alive = () => units.filter((u) => u.alive);
	const enemiesOf = (u: CUnit, now: number) => {
		const effSide = u.charmUntil > now ? 1 - u.side : u.side;
		return alive().filter((e) => {
			const eSide = e.charmUntil > now ? 1 - e.side : e.side;
			return eSide !== effSide;
		});
	};
	const alliesOf = (u: CUnit, now: number) =>
		alive().filter((e) => e !== u && !enemiesOf(u, now).includes(e));
	const dist = (x: CUnit, y: CUnit) =>
		Math.max(Math.abs(x.col - y.col), Math.abs(x.row - y.row));
	const occupied = (col: number, row: number) =>
		alive().some((u) => u.col === col && u.row === row);

	let now = 0;

	function emitDamage(target: CUnit, amount: number, source: CUnit, isSkill: boolean, crit = false) {
		let dmg = amount * source.dmgAmp;
		if (crit) dmg *= 1.5;
		// 技能视为半穿透（法术），护甲效果减半
		const effArmor = isSkill ? target.armor * 0.5 : target.armor;
		dmg = dmg * (100 / (100 + Math.max(0, effArmor)));
		dmg = Math.max(1, Math.round(dmg));
		let remaining = dmg;
		if (target.shield > 0) {
			const absorbed = Math.min(target.shield, remaining);
			target.shield -= absorbed;
			remaining -= absorbed;
		}
		target.hp -= remaining;
		target.mana = Math.min(
			target.manaMax,
			target.mana + Math.ceil(dmg / 25) * target.onHitManaMult,
		);
		events.push({
			t: now, kind: "damage", uid: source.uid, targetUid: target.uid,
			value: dmg, hpAfter: Math.max(0, Math.round(target.hp)), crit,
		});
		if (target.hp <= 0) handleDeath(target);
	}

	function heal(target: CUnit, amount: number, source: CUnit) {
		const v = Math.round(amount);
		target.hp = Math.min(target.maxHp, target.hp + v);
		events.push({
			t: now, kind: "heal", uid: source.uid, targetUid: target.uid,
			value: v, hpAfter: Math.round(target.hp),
		});
	}

	function handleDeath(u: CUnit) {
		if (u.reviveOnce) {
			u.reviveOnce = false;
			u.hp = u.maxHp * 0.5;
			events.push({ t: now, kind: "heal", uid: u.uid, targetUid: u.uid, value: Math.round(u.hp), hpAfter: Math.round(u.hp) });
			return;
		}
		u.alive = false;
		u.hp = 0;
		events.push({ t: now, kind: "death", uid: u.uid });
		const m = mods[u.side];
		// 楚汉·逐鹿
		if (m.chuhanDeathAd > 0) {
			for (const ally of units.filter((x) => x.alive && x.side === u.side)) {
				ally.adMult *= 1 + m.chuhanDeathAd;
				if (m.chuhanDeathHeal) {
					ally.hp = Math.min(ally.maxHp, ally.hp + m.chuhanDeathHeal);
				}
			}
		}
		// 霸王别姬：虞姬阵亡 → 项羽狂暴
		if (u.defId === "yuji" && m.xiangyuRage) {
			const xy = units.find((x) => x.alive && x.side === u.side && x.defId === "xiangyu");
			if (xy) {
				xy.adMult *= 1.5;
				xy.asMult *= 1.5;
				events.push({ t: now, kind: "skill", uid: xy.uid, skillName: "霸王之怒" });
			}
		}
	}

	function castSkill(u: CUnit) {
		const def = UNIT_MAP[u.defId];
		const sk = def.skill;
		const foes = enemiesOf(u, now);
		const allies = alliesOf(u, now).concat([u]);
		if (foes.length === 0) return;
		const power = ad(u) * sk.ratio * u.spellAmp;
		events.push({ t: now, kind: "skill", uid: u.uid, skillName: sk.name });
		const target =
			foes.filter((f) => dist(u, f) <= u.range).sort((x, y) => dist(u, x) - dist(u, y))[0] ??
			foes.sort((x, y) => dist(u, x) - dist(u, y))[0];

		switch (sk.type) {
			case "strike": {
				const hits = sk.value ?? 1;
				for (let i = 0; i < hits && target.alive; i++) {
					const crit = u.defId === "jingke" && target.hp < target.maxHp * 0.5
						? true : rng.next() < u.critChance;
					emitDamage(target, power / Math.max(1, hits === 1 ? 1 : hits * 0.7), u, true, crit);
				}
				break;
			}
			case "cleave": {
				const cluster = foes.filter((f) => f === target || dist(target, f) <= 1);
				for (const f of cluster) {
					emitDamage(f, power, u, true);
					if (sk.value && f.alive) {
						f.stunUntil = Math.max(f.stunUntil, now + sk.value * 1000);
						events.push({ t: now, kind: "stun", uid: u.uid, targetUid: f.uid, value: sk.value });
					}
				}
				break;
			}
			case "snipe": {
				const sorted = foes.slice().sort((x, y) => x.hp - y.hp);
				const hits = sk.value ?? 1;
				for (let i = 0; i < Math.min(hits, sorted.length); i++) {
					const f = sorted[i];
					if (!f.alive) continue;
					const crit = u.defId === "liguang" ? true : rng.next() < u.critChance;
					emitDamage(f, power, u, true, crit);
				}
				if (u.defId === "limu") u.asMult *= 1.25;
				break;
			}
			case "nuke": {
				const f = foes.slice().sort((x, y) => ad(y) - ad(x))[0];
				emitDamage(f, power, u, true);
				if (sk.value && f.alive) {
					f.stunUntil = Math.max(f.stunUntil, now + sk.value * 1000);
					events.push({ t: now, kind: "stun", uid: u.uid, targetUid: f.uid, value: sk.value });
				}
				break;
			}
			case "aoe": {
				let mult = 1;
				if (u.defId === "hanxin") mult = 1 + foes.length * 0.08; // 多多益善
				for (const f of foes.slice()) {
					emitDamage(f, power * mult, u, true);
					if (sk.value && sk.value >= 1 && f.alive) {
						f.stunUntil = Math.max(f.stunUntil, now + sk.value * 1000);
						events.push({ t: now, kind: "stun", uid: u.uid, targetUid: f.uid, value: sk.value });
					}
				}
				if (u.defId === "liuche" && sk.value) {
					for (const al of allies) al.adMult *= 1 + sk.value;
				}
				break;
			}
			case "shield": {
				const amount = Math.round(power * 2.2);
				u.shield += amount;
				events.push({ t: now, kind: "shield", uid: u.uid, targetUid: u.uid, value: amount });
				if (u.defId === "wangjian" && sk.value) u.adMult *= 1 + sk.value;
				if (sk.value && sk.value >= 1) {
					// 嘲讽周围敌人
					for (const f of foes.filter((x) => dist(u, x) <= 2)) {
						f.tauntTarget = u.uid;
						f.tauntUntil = now + sk.value * 1000;
					}
				}
				break;
			}
			case "rage": {
				u.adMult *= 1 + sk.ratio;
				u.asMult *= 1 + sk.ratio;
				break;
			}
			case "heal": {
				const lowest = allies.slice().sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0];
				heal(lowest, power, u);
				if (u.defId === "laozi") {
					lowest.shield += Math.round(power * 0.5);
					events.push({ t: now, kind: "shield", uid: u.uid, targetUid: lowest.uid, value: Math.round(power * 0.5) });
				}
				if (u.defId === "zhuowenjun" && sk.value) lowest.asMult *= 1 + sk.value;
				if (u.defId === "fanli") {
					lowest.shield += Math.round(power * 0.6);
					events.push({ t: now, kind: "shield", uid: u.uid, targetUid: lowest.uid, value: Math.round(power * 0.6) });
				}
				break;
			}
			case "teamheal": {
				for (const al of allies) heal(al, power * 0.6, u);
				if (u.defId === "kongzi") for (const al of allies) al.adMult *= 1.1;
				if (u.defId === "zhuangzi" && sk.value) {
					for (const al of allies) {
						al.mana = Math.min(al.manaMax, al.mana + sk.value);
						al.shield += Math.round(ad(u) * 0.8);
					}
				}
				break;
			}
			case "stun": {
				emitDamage(target, power, u, true);
				if (target.alive && sk.value) {
					target.stunUntil = Math.max(target.stunUntil, now + sk.value * 1000);
					events.push({ t: now, kind: "stun", uid: u.uid, targetUid: target.uid, value: sk.value });
				}
				break;
			}
			case "charm": {
				const f = foes.slice().sort((x, y) => ad(y) - ad(x))[0];
				if (f && sk.value) {
					f.charmUntil = now + sk.value * 1000;
					events.push({ t: now, kind: "charm", uid: u.uid, targetUid: f.uid, value: sk.value });
				}
				break;
			}
			case "execute": {
				const threshold = sk.value ?? 0.25;
				if (target.hp <= target.maxHp * threshold) {
					emitDamage(target, target.hp * 10, u, true, true); // 处决
				} else {
					let mult = 1;
					if (u.defId === "goujian") mult = 1 + (1 - u.hp / u.maxHp); // 卧薪尝胆：越残越痛
					emitDamage(target, power * mult, u, true);
				}
				break;
			}
			case "buffTeam": {
				for (const al of allies) {
					al.adMult *= 1 + sk.ratio;
					al.asMult *= 1 + sk.ratio * 0.7;
				}
				if (u.defId === "liubang") for (const al of allies) heal(al, ad(u) * 0.5, u);
				break;
			}
			case "sunder": {
				const cluster = u.defId === "simaxiangru"
					? foes.slice()
					: foes.filter((f) => f === target || dist(target, f) <= 1);
				for (const f of cluster) {
					f.armor = Math.max(0, f.armor - (sk.value ?? 10));
					emitDamage(f, power, u, true);
				}
				break;
			}
		}
	}

	// ── 主循环 ──
	let lastChunqiuHeal = [0, 0];
	let lastPeriodic = [0, 0];
	const susheng = [
		setups[0].augments.includes("susheng"),
		setups[1].augments.includes("susheng"),
	];
	if (susheng[0]) for (const u of units.filter((x) => x.side === 0)) u.asMult *= 1.25;
	if (susheng[1]) for (const u of units.filter((x) => x.side === 1)) u.asMult *= 1.25;

	while (now < MAX_MS) {
		now += TICK;
		// 速胜效果 8 秒后消退
		for (const side of [0, 1] as const) {
			if (susheng[side] && now >= 8000) {
				for (const u of units.filter((x) => x.side === side)) u.asMult /= 1.25;
				susheng[side] = false;
			}
		}
		// 周期性羁绊
		for (const side of [0, 1] as const) {
			const m = mods[side];
			if (m.chunqiuHeal && now - lastChunqiuHeal[side] >= 4000) {
				lastChunqiuHeal[side] = now;
				const my = alive().filter((u) => u.side === side);
				if (my.length) {
					const lowest = my.sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0];
					lowest.hp = Math.min(lowest.maxHp, lowest.hp + m.chunqiuHeal);
					events.push({ t: now, kind: "heal", uid: lowest.uid, targetUid: lowest.uid, value: m.chunqiuHeal, hpAfter: Math.round(lowest.hp) });
				}
			}
			if ((m.daqinArmorTick || m.fajiaAsTick) && now - lastPeriodic[side] >= 5000) {
				lastPeriodic[side] = now;
				for (const u of alive().filter((x) => x.side === side)) {
					u.armor += m.daqinArmorTick;
					u.asMult *= 1 + m.fajiaAsTick;
				}
			}
		}

		for (const u of alive()) {
			if (u.stunUntil > now) continue;
			const foes = enemiesOf(u, now);
			if (foes.length === 0) break;
			// 嘲讽目标优先
			let target: CUnit | undefined;
			if (u.tauntUntil > now && u.tauntTarget != null) {
				target = foes.find((f) => f.uid === u.tauntTarget);
			}
			if (!target) {
				target = foes.slice().sort((x, y) => dist(u, x) - dist(u, y) || x.hp - y.hp)[0];
			}
			if (dist(u, target) <= u.range) {
				// 攻击
				if (now >= u.atkReady) {
					u.atkReady = now + atkInterval(u);
					const crit = u.guaranteedCrit ? true : rng.next() < u.critChance;
					if (u.guaranteedCrit) u.guaranteedCrit = false;
					events.push({ t: now, kind: "attack", uid: u.uid, targetUid: target.uid });
					emitDamage(target, ad(u), u, false, crit);
					u.mana = Math.min(
						u.manaMax,
						u.mana + 10 + u.manaPerAttackBonus + manaBonus(u, setups[u.side]),
					);
					if (u.mana >= u.manaMax && u.stunUntil <= now) {
						u.mana = 0;
						castSkill(u);
					}
				}
			} else if (now >= u.moveReady) {
				// 移动一格（8 向，朝目标）
				u.moveReady = now + MOVE_CD;
				const step = bestStep(u, target, occupied);
				if (step) {
					u.col = step.col;
					u.row = step.row;
					events.push({ t: now, kind: "move", uid: u.uid, toCol: step.col, toRow: step.row });
				}
			}
		}

		const s0 = alive().some((u) => u.side === 0);
		const s1 = alive().some((u) => u.side === 1);
		if (!s0 || !s1) {
			const winner: 0 | 1 | -1 = s0 ? 0 : s1 ? 1 : -1;
			events.push({ t: now, kind: "end", uid: -1 });
			return {
				winner,
				survivors: alive().map((u) => ({ side: u.side, defId: u.defId, star: u.star })),
				events, units: snapshot, durationMs: now,
			};
		}
	}
	// 超时平局
	events.push({ t: now, kind: "end", uid: -1 });
	return {
		winner: -1,
		survivors: alive().map((u) => ({ side: u.side, defId: u.defId, star: u.star })),
		events, units: snapshot, durationMs: now,
	};
}

function manaBonus(u: CUnit, setup: SideSetup): number {
	let bonus = 0;
	const ms = setup.traits.find((t) => t.id === "moushi")?.tier ?? 0;
	if (ms) bonus += [0, 4, 9][ms];
	if (
		setup.bonds.some((b) => b.id === "fengqiuhuang") &&
		(u.defId === "simaxiangru" || u.defId === "zhuowenjun")
	) bonus += 5;
	return bonus;
}

function bestStep(
	u: CUnit,
	target: CUnit,
	occupied: (c: number, r: number) => boolean,
): { col: number; row: number } | null {
	const cur = Math.max(Math.abs(u.col - target.col), Math.abs(u.row - target.row));
	let best: { col: number; row: number } | null = null;
	let bestDist = cur;
	for (let dc = -1; dc <= 1; dc++) {
		for (let dr = -1; dr <= 1; dr++) {
			if (dc === 0 && dr === 0) continue;
			const c = u.col + dc;
			const r = u.row + dr;
			if (c < 0 || c >= COLS || r < 0 || r >= ROWS) continue;
			if (occupied(c, r)) continue;
			const d = Math.max(Math.abs(c - target.col), Math.abs(r - target.row));
			if (d < bestDist) {
				bestDist = d;
				best = { col: c, row: r };
			}
		}
	}
	return best;
}
