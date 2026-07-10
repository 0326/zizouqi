// 人物图鉴：43 名史记 5★/4★ 棋子总览
import { useState } from "react";
import { CLASS_NAMES, FACTION_NAMES } from "../data/traits";
import { UNITS } from "../data/units";
import type { Faction } from "../engine/types";
import { Avatar } from "./Avatar";

const COST_COLORS: Record<number, string> = {
	1: "#7f8c8d", 2: "#4a7c59", 3: "#2471a3", 4: "#7d3c98", 5: "#b7950b",
};

export function Codex({ onClose }: { onClose: () => void }) {
	const [faction, setFaction] = useState<Faction | "all">("all");
	const list = UNITS
		.filter((u) => faction === "all" || u.faction === faction)
		.slice()
		.sort((a, b) => b.cost - a.cost || a.faction.localeCompare(b.faction));
	return (
		<div className="modal-mask" onClick={onClose}>
			<div
				style={{
					background: "#1f1a14", border: "1px solid #3a3128", borderRadius: 10,
					padding: "16px 20px", width: "min(1080px, 92vw)", maxHeight: "88vh",
					display: "flex", flexDirection: "column",
				}}
				onClick={(e) => e.stopPropagation()}
			>
				<div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
					<span style={{ fontSize: 18, color: "#d4af5a", letterSpacing: 4 }}>史记人物图鉴</span>
					<span style={{ fontSize: 11, color: "#9a8f7a" }}>
						{UNITS.length} 人 · 全部出自《穿越·兰台》5★/4★ 档
					</span>
					<span style={{ flex: 1 }} />
					{(["all", "chunqiu", "zhanguo", "daqin", "chuhan", "xihan"] as const).map((f) => (
						<button
							key={f}
							style={f === faction ? { borderColor: "#d4af5a", color: "#d4af5a" } : undefined}
							onClick={() => setFaction(f)}
						>
							{f === "all" ? "全部" : FACTION_NAMES[f]}
						</button>
					))}
					<button onClick={onClose}>关闭</button>
				</div>
				<div
					style={{
						overflowY: "auto",
						display: "grid",
						gridTemplateColumns: "repeat(auto-fill, minmax(196px, 1fr))",
						gap: 8,
					}}
				>
					{list.map((u) => (
						<div
							key={u.id}
							style={{
								background: "#241e17", borderRadius: 6, padding: 8,
								borderLeft: `3px solid ${COST_COLORS[u.cost]}`,
								display: "flex", gap: 8,
							}}
						>
							<Avatar defId={u.id} size={56} round={5} />
							<div style={{ fontSize: 11, lineHeight: 1.5, minWidth: 0 }}>
								<div style={{ fontSize: 13, fontWeight: "bold" }}>
									{u.name}
									<span style={{ color: "#d4af5a", fontSize: 10, marginLeft: 5 }}>
										{u.cost}费 · 兰台{u.canonStar}★
									</span>
								</div>
								<div style={{ color: "#9a8f7a" }}>
									{FACTION_NAMES[u.faction]} · {CLASS_NAMES[u.cls]}
								</div>
								<div style={{ color: "#85c1e9", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
									「{u.skill.name}」{u.skill.desc}
								</div>
								<div style={{ color: "#6b5f4d", fontStyle: "italic", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={u.quote}>
									{u.quote}
								</div>
							</div>
						</div>
					))}
				</div>
			</div>
		</div>
	);
}
