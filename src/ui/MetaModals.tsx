// 段位徽章 / 对战记录 / 成就墙
import { ACHIEVEMENTS } from "../meta/achievements";
import { BONDS } from "../data/traits";
import { UNIT_MAP } from "../data/units";
import {
	loadAchSave,
	loadRecords,
	loadRankPoints,
	rankOf,
	RANK_TIERS,
	type RankInfo,
} from "../meta/profile";
import { Avatar } from "./Avatar";

const BOND_NAME: Record<string, string> = Object.fromEntries(
	BONDS.map((b) => [b.id, b.name]),
);

/* ══════════ 段位徽章 ══════════ */
export function RankBadge({ rank, size = "lg" }: { rank?: RankInfo; size?: "lg" | "sm" }) {
	const r = rank ?? rankOf(loadRankPoints());
	return (
		<div className={`rank-badge ${size}`} title={`胜点 ${r.points}`}>
			<div className="rank-seal">{r.tier.name[0]}</div>
			<div className="rank-info">
				<div className="rank-name">{r.label}</div>
				<div className="rank-bar">
					<div style={{ width: `${r.progress}%` }} />
				</div>
				<div className="rank-pts">
					胜点 {r.points}
					{r.tierIndex < RANK_TIERS.length - 1 && (
						<span> · 距下阶 {100 - (r.progress % 100)}</span>
					)}
				</div>
			</div>
		</div>
	);
}

/* ══════════ 对战记录 ══════════ */
export function RecordsModal({ onClose }: { onClose: () => void }) {
	const records = loadRecords();
	return (
		<div className="modal-mask" onClick={onClose}>
			<div className="modal-panel meta-modal" onClick={(e) => e.stopPropagation()}>
				<div className="meta-head">
					<span className="meta-title">对战记录</span>
					<span className="meta-sub">近 {records.length} 局</span>
					<span style={{ flex: 1 }} />
					<button onClick={onClose}>关闭</button>
				</div>
				<div className="meta-body">
					{records.length === 0 && (
						<div className="meta-empty">尚无对局。开弈一局，青史留名。</div>
					)}
					{records.map((rec, i) => {
						const d = new Date(rec.at);
						const dateStr = `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
						return (
							<div key={i} className={`record-row place-${rec.placement <= 1 ? "gold" : rec.placement <= 4 ? "top" : "low"}`}>
								<div className="rec-place">{rec.placement}</div>
								<div className="rec-main">
									<div className="rec-line1">
										<span className="rec-date">{dateStr}</span>
										<span>{rec.rounds} 回合 · {rec.level} 级</span>
										<span className={rec.pointsDelta >= 0 ? "rec-delta up" : "rec-delta down"}>
											{rec.pointsDelta >= 0 ? `+${rec.pointsDelta}` : rec.pointsDelta} 胜点
										</span>
									</div>
									<div className="rec-board">
										{rec.board.slice(0, 9).map((u, j) => (
											<div key={j} className="rec-unit" title={`${UNIT_MAP[u.defId]?.name} ${"★".repeat(u.star)}`}>
												<Avatar defId={u.defId} size={30} round={4} glyphScale={0.5} />
												<span className="rec-star">{"★".repeat(u.star)}</span>
											</div>
										))}
										{rec.board.length === 0 && <span className="meta-empty">空阵</span>}
									</div>
									{rec.bonds.length > 0 && (
										<div className="rec-bonds">
											{rec.bonds.map((b) => (
												<span key={b}>✦ {BOND_NAME[b] ?? b}</span>
											))}
										</div>
									)}
								</div>
							</div>
						);
					})}
				</div>
			</div>
		</div>
	);
}

/* ══════════ 成就墙 ══════════ */
export function AchievementsModal({ onClose }: { onClose: () => void }) {
	const save = loadAchSave();
	const unlockedCount = Object.keys(save.unlocked).length;
	return (
		<div className="modal-mask" onClick={onClose}>
			<div className="modal-panel meta-modal" onClick={(e) => e.stopPropagation()}>
				<div className="meta-head">
					<span className="meta-title">成就</span>
					<span className="meta-sub">
						{unlockedCount} / {ACHIEVEMENTS.length}
					</span>
					<span style={{ flex: 1 }} />
					<button onClick={onClose}>关闭</button>
				</div>
				<div className="meta-body ach-grid">
					{ACHIEVEMENTS.map((a) => {
						const ts = save.unlocked[a.id];
						return (
							<div key={a.id} className={`ach-card${ts ? " unlocked" : ""}`}>
								<div className="ach-icon">{a.icon}</div>
								<div className="ach-text">
									<div className="ach-name">{a.name}</div>
									<div className="ach-desc">{a.desc}</div>
									{ts && (
										<div className="ach-date">
											{new Date(ts).getFullYear()}/{new Date(ts).getMonth() + 1}/{new Date(ts).getDate()} 达成
										</div>
									)}
								</div>
							</div>
						);
					})}
				</div>
			</div>
		</div>
	);
}
