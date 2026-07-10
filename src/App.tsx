import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { AUGMENT_MAP } from "./data/augments";
import { ITEM_MAP } from "./data/items";
import { CLASS_NAMES, FACTION_NAMES } from "./data/traits";
import { UNIT_MAP } from "./data/units";
import { Game } from "./engine/game";
import { computeBonds, computeTraits } from "./engine/traits";
import type { PlayerState, UnitInstance } from "./engine/types";
import { ACHIEVEMENT_MAP } from "./meta/achievements";
import { applyGameEnd, type GameEndResult } from "./meta/profile";
import { Avatar } from "./ui/Avatar";
import { Codex } from "./ui/Codex";
import { CombatView } from "./ui/CombatView";
import { AchievementsModal, RankBadge, RecordsModal } from "./ui/MetaModals";
import { isMuted, setMuted, sfxAugment, sfxBuy, sfxMerge, sfxWin } from "./ui/sound";
import { loadStats, recordGame } from "./ui/stats";
import { UnitToken } from "./ui/UnitToken";

const CELL_W = 76;

export default function App() {
	const gameRef = useRef<Game | null>(null);
	if (!gameRef.current) gameRef.current = new Game(Date.now() % 2147483647);
	const game = gameRef.current;
	const [, force] = useReducer((x: number) => x + 1, 0);
	// 调试与自动化验证入口
	(window as unknown as { game: Game }).game = game;
	useEffect(() => {
		const unsub = game.subscribe(force);
		return () => {
			unsub();
		};
	}, [game]);

	const [selectedUid, setSelectedUid] = useState<number | null>(null);
	const [selectedItem, setSelectedItem] = useState<number | null>(null);
	const [scoutId, setScoutId] = useState<number | null>(null);
	const [showCodex, setShowCodex] = useState(false);
	const [showRecords, setShowRecords] = useState(false);
	const [showAch, setShowAch] = useState(false);
	const [endResult, setEndResult] = useState<GameEndResult | null>(null);
	const [muted, setMutedState] = useState(isMuted());
	const [toast, setToast] = useState<string | null>(null);
	const human = game.human;

	// 终局统一结算：战绩 → 段位/记录/成就（仅一次）
	const statsRecorded = useRef(false);
	useEffect(() => {
		if (game.phase === "gameover" && !statsRecorded.current) {
			statsRecorded.current = true;
			recordGame(human.placement ?? 8, game.round);
			const result = applyGameEnd(game.summary());
			setEndResult(result);
			if (result.newAchievements.length > 0) sfxWin();
		}
	});

	// 天命出现时鸣磬
	const prevPhase = useRef(game.phase);
	useEffect(() => {
		if (game.phase === "augment" && prevPhase.current !== "augment") sfxAugment();
		prevPhase.current = game.phase;
	});

	const showError = (msg: string | null) => {
		if (msg) {
			setToast(msg);
			setTimeout(() => setToast(null), 1600);
		}
	};

	/** 点击棋子：装备模式下装兵书，否则选中/交换 */
	const handleUnitClick = (inst: UnitInstance) => {
		if (selectedItem != null) {
			showError(game.equipItem(selectedItem, inst.uid));
			setSelectedItem(null);
			return;
		}
		setSelectedUid(selectedUid === inst.uid ? null : inst.uid);
	};

	const selected: UnitInstance | undefined = useMemo(
		() => [...human.bench, ...human.board].find((u) => u.uid === selectedUid),
		[human.bench, human.board, selectedUid],
	);

	if (game.phase === "start") {
		const stats = loadStats();
		const driftGlyphs = ["信", "羽", "邦", "良", "仁", "武", "皇", "践", "轲", "施"];
		return (
			<div className="start-screen">
				{driftGlyphs.map((gl, i) => (
					<span
						key={i}
						className="start-glyph"
						style={{
							left: `${6 + i * 9.6}%`,
							fontSize: 40 + ((i * 37) % 60),
							animationDelay: `${i * -2.8}s`,
							animationDuration: `${20 + ((i * 13) % 16)}s`,
						}}
					>
						{gl}
					</span>
				))}
				<div className="start-seal" />
				<div className="start-title">兰台弈</div>
				<div className="start-sub">史记自走棋</div>
				<div className="start-desc">
					四十三位《史记》五星、四星人物入局为棋。
					<br />
					五大阵营：春秋 · 战国 · 大秦 · 楚汉 · 西汉；九类列传职业，七段人物羁绊。
					<br />
					与七位史官对弈，购买棋子、三合一升星、凑羁绊布阵、拾兵书装备，最后在世者胜。
					<br />
					<span style={{ color: "#d4af5a" }}>
						拖拽或点选棋子上场；右键撤回备战席；拖到商店栏出售；点击史官可侦查阵容。
					</span>
				</div>
				<RankBadge />
				<div style={{ display: "flex", gap: 14 }}>
					<button className="primary" onClick={() => game.startGame()}>
						开 弈
					</button>
					<button style={{ fontSize: 15, padding: "12px 24px" }} onClick={() => setShowCodex(true)}>
						人物图鉴
					</button>
					<button style={{ fontSize: 15, padding: "12px 24px" }} onClick={() => setShowRecords(true)}>
						对战记录
					</button>
					<button style={{ fontSize: 15, padding: "12px 24px" }} onClick={() => setShowAch(true)}>
						成 就
					</button>
				</div>
				{stats.games > 0 && (
					<div className="start-stats">
						战绩：{stats.games} 局 · 登顶 {stats.top1} 次 · 前四 {stats.top4} 次 · 最长 {stats.bestRound} 回合
					</div>
				)}
				{showCodex && <Codex onClose={() => setShowCodex(false)} />}
				{showRecords && <RecordsModal onClose={() => setShowRecords(false)} />}
				{showAch && <AchievementsModal onClose={() => setShowAch(false)} />}
			</div>
		);
	}

	const traits = computeTraits(human.board);
	const bonds = computeBonds(human.board);
	const pairing = game.phase === "combat" ? game.humanPairing() : null;
	const scout = scoutId != null ? game.players[scoutId] : null;

	return (
		<div className="game-root">
			{/* ── 顶栏 HUD ── */}
			<div className="topbar">
				<span className="hud-round">
					第{game.round}回合 ·{" "}
					{game.phase === "planning" ? "备战" : game.phase === "combat" ? "交战" : game.phase === "augment" ? "天命" : "终局"}
				</span>
				<span className="hud-chip" title={human.level >= 9 ? "已满级" : `经验 ${human.xp}/${xpNeed(human.level)}`}>
					<span className="hud-ico lv">阶</span>
					<b>{human.level}</b>
					<span style={{ fontSize: 10 }}>{human.level >= 9 ? "满" : `${human.xp}/${xpNeed(human.level)}`}</span>
				</span>
				<span className="hud-chip">
					<span className="hud-ico pop">卒</span>
					<b>{human.board.length}</b>/{human.level}
				</span>
				<span className="hud-chip">
					<span className="hud-ico gold">金</span>
					<span className="hud-gold-num">{human.gold}</span>
				</span>
				<span className="hud-chip">
					<span className="hud-ico hp">命</span>
					<b style={{ color: human.hp <= 30 ? "#ff8f7d" : undefined }}>{human.hp}</b>
				</span>
				{human.winStreak >= 2 && <span className="hud-streak-win">🔥连胜 {human.winStreak}</span>}
				{human.loseStreak >= 2 && <span className="hud-streak-lose">❄连败 {human.loseStreak}</span>}
				{(game.phase === "planning" || game.phase === "augment") && (() => {
					const opp = game.humanOpponent();
					if (!opp) return null;
					if (opp.id === null)
						return <span className="hud-opp pve">本回合 · 野怪</span>;
					const p = game.players[opp.id];
					return (
						<span className="hud-opp" title="点击侦查其阵容" onClick={() => setScoutId(opp.id)}>
							对手 · {p.name}{opp.ghost ? "之幻影" : ""}
						</span>
					);
				})()}
				<span className="spacer" />
				{toast && <span className="toast">{toast}</span>}
				<button onClick={() => setShowCodex(true)}>图鉴</button>
				<button
					title={muted ? "开启音效" : "静音"}
					onClick={() => {
						setMuted(!muted);
						setMutedState(!muted);
					}}
				>
					{muted ? "🔇" : "🔊"}
				</button>
				{game.phase === "planning" && (
					<button className="primary" onClick={() => game.startCombat()}>
						开 战 ⚔
					</button>
				)}
			</div>

			<div className="main-area">
				{/* ── 左：玩家列表 + 日志 ── */}
				<div className="side-left">
					<div className="panel-title">对弈史官</div>
					{game.players
						.slice()
						.sort((a, b) => b.hp - a.hp)
						.map((p) => (
							<div
								key={p.id}
								className={`player-row${p.isHuman ? " me" : ""}${p.eliminated ? " dead" : ""}`}
								title={p.eliminated ? undefined : "点击侦查阵容"}
								onClick={() => {
									if (!p.eliminated) setScoutId(p.id);
								}}
							>
								<span className="player-seal">{p.name[0]}</span>
								<div style={{ flex: 1, minWidth: 0 }}>
									<div style={{ display: "flex" }}>
										<span className="pname">{p.name}</span>
										<span className="php">{p.hp}</span>
									</div>
									<div className="player-hpbar">
										<div style={{ width: `${p.hp}%` }} />
									</div>
								</div>
							</div>
						))}
					<div className="panel-title" style={{ marginTop: 6 }}>史官笔记</div>
					<div className="log-box">
						{game.log
							.slice()
							.reverse()
							.map((l, i) => (
								<div key={i}>{l}</div>
							))}
					</div>
				</div>

				{/* ── 中：棋盘 / 战斗 ── */}
				<div className="center-area">
					<div className="center-scale">
					{game.phase === "combat" && pairing ? (
						<CombatView
							key={game.round}
							pairing={pairing}
							flip={pairing.aId !== 0}
							names={
								pairing.aId === 0
									? [
											game.players[0].name,
											pairing.bId != null
												? `${game.players[pairing.bId].name}${pairing.ghost ? "之幻影" : ""}`
												: "野怪",
										]
									: [game.players[0].name, game.players[pairing.aId].name]
							}
							onFinish={() => game.endCombat()}
						/>
					) : (
						<PlanningBoard
							game={game}
							selectedUid={selectedUid}
							equipMode={selectedItem != null}
							onUnitClick={handleUnitClick}
							onPlace={(uid, col, row) => {
								showError(game.placeUnit(uid, col, row));
								setSelectedUid(null);
							}}
							onBench={(uid) => showError(game.benchUnit(uid))}
						/>
					)}
					{/* 备战席 */}
					<div className="bench-wrap">
						{Array.from({ length: 9 }).map((_, i) => {
							const inst = human.bench[i];
							return (
								<div
									key={i}
									className="bench-cell"
									onDragOver={(e) => e.preventDefault()}
									onDrop={(e) => {
										e.preventDefault();
										const uid = Number(e.dataTransfer.getData("text/plain"));
										if (uid) showError(game.benchUnit(uid));
									}}
								>
									{inst && (
										<UnitToken
											inst={inst}
											selected={selectedUid === inst.uid}
											onClick={() => handleUnitClick(inst)}
										/>
									)}
								</div>
							);
						})}
					</div>
					</div>
				</div>

				{/* ── 右：羁绊 + 兵书 + 选中详情 ── */}
				<div className="side-right">
					<div className="panel-title">羁绊（场上）</div>
					{traits.length === 0 && (
						<div className="trait-desc">上场棋子以激活阵营与列传羁绊</div>
					)}
					{traits.map((t) => (
						<div key={t.id} title={t.thresholds.map((th, i) => `(${th}) ${t.descs[i]}`).join("\n")}>
							<div className={`trait-row${t.tier > 0 ? " active" : ""}`}>
								<span className="tcount">
									{t.count}/{t.thresholds[Math.min(t.tier, t.thresholds.length - 1)]}
								</span>
								<span>{t.name}</span>
							</div>
							{t.tier > 0 && <div className="trait-desc">{t.descs[t.tier - 1]}</div>}
						</div>
					))}
					{bonds.map((b) => (
						<div key={b.id} className="bond-row">
							✦ {b.name}
							<small>{b.desc}</small>
						</div>
					))}
					{human.items.length > 0 && (
						<>
							<div className="panel-title" style={{ marginTop: 4 }}>
								兵书（点击后选棋子装备）
							</div>
							<div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
								{human.items.map((it, i) => (
									<div
										key={i}
										className={`item-slot${selectedItem === i ? " selected" : ""}`}
										title={ITEM_MAP[it].desc}
										onClick={() => setSelectedItem(selectedItem === i ? null : i)}
									>
										{ITEM_MAP[it].icon}
										<small>{ITEM_MAP[it].name.slice(0, 4)}</small>
									</div>
								))}
							</div>
							{selectedItem != null && (
								<div className="trait-desc" style={{ color: "#d4af5a" }}>
									《{ITEM_MAP[human.items[selectedItem]].name}》：
									{ITEM_MAP[human.items[selectedItem]].desc} —— 点击棋子装备
								</div>
							)}
						</>
					)}
					{selected && (
						<SelPanel inst={selected} game={game} onDone={() => setSelectedUid(null)} onError={showError} />
					)}
				</div>
			</div>

			{/* ── 底：商店 ── */}
			<ShopBar game={game} onError={showError} />

			{/* ── 侦查弹窗 ── */}
			{scout && game.phase !== "combat" && (
				<ScoutModal player={scout} onClose={() => setScoutId(null)} />
			)}

			{/* ── 天命抉择 ── */}
			{game.phase === "augment" && game.augmentChoices && (
				<div className="modal-mask">
					<div className="modal-title">天 命 抉 择</div>
					<div className="augment-box">
						{game.augmentChoices.map((id) => (
							<div key={id} className="augment-card" onClick={() => game.chooseAugment(id)}>
								<h3>{AUGMENT_MAP[id].name}</h3>
								<p>{AUGMENT_MAP[id].desc}</p>
							</div>
						))}
					</div>
				</div>
			)}

			{/* ── 图鉴 ── */}
			{showCodex && <Codex onClose={() => setShowCodex(false)} />}

			{/* ── 终局 ── */}
			{game.phase === "gameover" && (
				<div className="gameover-screen">
					<h1>{human.placement === 1 ? "问 鼎 天 下" : "史 笔 如 铁"}</h1>
					<div className="place">
						你的名次：第 {human.placement ?? "?"} 名 · 共 {game.round} 回合
					</div>
					{endResult && (
						<>
							{endResult.after.tierIndex > endResult.before.tierIndex && (
								<div className="rank-promoted">
									✦ 晋升「{endResult.after.tier.name}」✦
								</div>
							)}
							{endResult.after.tierIndex < endResult.before.tierIndex && (
								<div className="rank-promoted" style={{ color: "#d98a80", textShadow: "none" }}>
									降至「{endResult.after.tier.name}」
								</div>
							)}
							<div className="rank-delta-line">
								<RankBadge rank={endResult.after} size="sm" />
								<span className={endResult.delta >= 0 ? "up" : "down"}>
									{endResult.delta >= 0 ? `+${endResult.delta}` : endResult.delta} 胜点
								</span>
							</div>
							{endResult.newAchievements.length > 0 && (
								<div className="new-ach-banner">
									{endResult.newAchievements.map((id) => (
										<div key={id} className="new-ach-chip" title={ACHIEVEMENT_MAP[id].desc}>
											<span className="ico">{ACHIEVEMENT_MAP[id].icon}</span>
											成就达成 · {ACHIEVEMENT_MAP[id].name}
										</div>
									))}
								</div>
							)}
						</>
					)}
					{(() => {
						const s = loadStats();
						return (
							<div style={{ fontSize: 13, color: "#9a8f7a" }}>
								累计 {s.games} 局 · 登顶 {s.top1} 次 · 前四 {s.top4} 次
							</div>
						);
					})()}
					<div style={{ display: "flex", gap: 12 }}>
						<button className="primary" onClick={() => window.location.reload()}>
							再 弈 一 局
						</button>
						<button onClick={() => setShowRecords(true)}>对战记录</button>
						<button onClick={() => setShowAch(true)}>成就</button>
					</div>
				</div>
			)}
			{game.phase === "gameover" && showRecords && <RecordsModal onClose={() => setShowRecords(false)} />}
			{game.phase === "gameover" && showAch && <AchievementsModal onClose={() => setShowAch(false)} />}
		</div>
	);
}

