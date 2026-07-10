import { useState } from "react";
import { UNIT_MAP } from "../data/units";

// 人物立绘：来自《穿越·兰台》主项目 R2（40/43 已有图，缺图回退单字徽记）
const BASE = "https://timeslip.work/api/asset/figures";

/** 已知加载失败的 id（会话内不再重试） */
const failed = new Set<string>();

function avatarUrl(defId: string): string | null {
	if (defId.startsWith("creep_") || failed.has(defId)) return null;
	return `${BASE}/${defId}/classical/avatar/default.jpg`;
}

function markAvatarFailed(defId: string) {
	failed.add(defId);
}

/** 人物立绘（圆角小图），加载失败回退主题色单字徽记 */
export function Avatar({
	defId,
	size,
	height,
	round = 4,
	glyphScale = 0.55,
}: {
	defId: string;
	size: number;
	/** 高度（默认与 size 等宽成正方形） */
	height?: number;
	round?: number;
	glyphScale?: number;
}) {
	const def = UNIT_MAP[defId];
	const h = height ?? size;
	const [broken, setBroken] = useState(false);
	const url = broken ? null : avatarUrl(defId);
	if (url) {
		return (
			<img
				src={url}
				alt={def.name}
				width={size}
				height={h}
				loading="lazy"
				draggable={false}
				style={{
					width: size,
					height: h,
					borderRadius: round,
					objectFit: "cover",
					objectPosition: "center 20%",
					display: "block",
					background: def.accent,
				}}
				onError={() => {
					markAvatarFailed(defId);
					setBroken(true);
				}}
			/>
		);
	}
	return (
		<div
			style={{
				width: size,
				height: h,
				borderRadius: round,
				background: `linear-gradient(160deg, ${def.accent}, #17130e 140%)`,
				color: "#fff",
				display: "flex",
				alignItems: "center",
				justifyContent: "center",
				fontSize: Math.min(size, h) * glyphScale,
				fontWeight: "bold",
				fontFamily: '"Kaiti SC", "STKaiti", serif',
				textShadow: "0 1px 3px rgba(0,0,0,0.9)",
			}}
		>
			{def.glyph}
		</div>
	);
}
