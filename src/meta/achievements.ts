// 成就系统：20 项，终局统一判定
import { UNIT_MAP } from "../data/units";
import type { Stats } from "../ui/stats";
import type { AchievementSave, RankInfo } from "./profile";
import type { GameSummary } from "./types";

export interface AchievementDef {
	id: string;
	name: string;
	desc: string;
	icon: string; // 单字徽记
	/** 判定：满足即解锁（已解锁的不再判） */
	check: (s: GameSummary, save: AchievementSave, stats: Stats, rank: RankInfo) => boolean;
}

const BOND_ALL = [
	"sanjie", "bawangbieji", "woxinchangdan", "fengqiuhuang",
	"kongyan", "chuhanxiangzheng", "yishuibeige",
];

export const ACHIEVEMENTS: AchievementDef[] = [
	{
		id: "chushi", name: "初试啼声", icon: "启",
		desc: "完成第一局对弈",
		check: (_s, _v, stats) => stats.games >= 1,
	},
	{
		id: "shoubang", name: "首登金榜", icon: "魁",
		desc: "首次夺得第一名",
		check: (s) => s.placement === 1,
	},
	{
		id: "santop", name: "三度问鼎", icon: "鼎",
		desc: "累计三次夺得第一名",
		check: (_s, _v, stats) => stats.top1 >= 3,
	},
	{
		id: "laobing", name: "十年磨剑", icon: "剑",
		desc: "累计完成 10 局对弈",
		check: (_s, _v, stats) => stats.games >= 10,
	},
	{
		id: "baizhan", name: "百战之躯", icon: "甲",
		desc: "累计完成 30 局对弈",
		check: (_s, _v, stats) => stats.games >= 30,
	},
	{
		id: "sanxing", name: "将星闪耀", icon: "星",
		desc: "首次将棋子升至三星",
		check: (s) => s.telemetry.threeStars.length > 0,
	},
	{
		id: "sanxing5", name: "千古一星", icon: "耀",
		desc: "将一名 5 费棋子升至三星",
		check: (s) => s.telemetry.threeStars.some((id) => UNIT_MAP[id]?.cost === 5),
	},
	{
		id: "manji", name: "位极人臣", icon: "冠",
		desc: "单局达到 9 级",
		check: (s) => s.telemetry.maxLevel >= 9,
	},
	{
		id: "fujia", name: "富可敌国", icon: "钱",
		desc: "单局同时持有 80 金以上",
		check: (s) => s.telemetry.maxGold >= 80,
	},
	{
		id: "liansheng", name: "势如破竹", icon: "破",
		desc: "单局取得 7 连胜",
		check: (s) => s.telemetry.maxWinStreak >= 7,
	},
	{
		id: "jueji", name: "绝地翻盘", icon: "危",
		desc: "以 10 点以下生命登顶",
		check: (s) => s.placement === 1 && s.telemetry.finalHp <= 10,
	},
	{
		id: "kuaisheng", name: "速战速决", icon: "疾",
		desc: "12 回合内登顶",
		check: (s) => s.placement === 1 && s.rounds <= 12,
	},
	{
		id: "bond_sanjie", name: "汉初三杰", icon: "杰",
		desc: "激活羁绊「汉初三杰」",
		check: (s) => s.telemetry.bonds.includes("sanjie"),
	},
	{
		id: "bond_bawang", name: "霸王别姬", icon: "姬",
		desc: "激活羁绊「霸王别姬」",
		check: (s) => s.telemetry.bonds.includes("bawangbieji"),
	},
	{
		id: "bond_three", name: "纵横捭阖", icon: "纵",
		desc: "单局同时激活 3 个人物羁绊",
		check: (s) => s.telemetry.maxBondsAtOnce >= 3,
	},
	{
		id: "bond_all", name: "情义无价", icon: "义",
		desc: "累计激活过全部 7 种人物羁绊",
		check: (_s, save) => BOND_ALL.every((b) => save.bondsSeen.includes(b)),
	},
	{
		id: "tier6", name: "倾国之阵", icon: "阵",
		desc: "激活任意阵营的 6 档羁绊",
		check: (s) => s.telemetry.traitTier6,
	},
	{
		id: "wuzhui", name: "力斩乌骓", icon: "骓",
		desc: "在精英野怪回合战胜乌骓幻影",
		check: (s) => s.telemetry.bossWin,
	},
	{
		id: "cangshu", name: "汗牛充栋", icon: "书",
		desc: "单局装备 5 本兵书",
		check: (s) => s.telemetry.itemsEquipped >= 5,
	},
	{
		id: "taishigong", name: "太史公", icon: "史",
		desc: "段位达到「太史公」",
		check: (_s, _v, _stats, rank) => rank.tier.name === "太史公",
	},
];

export const ACHIEVEMENT_MAP: Record<string, AchievementDef> = Object.fromEntries(
	ACHIEVEMENTS.map((a) => [a.id, a]),
);

/** 返回本局新解锁的成就 id 列表 */
export function evaluateAchievements(
	summary: GameSummary,
	save: AchievementSave,
	stats: Stats,
	rank: RankInfo,
): string[] {
	const newly: string[] = [];
	for (const a of ACHIEVEMENTS) {
		if (save.unlocked[a.id]) continue;
		try {
			if (a.check(summary, save, stats, rank)) newly.push(a.id);
		} catch {
			/* 单项判定失败不影响其他成就 */
		}
	}
	return newly;
}