function xpNeed(level: number): number {
	const table: Record<number, number> = { 1: 2, 2: 2, 3: 6, 4: 10, 5: 20, 6: 36, 7: 48, 8: 76 };
	return table[level] ?? 0;
}

/** 备战阶段棋盘：上半 4 行为敌方区（虚位），下半 4 行可布阵 */
function PlanningBoard({
	game,
	selectedUid,
	equipMode,
	onUnitClick,
	onPlace,
	onBench,
}: {
	game: Game;
	selectedUid: number | null;
	equipMode: boolean;
	onUnitClick: (inst: UnitInstance) => void;
	onPlace: (uid: number, col: number, row: number) => void;
	onBench: (uid: number) => void;
}) {
	const human = game.human;
	return (
		<div className="board-wrap">
			{Array.from({ length: 8 }).map((_, displayRow) => (
				<div key={displayRow} className="board-row" style={displayRow === 4 ? { marginTop: 8 } : undefined}>
					{Array.from({ length: 7 }).map((_, col) => {
						const isMine = displayRow >= 4;
						const posRow = displayRow - 4;
						const inst = isMine
							? human.board.find((u) => u.pos!.col === col && u.pos!.row === posRow)
							: undefined;
						return (
							<div
								key={col}
								className={`cell${isMine ? " mine" : " enemy-zone"}${
									isMine && selectedUid != null && !inst ? " highlight" : ""
								}`}
								style={{ width: CELL_W - 2, height: 64 }}
								onDragOver={(e) => {
									if (isMine) e.preventDefault();
								}}
								onDrop={(e) => {
									if (!isMine) return;
									e.preventDefault();
									const uid = Number(e.dataTransfer.getData("text/plain"));
									if (uid) onPlace(uid, col, posRow);
								}}
								onClick={() => {
									if (!isMine) return;
									if (inst) {
										if (!equipMode && selectedUid != null && selectedUid !== inst.uid) {
											onPlace(selectedUid, col, posRow);
										} else {
											onUnitClick(inst);
										}
									} else if (!equipMode && selectedUid != null) {
										onPlace(selectedUid, col, posRow);
									}
								}}
								onContextMenu={(e) => {
									e.preventDefault();
									if (inst) onBench(inst.uid);
								}}
							>
								{inst && (
									<UnitToken
										inst={inst}
										selected={selectedUid === inst.uid}
										onClick={(e) => {
											e.stopPropagation();
											if (!equipMode && selectedUid != null && selectedUid !== inst.uid) {
												onPlace(selectedUid, col, posRow);
											} else {
												onUnitClick(inst);
											}
										}}
										onContextMenu={(e) => {
											e.preventDefault();
											onBench(inst.uid);
										}}
									/>
								)}
								{displayRow === 4 && col === 0 && (
									<span style={{ position: "absolute", left: 4, top: -1, fontSize: 9, color: "#6b5f4d" }}>
										前排
									</span>
								)}
							</div>
						);
					})}
				</div>
			))}
		</div>
	);
}

