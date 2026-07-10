import type { BondDef, Faction, TraitDef, UnitClass } from "../engine/types";

export const FACTION_NAMES: Record<Faction, string> = {
	chunqiu: "春秋",
	zhanguo: "战国",
	daqin: "大秦",
	chuhan: "楚汉",
	xihan: "西汉",
};

export const CLASS_NAMES: Record<UnitClass, string> = {
	diwang: "本纪·帝王",
	mengjiang: "猛将",
	junshi: "军师",
	moushi: "谋士",
	zongheng: "纵横",
	fajia: "法家",
	jiaren: "佳人",
	zhuzi: "诸子",
	cike: "刺客",
};

// 羁绊数值在 engine/combat.ts 的 traitEffects 中生效，这里是展示文案与阈值
export const TRAITS: TraitDef[] = [
	{
		id: "chunqiu", kind: "faction", name: "春秋 · 礼乐",
		thresholds: [2, 4, 6],
		descs: [
			"每 4 秒治疗全队最低血量者 60",
			"治疗提升至 140，全队生命 +10%",
			"治疗提升至 260，全队生命 +20%",
		],
	},
	{
		id: "zhanguo", kind: "faction", name: "战国 · 争鸣",
		thresholds: [2, 4, 6],
		descs: ["全队伤害 +10%", "全队伤害 +22%", "全队伤害 +38%"],
	},
	{
		id: "daqin", kind: "faction", name: "大秦 · 法度",
		thresholds: [2, 4, 6],
		descs: [
			"全队护甲 +15，每 5 秒再 +5",
			"全队护甲 +30，每 5 秒再 +10",
			"全队护甲 +50，每 5 秒再 +18",
		],
	},
	{
		id: "chuhan", kind: "faction", name: "楚汉 · 逐鹿",
		thresholds: [2, 4, 6],
		descs: [
			"友军阵亡时，余者攻击 +8%（可叠加）",
			"阵亡加成提至 +15%，并回复 80 生命",
			"阵亡加成提至 +25%，并回复 160 生命",
		],
	},
	{
		id: "xihan", kind: "faction", name: "西汉 · 丝路",
		thresholds: [2, 4],
		descs: [
			"全队攻速 +12%；回合结算额外 +1 金",
			"全队攻速 +28%；回合结算额外 +2 金",
		],
	},
	{
		id: "diwang", kind: "class", name: "本纪·帝王",
		thresholds: [2, 4],
		descs: ["帝王气度：全队伤害 +12%，帝王生命 +200", "全队伤害 +25%，帝王生命 +450"],
	},
	{
		id: "mengjiang", kind: "class", name: "猛将",
		thresholds: [2, 4, 6],
		descs: ["猛将攻击 +20%", "猛将攻击 +45%", "猛将攻击 +80%"],
	},
	{
		id: "junshi", kind: "class", name: "军师",
		thresholds: [2, 4],
		descs: ["军师技能伤害 +30%", "军师技能伤害 +65%"],
	},
	{
		id: "moushi", kind: "class", name: "谋士",
		thresholds: [2, 4],
		descs: ["全队普攻回蓝 +4", "全队普攻回蓝 +9"],
	},
	{
		id: "zongheng", kind: "class", name: "纵横",
		thresholds: [2, 3],
		descs: ["开战时敌方全体护甲 -12", "开战时敌方全体护甲 -25"],
	},
	{
		id: "fajia", kind: "class", name: "法家",
		thresholds: [2, 4],
		descs: [
			"变法：每 5 秒全队攻速 +4%（可叠加）",
			"变法：每 5 秒全队攻速 +8%（可叠加）",
		],
	},
	{
		id: "jiaren", kind: "class", name: "佳人",
		thresholds: [2],
		descs: ["开战时魅惑敌方攻击最高者 2 秒，佳人技能强化"],
	},
	{
		id: "zhuzi", kind: "class", name: "诸子",
		thresholds: [2, 4],
		descs: ["全队初始法力 +25%", "全队初始法力 +55%"],
	},
	{
		id: "cike", kind: "class", name: "刺客",
		thresholds: [2],
		descs: ["开战时潜入敌方后排，暴击率 +40%"],
	},
];

export const TRAIT_MAP: Record<string, TraitDef> = Object.fromEntries(
	TRAITS.map((t) => [t.id, t]),
);

// 羁绊：史记人物关系（源自《穿越·兰台》figure_relations）
export const BONDS: BondDef[] = [
	{
		id: "sanjie", name: "汉初三杰",
		members: ["hanxin", "zhangliang", "xiaohe"],
		desc: "三杰同朝：全队伤害 +15%，生命 +10%",
	},
	{
		id: "bawangbieji", name: "霸王别姬",
		members: ["xiangyu", "yuji"],
		desc: "生死相随：虞姬阵亡后项羽狂暴（攻击攻速 +50%）",
	},
	{
		id: "woxinchangdan", name: "卧薪尝胆",
		members: ["goujian", "fanli", "xishi"],
		desc: "十年生聚：勾践首次濒死时恢复 50% 生命",
	},
	{
		id: "fengqiuhuang", name: "凤求凰",
		members: ["simaxiangru", "zhuowenjun"],
		desc: "琴心相通：二人攻速 +40%，普攻回蓝 +5",
	},
	{
		id: "kongyan", name: "孔颜之乐",
		members: ["kongzi", "yanhui"],
		desc: "师徒同道：二人技能效果 +30%",
	},
	{
		id: "chuhanxiangzheng", name: "楚汉相争",
		members: ["xiangyu", "liubang"],
		desc: "双雄对峙：二人生命 +25%，全队伤害 +10%",
	},
	{
		id: "yishuibeige", name: "易水悲歌",
		members: ["jingke", "gaojianli"],
		desc: "壮士一去：二人攻击 +35%，首次攻击必暴击",
	},
];
