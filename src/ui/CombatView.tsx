// 战斗回放：按事件流驱动棋子移动/掉血/技能漂字
import { useEffect, useMemo, useRef, useState } from "react";
import { UNIT_MAP } from "../data/units";
import type { CombatPairing } from "../engine/game";
import { Avatar } from "./Avatar";
import { sfxHit, sfxLose, sfxSkill, sfxWin } from "./sound";

const CELL_W = 76;
const CELL_H = 68;
const COLS = 7;
const ROWS = 8;

interface UnitView {
	uid: number;
	defId: string;
	star: number;
	side: 0 | 1;
	col: number;
	row: number;
	hp: number;
	maxHp: number;
	dead: boolean;
	actingUntil: number;
	hitUntil: number; // 受击闪光
	lungeDx: number; // 攻击突进方向（像素）
	lungeDy: number;
}

interface Projectile {
	key: number;
	fromCol: number;
	fromRow: number;
	toCol: number;
	toRow: number;
	born: number;
}

const PROJECTILE_MS = 220;

interface FloatItem {
	key: number;
	col: number;
	row: number;
	text: string;
	cls: string;
	born: number;
}

export function CombatView({
	pairing,
	names,
	flip,
	onFinish,
}: {
	pairing: CombatPairing;
	names: [string, string];
	/** 人类玩家为 side1 时翻转视角，保证己方永远在下半场 */
	flip: boolean;
	onFinish: () => void;
}) {
	const result = pairing.result;
	const vCol = (c: number) => (flip ? COLS - 1 - c : c);
	const vRow = (r: number) => (flip ? ROWS - 1 - r : r);
	const mySide = flip ? 1 : 0;
	const [speed, setSpeed] = useState(1.6);
	const speedRef = useRef(speed);
	speedRef.current = speed;

	const unitsRef = useRef<Map<number, UnitView>>(new Map());
	if (unitsRef.current.size === 0) {
		for (const u of result.units) {
			unitsRef.current.set(u.uid, {
				...u, dead: false, actingUntil: 0, hitUntil: 0, lungeDx: 0, lungeDy: 0,
			});
		}
	}
	const projectilesRef = useRef<Projectile[]>([]);
	const floatsRef = useRef<FloatItem[]>([]);
	const dmgRef = useRef<Map<number, number>>(new Map());
	const [, setTick] = useState(0);
	const [done, setDone] = useState(false);
	const playhead = useRef(0);
	const evIdx = useRef(0);
	const floatKey = useRef(1);
	const endSoundPlayed = useRef(false);

	useEffect(() => {
		if (done && !endSoundPlayed.current) {
			endSoundPlayed.current = true;
			if (result.winner === mySide) sfxWin();
			else if (result.winner !== -1) sfxLose();
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [done]);

	useEffect(() => {
		let raf = 0;
		let last = performance.now();
		const step = (nowTs: number) => {
			const dt = (nowTs - last) * speedRef.current;
			last = nowTs;
			playhead.current += dt;
			const evs = result.events;
			const m = unitsRef.current;
			let changed = false;
			while (evIdx.current < evs.length && evs[evIdx.current].t <= playhead.current) {
				const ev = evs[evIdx.current++];
				changed = true;
				const u = ev.uid >= 0 ? m.get(ev.uid) : undefined;
				const tgt = ev.targetUid != null ? m.get(ev.targetUid) : undefined;
				switch (ev.kind) {
					case "move":
						if (u) { u.col = ev.toCol!; u.row = ev.toRow!; }
						break;
					case "attack":
						if (u) {
							u.actingUntil = playhead.current + 180;
							if (tgt) {
								// 突进方向（朝目标偏移几个像素）
								u.lungeDx = Math.sign(tgt.col - u.col) * 9;
								u.lungeDy = Math.sign(tgt.row - u.row) * 8;
								// 远程弹道
								if (UNIT_MAP[u.defId].range > 1) {
									projectilesRef.current.push({
										key: floatKey.current++,
										fromCol: u.col, fromRow: u.row,
										toCol: tgt.col, toRow: tgt.row,
										born: playhead.current,
									});
								}
							}
						}
						break;
					case "damage":
						if (tgt && ev.hpAfter != null) {
							tgt.hp = ev.hpAfter;
							tgt.hitUntil = playhead.current + 160;
						}
						if (ev.uid >= 0)
							dmgRef.current.set(ev.uid, (dmgRef.current.get(ev.uid) ?? 0) + (ev.value ?? 0));
						sfxHit();
						break;
					case "heal":
						if (tgt && ev.hpAfter != null) { tgt.hp = ev.hpAfter; tgt.dead = false; }
						break;
					case "death":
						if (u) { u.dead = true; u.hp = 0; }
						break;
					default:
						break;
				}
				// 漂字
				const anchor = tgt ?? u;
				if (anchor) {
					let text = "";
					let cls = "";
					if (ev.kind === "damage") { text = (ev.value ?? 0) > 3000 ? "斩杀！" : `-${ev.value}`; cls = ev.crit ? "crit" : "dmg"; }
					else if (ev.kind === "heal") { text = `+${ev.value}`; cls = "healv"; }
					else if (ev.kind === "shield") { text = `盾+${ev.value}`; cls = "shieldv"; }
					else if (ev.kind === "skill") { text = `「${ev.skillName}」`; cls = "skilln"; sfxSkill(); }
					else if (ev.kind === "stun") { text = "眩晕"; cls = "shieldv"; }
					else if (ev.kind === "charm") { text = "魅惑"; cls = "crit"; }
					if (text) {
						floatsRef.current.push({
							key: floatKey.current++,
							col: anchor.col, row: anchor.row,
							text, cls, born: playhead.current,
						});
					}
				}
			}
			const before = floatsRef.current.length;
			floatsRef.current = floatsRef.current.filter((f) => playhead.current - f.born < 900);
			projectilesRef.current = projectilesRef.current.filter(
				(p) => playhead.current - p.born < PROJECTILE_MS,
			);
			if (changed || floatsRef.current.length !== before || projectilesRef.current.length > 0)
				setTick((t) => t + 1);

			if (playhead.current >= result.durationMs + 800) {
				setDone(true);
				return;
			}
			raf = requestAnimationFrame(step);
		};
		raf = requestAnimationFrame(step);
		return () => cancelAnimationFrame(raf);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const winText = useMemo(() => {
		if (result.winner === -1) return "平局";
		return result.winner === mySide ? `${names[0]} 胜` : `${names[1]} 胜`;
	}, [result.winner, names, mySide]);

	return (
		<div
			className="combat-stage"
			style={{ width: COLS * CELL_W, height: ROWS * CELL_H + 10 }}
		>
			<div className="combat-banner">
				⚔ {names[0]}（下） 对阵 {names[1]}（上）
				<button
					style={{ marginLeft: 12, fontSize: 11, padding: "2px 8px" }}
					onClick={() => setSpeed((s) => (s >= 4 ? 1 : s * 1.6))}
				>
					{speed.toFixed(1)}×
				</button>
				<button
					style={{ marginLeft: 6, fontSize: 11, padding: "2px 8px" }}
					onClick={() => setDone(true)}
				>
					跳过
				</button>
			</div>
			{/* 底格 */}
			{Array.from({ length: ROWS }).map((_, r) => (
				<div
					key={r}
					style={{
						position: "absolute",
						top: r * CELL_H + (r >= 4 ? 10 : 0),
						left: 0,
						display: "flex",
					}}
				>
					{Array.from({ length: COLS }).map((_, c) => (
						<div
							key={c}
							className={`cell${r < 4 ? " enemy-zone" : ""}`}
							style={{ width: CELL_W - 2, height: CELL_H - 2, margin: 1 }}
						/>
					))}
				</div>
			))}
			{/* 棋子 */}
			{[...unitsRef.current.values()].map((u) => {
				const def = UNIT_MAP[u.defId];
				const pct = Math.max(0, (u.hp / u.maxHp) * 100);
				const dc = vCol(u.col);
				const dr = vRow(u.row);
				const acting = u.actingUntil > playhead.current;
				const flipMul = flip ? -1 : 1;
				return (
					<div
						key={u.uid}
						className={`combat-unit side${u.side === mySide ? 0 : 1}${u.dead ? " dead" : ""}${acting ? " acting" : ""}${u.hitUntil > playhead.current ? " hit" : ""}`}
						style={{
							left: dc * CELL_W + 4,
							top: dr * CELL_H + (dr >= 4 ? 10 : 0) + 4,
							background: `linear-gradient(160deg, ${def.accent}, #17130e 130%)`,
							transform: acting
								? `translate(${u.lungeDx * flipMul}px, ${u.lungeDy * flipMul}px)`
								: undefined,
						}}
						onMouseDown={(e) => e.preventDefault()}
					>
						<div style={{ position: "absolute", inset: 0, overflow: "hidden", borderRadius: 5, opacity: 0.9 }}>
							<Avatar defId={u.defId} size={66} round={5} />
						</div>
						<div className="unit-hpbar" style={{ zIndex: 2 }}>
							<div
								style={{
									width: `${pct}%`,
									background: u.side === mySide ? "#5a8f6b" : "#c0392b",
								}}
							/>
						</div>
						<span
							className="uname"
							style={{
								position: "absolute", left: 0, right: 0, bottom: 1, zIndex: 2,
								textAlign: "center",
								background: "linear-gradient(transparent, rgba(0,0,0,0.85))",
								paddingTop: 6,
							}}
						>
							{"★".repeat(u.star)} {def.name}
						</span>
					</div>
				);
			})}
			{/* 远程弹道 */}
			{projectilesRef.current.map((p) => {
				const t = Math.min(1, (playhead.current - p.born) / PROJECTILE_MS);
				const c = vCol(p.fromCol) + (vCol(p.toCol) - vCol(p.fromCol)) * t;
				const r0 = vRow(p.fromRow);
				const r1 = vRow(p.toRow);
				const r = r0 + (r1 - r0) * t;
				return (
					<div
						key={p.key}
						style={{
							position: "absolute", zIndex: 15,
							left: c * CELL_W + CELL_W / 2 - 4,
							top: r * CELL_H + (r >= 4 ? 10 : 0) + CELL_H / 2 - 4,
							width: 8, height: 8, borderRadius: "50%",
							background: "radial-gradient(#ffe9b8, #d4af5a)",
							boxShadow: "0 0 8px rgba(212,175,90,0.8)",
							pointerEvents: "none",
						}}
					/>
				);
			})}
			{/* 伤害统计 */}
			<DamagePanel unitsRef={unitsRef} dmgRef={dmgRef} mySide={mySide} />
			{/* 漂字 */}
			{floatsRef.current.map((f) => {
				const dc = vCol(f.col);
				const dr = vRow(f.row);
				return (
					<div
						key={f.key}
						className={`float-num ${f.cls}`}
						style={{
							left: dc * CELL_W + 10 + ((f.key * 13) % 28),
							top: dr * CELL_H + (dr >= 4 ? 10 : 0) - 2,
						}}
					>
						{f.text}
					</div>
				);
			})}
			{done && (
				<div className="combat-result-overlay">
					<div className={`result-text${result.winner !== mySide && result.winner !== -1 ? " lose" : ""}`}>
						{winText}
					</div>
					<button className="primary" onClick={onFinish}>
						继 续
					</button>
				</div>
			)}
		</div>
	);
}

/** 实时伤害榜（悬浮于棋盘左上，随回放刷新） */
function DamagePanel({
	unitsRef,
	dmgRef,
	mySide,
}: {
	unitsRef: React.RefObject<Map<number, UnitView>>;
	dmgRef: React.RefObject<Map<number, number>>;
	mySide: number;
}) {
	const rows = [...dmgRef.current.entries()]
		.map(([uid, dmg]) => ({ u: unitsRef.current.get(uid), dmg }))
		.filter((r) => r.u)
		.sort((a, b) => b.dmg - a.dmg)
		.slice(0, 6);
	if (rows.length === 0) return null;
	const max = rows[0].dmg;
	return (
		<div
			style={{
				position: "absolute", left: -166, top: 34, width: 156,
				background: "rgba(22,19,15,0.88)", border: "1px solid #3a3128",
				borderRadius: 6, padding: "6px 8px", fontSize: 11, zIndex: 25,
			}}
		>
			<div style={{ color: "#d4af5a", marginBottom: 4, letterSpacing: 2 }}>伤害统计</div>
			{rows.map(({ u, dmg }) => (
				<div key={u!.uid} style={{ marginBottom: 3 }}>
					<div style={{ display: "flex", justifyContent: "space-between", color: u!.side === mySide ? "#a9dfbf" : "#f1948a" }}>
						<span>{UNIT_MAP[u!.defId].name}</span>
						<span>{dmg}</span>
					</div>
					<div style={{ height: 3, background: "#000", borderRadius: 2 }}>
						<div
							style={{
								height: "100%", borderRadius: 2,
								width: `${(dmg / max) * 100}%`,
								background: u!.side === mySide ? "#5a8f6b" : "#c0392b",
							}}
						/>
					</div>
				</div>
			))}
		</div>
	);
}