/** 选中棋子详情与操作 */
function SelPanel({
	inst,
	game,
	onDone,
	onError,
}: {
	inst: UnitInstance;
	game: Game;
	onDone: () => void;
	onError: (m: string | null) => void;
}) {
	const def = UNIT_MAP[inst.defId];
	const sellPrice =
		inst.star === 1 ? def.cost : inst.star === 2 ? def.cost * 3 - 1 : def.cost * 9 - 2;
	const starMul = inst.star === 1 ? 1 : inst.star === 2 ? 1.8 : 3.2;
	return (
		<div className="sel-panel">
			{/* 立绘横幅 */}
			<div className="sp-hero">
				<Avatar defId={inst.defId} size={218} height={110} round={0} glyphScale={0.4} />
				<div className="sp-hero-info">
					<div className="sp-hero-name">
						{def.name}
						<span className="stars">{"★".repeat(inst.star)}</span>
					</div>
					<div className="sp-hero-title">{def.title}</div>
				</div>
			</div>
			<div className="sp-body">
				<div className="sp-tags">
					<span className="sp-tag gold">兰台 {def.canonStar}★</span>
					<span className="sp-tag">{FACTION_NAMES[def.faction]}</span>
					<span className="sp-tag">{CLASS_NAMES[def.cls]}</span>
					<span className="sp-tag">{def.cost} 费</span>
				</div>
				<div className="sp-stats">
					<div className="sp-stat">
						<span className="k atk">攻</span>
						<b>{Math.round(def.ad * starMul)}</b>
					</div>
					<div className="sp-stat">
						<span className="k hp">命</span>
						<b>{Math.round(def.hp * starMul)}</b>
					</div>
					<div className="sp-stat">
						<span className="k def">甲</span>
						<b>{def.armor}</b>
					</div>
					<div className="sp-stat">
						<span className="k rng">程</span>
						<b>{def.range}</b>
					</div>
				</div>
				<div className="sp-skill-box">
					<span className="sk-name">「{def.skill.name}」</span>
					<span className="sk-desc">{def.skill.desc}</span>
				</div>
				{(inst.items?.length ?? 0) > 0 && (
					<div className="sp-items">
						{inst.items!.map((it, i) => (
							<span key={i} className="sp-item-chip" title={ITEM_MAP[it].desc}>
								{ITEM_MAP[it].icon} {ITEM_MAP[it].name}
							</span>
						))}
					</div>
				)}
				<div className="sp-quote">{def.quote}</div>
				<div className="sp-actions">
					<button
						onClick={() => {
							game.sellUnit(inst.uid);
							onDone();
						}}
					>
						卖出 +{sellPrice}金
					</button>
					{inst.pos && (
						<button
							onClick={() => {
								onError(game.benchUnit(inst.uid));
								onDone();
							}}
						>
							撤回备战席
						</button>
					)}
				</div>
			</div>
		</div>
	);
}

