import type { UnitDef } from "../engine/types";

// 棋子名单：43 名《史记》人物，全部出自《穿越·兰台》人物星级 canon 的 5★/4★ 档
// （5★=千古人物，4★=名垂青史；见 timslip-work docs/PRD_FIGURES_RANKING.md）
// 费用（1-5）为自走棋数值设计，与人物星级独立；卡面同时展示两者。

const U = (
	id: string,
	name: string,
	glyph: string,
	accent: string,
	cost: 1 | 2 | 3 | 4 | 5,
	canonStar: 4 | 5,
	faction: UnitDef["faction"],
	cls: UnitDef["cls"],
	range: number,
	hp: number,
	ad: number,
	atkSpeed: number,
	armor: number,
	manaMax: number,
	manaStart: number,
	skill: UnitDef["skill"],
	title: string,
	quote: string,
): UnitDef => ({
	id, name, glyph, accent, cost, canonStar, faction, cls, range,
	hp, ad, atkSpeed, armor, manaMax, manaStart, skill, title, quote,
});

export const UNITS: UnitDef[] = [
	// ══════════ 春秋 ══════════
	U("kongzi", "孔子", "仁", "#8a6d3b", 5, 5, "chunqiu", "zhuzi", 3, 950, 60, 0.7, 25, 80, 30,
		{ name: "有教无类", desc: "群体治疗全军并提升攻击", type: "teamheal", ratio: 1.6 },
		"至圣先师 · 素王", "高山仰止，景行行止。"),
	U("sunwu", "孙武", "武", "#2c3e50", 5, 5, "chunqiu", "junshi", 3, 900, 85, 0.8, 25, 90, 20,
		{ name: "兵者诡道", desc: "轰击全场敌军并短暂眩晕", type: "aoe", ratio: 1.5, value: 1.2 },
		"兵圣 · 吴国军师", "知彼知己者，百战不殆。"),
	U("laozi", "老子", "道", "#5d6d7e", 4, 5, "chunqiu", "zhuzi", 3, 800, 55, 0.65, 20, 70, 25,
		{ name: "上善若水", desc: "治疗血量最低的友军并给予护盾", type: "heal", ratio: 2.6 },
		"道家始祖 · 守藏史", "道可道，非常道。"),
	U("goujian", "勾践", "践", "#1e5f4e", 4, 4, "chunqiu", "diwang", 1, 1050, 70, 0.75, 40, 100, 0,
		{ name: "卧薪尝胆", desc: "血量越低伤害越高的复仇一击", type: "execute", ratio: 2.2, value: 0.25 },
		"越王 · 春秋末霸", "苦身焦思，置胆于坐。"),
	U("guanzhong", "管仲", "管", "#7d6608", 3, 5, "chunqiu", "fajia", 3, 620, 52, 0.75, 18, 70, 15,
		{ name: "九合诸侯", desc: "鼓舞全军攻击与攻速", type: "buffTeam", ratio: 0.18, value: 4 },
		"齐相 · 华夏第一相", "仓廪实而知礼节。"),
	U("fanli", "范蠡", "蠡", "#4a7c59", 3, 4, "chunqiu", "moushi", 3, 580, 50, 0.8, 15, 60, 10,
		{ name: "三聚三散", desc: "为全军最低血量者施加护盾", type: "heal", ratio: 2.0 },
		"上将军 · 陶朱公", "飞鸟尽，良弓藏。"),
	U("wuzixu", "伍子胥", "胥", "#34495e", 2, 4, "chunqiu", "mengjiang", 1, 620, 58, 0.8, 30, 85, 0,
		{ name: "鞭尸三百", desc: "对目标连击三次", type: "strike", ratio: 0.9, value: 3 },
		"吴国大夫 · 复仇之刃", "必树吾墓上以梓。"),
	U("xishi", "西施", "施", "#b8557a", 2, 4, "chunqiu", "jiaren", 3, 480, 42, 0.75, 10, 75, 0,
		{ name: "沉鱼之容", desc: "魅惑攻击最高的敌人短暂倒戈", type: "charm", ratio: 0, value: 2.5 },
		"越国美人 · 浣纱女", "西施，越之美女也。"),
	U("yanhui", "颜回", "回", "#7f8c8d", 1, 4, "chunqiu", "zhuzi", 3, 420, 38, 0.7, 10, 60, 10,
		{ name: "箪食瓢饮", desc: "治疗血量最低的友军", type: "heal", ratio: 1.8 },
		"复圣 · 孔门首徒", "一箪食，一瓢饮，不改其乐。"),
	U("yanying", "晏婴", "晏", "#6c7a89", 1, 4, "chunqiu", "zongheng", 3, 400, 40, 0.8, 8, 65, 0,
		{ name: "二桃杀三士", desc: "降低目标及相邻敌人护甲", type: "sunder", ratio: 0.8, value: 12 },
		"齐相 · 身不满六尺", "橘生淮南则为橘。"),

	// ══════════ 战国 ══════════
	U("wuqi", "吴起", "起", "#6e2c00", 4, 4, "zhanguo", "junshi", 1, 880, 78, 0.85, 32, 85, 10,
		{ name: "武卒破阵", desc: "顺劈目标及相邻敌人", type: "cleave", ratio: 1.7 },
		"兵家亚圣 · 魏武卒之父", "战胜易，守胜难。"),
	U("limu", "李牧", "牧", "#78909c", 4, 4, "zhanguo", "mengjiang", 2, 850, 75, 0.9, 30, 80, 0,
		{ name: "雁门铁骑", desc: "狙杀最低血量敌人并自身加攻速", type: "snipe", ratio: 2.1 },
		"赵国北境长城 · 武安君", "李牧死，赵国亡。"),
	U("sunbin", "孙膑", "膑", "#5b6c8f", 3, 4, "zhanguo", "junshi", 4, 560, 62, 0.7, 8, 75, 15,
		{ name: "围魏救赵", desc: "法术轰击攻击最高的敌人", type: "nuke", ratio: 2.4 },
		"齐国军师 · 马陵伏弩", "百里而趣利者蹶上将。"),
	U("suqin", "苏秦", "秦", "#4a235a", 3, 4, "zhanguo", "zongheng", 3, 540, 48, 0.75, 10, 70, 10,
		{ name: "合纵六国", desc: "鼓舞全军攻击并嘲讽敌方", type: "buffTeam", ratio: 0.15, value: 3 },
		"纵约长 · 佩六国相印", "使我有洛阳负郭田二顷，安能佩六国相印？"),
	U("zhuangzi", "庄子", "庄", "#148f77", 3, 5, "zhanguo", "zhuzi", 3, 560, 50, 0.7, 12, 70, 20,
		{ name: "逍遥游", desc: "全军回复法力并获得短暂免伤", type: "teamheal", ratio: 1.0, value: 20 },
		"漆园吏 · 南华真人", "北冥有鱼，其名为鲲。"),
	U("lianpo", "廉颇", "颇", "#873600", 2, 4, "zhanguo", "mengjiang", 1, 680, 55, 0.75, 35, 90, 0,
		{ name: "负荆坚壁", desc: "获得护盾并嘲讽周围敌人", type: "shield", ratio: 2.2, value: 2 },
		"赵国老将 · 负荆请罪", "廉颇老矣，尚能饭否？"),
	U("zhangyi", "张仪", "仪", "#6c3483", 2, 4, "zhanguo", "zongheng", 3, 470, 45, 0.8, 8, 70, 0,
		{ name: "连横破纵", desc: "降低目标及相邻敌人护甲", type: "sunder", ratio: 0.9, value: 15 },
		"秦相 · 连横家", "舌在，足矣。"),
	U("jingke", "荆轲", "轲", "#515a5a", 1, 4, "zhanguo", "cike", 1, 450, 52, 0.9, 12, 70, 0,
		{ name: "图穷匕见", desc: "刺杀当前目标，若其血量低则必暴击", type: "strike", ratio: 2.0 },
		"卫人 · 刺秦客", "风萧萧兮易水寒，壮士一去兮不复还。"),
	U("gaojianli", "高渐离", "离", "#424949", 1, 4, "zhanguo", "cike", 2, 420, 46, 0.85, 10, 75, 0,
		{ name: "筑击始皇", desc: "投掷铅筑眩晕目标", type: "stun", ratio: 1.3, value: 1.5 },
		"燕市筑师 · 最后的刺客", "举筑扑秦皇帝，不中。"),

	// ══════════ 大秦 ══════════
	U("qinshihuang", "秦始皇", "皇", "#1c1c1c", 5, 5, "daqin", "diwang", 1, 1200, 90, 0.7, 45, 110, 0,
		{ name: "扫灭六合", desc: "横扫全场敌军并眩晕", type: "aoe", ratio: 1.3, value: 1.5 },
		"始皇帝 · 千古一帝", "六王毕，四海一。"),
	U("baiqi", "白起", "起", "#7b241c", 4, 4, "daqin", "mengjiang", 1, 900, 88, 0.85, 30, 85, 0,
		{ name: "长平坑杀", desc: "处决低血量目标，否则重创之", type: "execute", ratio: 1.9, value: 0.3 },
		"武安君 · 人屠", "长平之战，血流漂卤。"),
	U("wangjian", "王翦", "翦", "#4d5656", 3, 4, "daqin", "mengjiang", 1, 750, 62, 0.75, 32, 85, 0,
		{ name: "六十万众", desc: "获得厚重护盾并提升攻击", type: "shield", ratio: 1.8, value: 0.2 },
		"秦国老将 · 灭楚统帅", "非六十万人不可。"),
	U("shangyang", "商鞅", "鞅", "#145a32", 3, 5, "daqin", "fajia", 3, 580, 54, 0.8, 15, 70, 10,
		{ name: "徙木立信", desc: "鼓舞全军攻速并强化法家变法", type: "buffTeam", ratio: 0.12, value: 5 },
		"商君 · 变法者", "治世不一道，便国不法古。"),
	U("hanfei", "韩非", "非", "#212f3c", 2, 5, "daqin", "fajia", 3, 500, 46, 0.75, 12, 70, 10,
		{ name: "刑名之术", desc: "法术轰击攻击最高的敌人", type: "nuke", ratio: 2.0 },
		"韩国公子 · 法家集大成", "法不阿贵，绳不挠曲。"),
	U("lisi", "李斯", "斯", "#283747", 2, 4, "daqin", "fajia", 3, 480, 44, 0.8, 10, 65, 5,
		{ name: "焚书之令", desc: "灼烧目标及相邻敌人", type: "cleave", ratio: 1.5 },
		"秦相 · 仓中鼠", "斯乃上蔡布衣。"),
	U("mengtian", "蒙恬", "恬", "#5f6a6a", 2, 4, "daqin", "mengjiang", 2, 640, 56, 0.8, 25, 80, 0,
		{ name: "却匈奴七百里", desc: "狙杀最低血量敌人", type: "snipe", ratio: 1.9 },
		"秦将 · 万里长城", "却匈奴七百余里，胡人不敢南下而牧马。"),
	U("zhanghan", "章邯", "邯", "#616a6b", 1, 4, "daqin", "mengjiang", 1, 520, 48, 0.8, 22, 85, 0,
		{ name: "刑徒军", desc: "顺劈目标及相邻敌人", type: "cleave", ratio: 1.3 },
		"秦末上将军 · 雍王", "尽发骊山徒，人奴产子。"),

	// ══════════ 楚汉 ══════════
	U("xiangyu", "项羽", "羽", "#c0392b", 5, 5, "chuhan", "diwang", 1, 1250, 110, 0.85, 35, 100, 0,
		{ name: "力拔山兮", desc: "巨力横扫目标及相邻敌人并击晕", type: "cleave", ratio: 2.3, value: 1 },
		"西楚霸王", "力拔山兮气盖世。"),
	U("liubang", "刘邦", "邦", "#d4af5a", 5, 5, "chuhan", "diwang", 2, 1000, 75, 0.75, 35, 90, 10,
		{ name: "大风起兮", desc: "鼓舞全军攻击攻速并治疗", type: "buffTeam", ratio: 0.22, value: 4 },
		"汉高祖 · 沛公", "大风起兮云飞扬。"),
	U("hanxin", "韩信", "信", "#1a6b8a", 4, 5, "chuhan", "junshi", 2, 850, 82, 0.9, 25, 80, 10,
		{ name: "背水一战", desc: "轰击全场敌军，人数越多伤害越高", type: "aoe", ratio: 1.1 },
		"淮阴侯 · 兵仙", "信能将兵，多多益善。"),
	U("zhangliang", "张良", "良", "#b8973a", 4, 5, "chuhan", "moushi", 4, 620, 58, 0.75, 10, 70, 20,
		{ name: "运筹帷幄", desc: "法术轰击攻击最高的敌人并眩晕", type: "nuke", ratio: 2.2, value: 1.2 },
		"留侯 · 谋圣", "运筹策帷帐之中，决胜于千里之外。"),
	U("xiaohe", "萧何", "何", "#5a8f6b", 3, 5, "chuhan", "moushi", 3, 600, 48, 0.7, 15, 65, 15,
		{ name: "不绝粮道", desc: "群体治疗全军", type: "teamheal", ratio: 1.3 },
		"酂侯 · 汉初三杰", "镇国家，抚百姓，给馈饷。"),
	U("fanzeng", "范增", "增", "#7a6e5c", 3, 4, "chuhan", "moushi", 3, 570, 52, 0.75, 12, 70, 10,
		{ name: "鸿门举玦", desc: "法术重击攻击最高的敌人", type: "nuke", ratio: 2.3 },
		"历阳侯 · 亚父", "竖子不足与谋！"),
	U("yuji", "虞姬", "虞", "#b8557a", 2, 4, "chuhan", "jiaren", 3, 470, 42, 0.75, 10, 70, 0,
		{ name: "垓下之舞", desc: "魅惑攻击最高的敌人短暂倒戈", type: "charm", ratio: 0, value: 2.2 },
		"西楚美人", "大王意气尽，贱妾何聊生。"),
	U("yingbu", "英布", "布", "#935116", 2, 4, "chuhan", "mengjiang", 1, 650, 60, 0.85, 25, 85, 0,
		{ name: "黥面猛攻", desc: "对目标发起狂暴连击", type: "strike", ratio: 1.0, value: 2 },
		"九江王 · 黥布", "身被刑法，何其拔兴之暴也。"),
	U("fankuai", "樊哙", "哙", "#a85d3a", 1, 4, "chuhan", "mengjiang", 1, 560, 50, 0.8, 25, 80, 0,
		{ name: "闯帐拥盾", desc: "获得护盾并嘲讽周围敌人", type: "shield", ratio: 1.6, value: 1.5 },
		"舞阳侯 · 屠狗壮士", "大行不顾细谨，大礼不辞小让。"),

	// ══════════ 西汉 ══════════
	U("liuche", "刘彻", "彻", "#9a7d0a", 5, 5, "xihan", "diwang", 2, 1050, 80, 0.75, 38, 95, 0,
		{ name: "犯我强汉", desc: "敕令全军突击：鼓舞攻击并轰击全场", type: "aoe", ratio: 1.0, value: 0.15 },
		"汉武帝 · 雄才大略", "犯强汉者，虽远必诛。"),
	U("huoqubing", "霍去病", "霍", "#1f618d", 4, 5, "xihan", "mengjiang", 2, 820, 85, 1.0, 25, 75, 0,
		{ name: "封狼居胥", desc: "闪击最低血量敌人并连斩", type: "snipe", ratio: 1.6, value: 2 },
		"骠骑将军 · 冠军侯", "匈奴未灭，无以家为。"),
	U("weiqing", "卫青", "青", "#21618c", 3, 5, "xihan", "mengjiang", 2, 720, 62, 0.85, 28, 80, 0,
		{ name: "龙城飞将", desc: "狙杀最低血量敌人", type: "snipe", ratio: 2.0 },
		"大将军 · 长平侯", "七击匈奴，斩捕五万。"),
	U("simaxiangru", "司马相如", "如", "#5b2c6f", 3, 4, "xihan", "zongheng", 3, 540, 50, 0.75, 10, 70, 10,
		{ name: "子虚赋", desc: "华章激荡：降低全场敌人护甲", type: "sunder", ratio: 0.6, value: 10 },
		"辞宗 · 赋圣", "赋家之心，苞括宇宙。"),
	U("zhuowenjun", "卓文君", "文", "#a04000", 2, 4, "xihan", "jiaren", 3, 460, 40, 0.75, 8, 70, 0,
		{ name: "凤求凰", desc: "治疗最低血量友军并提升其攻速", type: "heal", ratio: 2.2, value: 0.3 },
		"临邛才女", "愿得一心人，白头不相离。"),
	U("liguang", "李广", "广", "#7e5109", 2, 4, "xihan", "mengjiang", 3, 560, 54, 0.9, 15, 75, 0,
		{ name: "射石没镞", desc: "强弓狙杀最低血量敌人，必暴击", type: "snipe", ratio: 1.8 },
		"飞将军", "但使龙城飞将在，不教胡马度阴山。"),
	U("dongfangshuo", "东方朔", "朔", "#6e6d5e", 1, 4, "xihan", "moushi", 3, 430, 40, 0.8, 8, 60, 10,
		{ name: "诙谐讽谏", desc: "戏谑目标使其眩晕", type: "stun", ratio: 1.0, value: 1.2 },
		"金马门侍中 · 滑稽之雄", "陆沉于俗，避世金马门。"),
];

