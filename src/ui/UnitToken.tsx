import { ITEM_MAP } from "../data/items";
import { UNIT_MAP } from "../data/units";
import type { UnitInstance } from "../engine/types";
import { Avatar } from "./Avatar";

const COST_COLORS: Record<number, string> = {
	1: "#7f8c8d", 2: "#4a7c59", 3: "#2471a3", 4: "#7d3c98", 5: "#b7950b",
};

/** 备战席/棋盘上的棋子块（立绘 + 星级 + 兵书角标） */
export function UnitToken({
	inst,
	selected,
	onClick,
	onContextMenu,
	draggable = true,
}: {
	inst: UnitInstance;
	selected: boolean;
	onClick: (e: React.MouseEvent) => void;
	onContextMenu?: (e: React.MouseEvent) => void;
	draggable?: boolean;
}) {
	const def = UNIT_MAP[inst.defId];
	return (
		<div
			className={`unit-token${selected ? " selected" : ""}`}
			style={{ boxShadow: `inset 0 0 0 1px ${COST_COLORS[def.cost]}`, overflow: "hidden" }}
			onClick={onClick}
			onContextMenu={onContextMenu}
			draggable={draggable}
			onDragStart={(e) => {
				e.dataTransfer.setData("text/plain", String(inst.uid));
				e.dataTransfer.effectAllowed = "move";
			}}
			title={`${def.name} · ${def.title}`}
		>
			<div style={{ position: "absolute", inset: 0 }}>
				<Avatar defId={inst.defId} size={70} round={4} />
			</div>
			<div
				style={{
					position: "absolute", left: 0, right: 0, bottom: 0,
					background: "linear-gradient(transparent, rgba(0,0,0,0.85))",
					padding: "8px 2px 2px", textAlign: "center", lineHeight: 1.1,
				}}
			>
				<div className="ustars">{"★".repeat(inst.star)}</div>
				<div className="uname">{def.name}</div>
			</div>
			{(inst.items?.length ?? 0) > 0 && (
				<div style={{ position: "absolute", top: 1, right: 1, display: "flex", gap: 1 }}>
					{inst.items!.map((it, i) => (
						<span
							key={i}
							title={`《${ITEM_MAP[it].name}》${ITEM_MAP[it].desc}`}
							style={{
								width: 14, height: 14, borderRadius: 3,
								background: "#6b532a", border: "1px solid #d4af5a",
								color: "#ffe9b8", fontSize: 9, lineHeight: "13px",
								textAlign: "center", display: "block",
							}}
						>
							{ITEM_MAP[it].icon}
						</span>
					))}
				</div>
			)}
		</div>
	);
}