/** 侦查对手阵容 */
function ScoutModal({ player, onClose }: { player: PlayerState; onClose: () => void }) {
	const traits = computeTraits(player.board).filter((t) => t.tier > 0);
	const bonds = computeBonds(player.board);
	return (
		<div className="modal-mask" onClick={onClose}>
			<div
				style={{
					background: "#1f1a14", border: "1px solid #3a3128", borderRadius: 10,
					padding: "18px 22px", minWidth: 480,
				}}
				onClick={(e) => e.stopPropagation()}
			>
				<div style={{ display: "flex", alignItems: "baseline", gap: 12, marginBottom: 10 }}>
					<span style={{ fontSize: 18, color: "#d4af5a", letterSpacing: 3 }}>{player.name}</span>
					<span style={{ fontSize: 12, color: "#9a8f7a" }}>
						等级 {player.level} · 生命 {player.hp} · 金币 {player.gold}
					</span>
					<span style={{ flex: 1 }} />
					<button onClick={onClose}>关闭</button>
				</div>
				{/* 阵容 4×7 */}
				<div style={{ display: "flex", flexDirection: "column", gap: 2, marginBottom: 10 }}>
					{[0, 1, 2, 3].map((row) => (
						<div key={row} style={{ display: "flex", gap: 2 }}>
							{[0, 1, 2, 3, 4, 5, 6].map((col) => {
								const inst = player.board.find(
									(u) => u.pos!.col === col && u.pos!.row === row,
								);
								return (
									<div
										key={col}
										className="cell"
										style={{ width: 60, height: 54, cursor: "default" }}
									>
										{inst && (
											<UnitToken inst={inst} selected={false} onClick={() => {}} />
										)}
									</div>
								);
							})}
						</div>
					))}
				</div>
				<div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
					{traits.map((t) => (
						<span key={t.id} className="trait-row active" style={{ fontSize: 11 }}>
							{t.name} {t.count}
						</span>
					))}
					{bonds.map((b) => (
						<span key={b.id} className="bond-row" style={{ fontSize: 11 }}>
							✦ {b.name}
						</span>
					))}
					{traits.length === 0 && bonds.length === 0 && (
						<span style={{ fontSize: 12, color: "#9a8f7a" }}>暂无激活羁绊</span>
					)}
				</div>
			</div>
		</div>
	);
}