import { CREEPS } from "./creeps";

/** 全量棋子索引（含 PvE 野怪；野怪不入卡池） */
export const UNIT_MAP: Record<string, UnitDef> = Object.fromEntries(
	[...UNITS, ...CREEPS].map((u) => [u.id, u]),
);

/** 每档费用在共享卡池中的份数 */
export const POOL_COPIES: Record<number, number> = { 1: 24, 2: 18, 3: 15, 4: 10, 5: 9 };

/** 商店等级概率（每档费用出现权重，按等级） */
export const SHOP_ODDS: Record<number, [number, number, number, number, number]> = {
	1: [100, 0, 0, 0, 0],
	2: [100, 0, 0, 0, 0],
	3: [75, 25, 0, 0, 0],
	4: [55, 30, 15, 0, 0],
	5: [45, 33, 20, 2, 0],
	6: [30, 40, 25, 5, 0],
	7: [19, 35, 30, 15, 1],
	8: [17, 24, 32, 24, 3],
	9: [10, 15, 30, 30, 15],
};

/** 升级所需累计经验（等级 → 升到下一级所需 xp） */
export const XP_TABLE: Record<number, number> = {
	1: 2, 2: 2, 3: 6, 4: 10, 5: 20, 6: 36, 7: 48, 8: 76,
};

export const MAX_LEVEL = 9;
