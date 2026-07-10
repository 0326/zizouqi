// 终局摘要与对局遥测（供段位/记录/成就结算）

/** 对局内埋点遥测（Game 实时维护，人类玩家视角） */
export interface Telemetry {
	maxGold: number;
	maxWinStreak: number;
	/** 本局激活过的人物羁绊 id */
	bonds: string[];
	/** 本局同场激活人物羁绊的最大数量 */
	maxBondsAtOnce: number;
	/** 三星过的棋子 defId */
	threeStars: string[];
	maxLevel: number;
	/** 本局装备兵书次数 */
	itemsEquipped: number;
	/** 战胜过乌骓幻影（Boss 野怪回合获胜） */
	bossWin: boolean;
	/** 激活过任意 6 档阵营羁绊 */
	traitTier6: boolean;
	/** 终局血量（登顶时有意义） */
	finalHp: number;
}

export function newTelemetry(): Telemetry {
	return {
		maxGold: 0,
		maxWinStreak: 0,
		bonds: [],
		maxBondsAtOnce: 0,
		threeStars: [],
		maxLevel: 1,
		itemsEquipped: 0,
		bossWin: false,
		traitTier6: false,
		finalHp: 0,
	};
}

export interface GameSummary {
	placement: number;
	rounds: number;
	level: number;
	board: { defId: string; star: number }[];
	bonds: string[];
	augments: string[];
	telemetry: Telemetry;
}
