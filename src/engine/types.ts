// 核心类型定义 —— 兰台弈·史记自走棋

/** 阵营（Origin，按史记时代划分） */
export type Faction = "chunqiu" | "zhanguo" | "daqin" | "chuhan" | "xihan";

/** 职业（Class，按史记列传身份划分） */
export type UnitClass =
	| "diwang" // 本纪·帝王
	| "mengjiang" // 猛将
	| "junshi" // 兵法·军师
	| "moushi" // 谋士
	| "zongheng" // 纵横·说客
	| "fajia" // 法家
	| "jiaren" // 佳人
	| "zhuzi" // 诸子
	| "cike"; // 刺客

/** 技能类型（战斗引擎按此分派） */
export type SkillType =
	| "strike" // 单体重击（当前目标）
	| "cleave" // 顺劈（目标及其相邻敌人）
	| "snipe" // 狙杀（最低血量敌人）
	| "nuke" // 法术轰击（最高攻击敌人）
	| "aoe" // 全场范围伤害
	| "shield" // 自体护盾+嘲讽周围
	| "rage" // 自我强化（攻速/攻击）
	| "heal" // 治疗最低血量友军
	| "teamheal" // 群体治疗
	| "stun" // 眩晕目标及相邻
	| "charm" // 魅惑最高攻击敌人（短暂为我方作战）
	| "execute" // 斩杀（目标血量低于阈值直接处决，否则高额伤害）
	| "buffTeam" // 鼓舞全军（攻击/攻速）
	| "sunder"; // 破甲（降低目标及相邻护甲）

export interface SkillDef {
	name: string;
	desc: string;
	type: SkillType;
	/** 伤害/治疗倍率（基于施法者攻击力） */
	ratio: number;
	/** 附加参数：眩晕秒数 / 护盾倍率 / 斩杀阈值等 */
	value?: number;
}

/** 棋子静态定义 */
export interface UnitDef {
	id: string;
	name: string;
	glyph: string; // 单字徽记
	accent: string; // 主题色
	cost: 1 | 2 | 3 | 4 | 5;
	canonStar: 4 | 5; // 《穿越·兰台》人物星级（5=千古人物 4=名垂青史）
	faction: Faction;
	cls: UnitClass;
	range: number; // 攻击距离（格）
	hp: number;
	ad: number; // 攻击力
	atkSpeed: number; // 每秒攻击次数
	armor: number;
	manaMax: number;
	manaStart: number;
	skill: SkillDef;
	title: string; // 头衔
	quote: string; // 史记原文引言
}

/** 场上棋子实例（备战席/棋盘） */
export interface UnitInstance {
	uid: number;
	defId: string;
	star: 1 | 2 | 3; // 棋子升星（三合一）
	/** 棋盘坐标；null = 在备战席 */
	pos: { col: number; row: number } | null;
	/** 已装备的兵书 id（最多 2 本） */
	items?: string[];
}

/** 羁绊（特殊关系组合，源自史记人物关系） */
export interface BondDef {
	id: string;
	name: string;
	members: string[]; // defId 列表，全部在场时触发
	desc: string;
}

/** 阵营/职业羁绊等级 */
export interface TraitDef {
	id: Faction | UnitClass;
	kind: "faction" | "class";
	name: string;
	thresholds: number[];
	descs: string[]; // 与 thresholds 一一对应
}

/** 天命抉择（对局内强化） */
export interface AugmentDef {
	id: string;
	name: string;
	desc: string;
}

export interface PlayerState {
	id: number;
	name: string;
	isHuman: boolean;
	hp: number;
	gold: number;
	level: number;
	xp: number;
	winStreak: number;
	loseStreak: number;
	board: UnitInstance[]; // pos 非 null
	bench: UnitInstance[]; // pos 为 null
	shop: (string | null)[]; // defId × 5
	shopLocked: boolean;
	augments: string[];
	/** 未装备的兵书库存 */
	items: string[];
	eliminated: boolean;
	placement: number | null; // 淘汰名次
	/** AI 偏好阵营（招募倾向） */
	aiPlan?: Faction;
}

export type Phase = "start" | "planning" | "combat" | "augment" | "gameover";

export interface CombatEvent {
	t: number; // 毫秒时间戳（战斗内）
	kind:
		| "move"
		| "attack"
		| "skill"
		| "damage"
		| "heal"
		| "shield"
		| "stun"
		| "charm"
		| "death"
		| "end";
	uid: number;
	targetUid?: number;
	value?: number;
	hpAfter?: number;
	toCol?: number;
	toRow?: number;
	skillName?: string;
	crit?: boolean;
}

/** 战斗中棋子快照（用于渲染初始布阵） */
export interface CombatUnitSnapshot {
	uid: number;
	defId: string;
	star: 1 | 2 | 3;
	side: 0 | 1; // 0=我方(下半场) 1=敌方(上半场)
	col: number;
	row: number; // 战斗棋盘统一坐标（8 行：0-3 敌方，4-7 我方）
	hp: number;
	maxHp: number;
}

export interface CombatResult {
	winner: 0 | 1 | -1; // -1 = 平局（超时）
	survivors: { side: 0 | 1; defId: string; star: number }[];
	events: CombatEvent[];
	units: CombatUnitSnapshot[];
	durationMs: number;
}