/** 商店栏（兼出售拖放区） */
function ShopBar({ game, onError }: { game: Game; onError: (m: string | null) => void }) {
	const human = game.human;
	const logLen = useRef(game.log.length);
	return (
		<div
			className="shop-bar"
			onDragOver={(e) => e.preventDefault()}
			onDrop={(e) => {
				e.preventDefault();
				const uid = Number(e.dataTransfer.getData("text/plain"));
				if (uid) {
					game.sellUnit(uid);
					onError("已出售");
				}
			}}
		>
			<div className="shop-actions">
				<button onClick={() => onError(game.rollShop())}>刷新 (2金)</button>
				<button onClick={() => onError(game.buyXp())}>经验 (4金)</button>
				<button onClick={() => game.toggleLock()}>
					{human.shopLocked ? "🔒 已锁定" : "锁定商店"}
				</button>
			</div>
			{human.shop.map((id, i) => {
				if (!id) return <div key={i} className="shop-card sold" />;
				const def = UNIT_MAP[id];
				return (
					<div
						key={`${i}-${id}`}
						className={`shop-card cost-b${def.cost}`}
						title={`${def.title}\n「${def.skill.name}」${def.skill.desc}\n${def.quote}`}
						onClick={() => {
							const before = game.log.length;
							const err = game.buyUnit(i);
							onError(err);
							if (!err) {
								sfxBuy();
								if (game.log.length > before && game.log[game.log.length - 1].includes("升至")) {
									sfxMerge();
								}
							}
							logLen.current = game.log.length;
						}}
					>
						<div className="sc-portrait">
							<Avatar defId={id} size={128} height={74} round={0} glyphScale={0.5} />
							<span className="sc-cost-gem">{def.cost}</span>
							<span className="sc-canon-stars">{"★".repeat(def.canonStar)}</span>
							<span className="sc-name-plate">{def.name}</span>
						</div>
						<div className="sc-body">
							<div className="sc-traits">
								{FACTION_NAMES[def.faction]} · {CLASS_NAMES[def.cls]}
							</div>
							<div className="sc-skill">「{def.skill.name}」</div>
						</div>
					</div>
				);
			})}
			<div style={{ flex: 1 }} />
			<div style={{ fontSize: 11, color: "#6b5f4d", alignSelf: "center", lineHeight: 1.8, textAlign: "right" }}>
				利息：每 10 金 +1（上限 {human.augments.includes("fuguo") ? 7 : 5}）· 拖棋子到此出售
				<br />
				天命：{human.augments.map((a) => AUGMENT_MAP[a]?.name).join("、") || "无"}
			</div>
		</div>
	);
}
