// 本地战绩（localStorage）
const KEY = "lantai-zizouqi-stats";

export interface Stats {
	games: number;
	top1: number;
	top4: number;
	bestRound: number;
}

export function loadStats(): Stats {
	try {
		const raw = localStorage.getItem(KEY);
		if (raw) return { games: 0, top1: 0, top4: 0, bestRound: 0, ...JSON.parse(raw) };
	} catch {
		/* 忽略损坏数据 */
	}
	return { games: 0, top1: 0, top4: 0, bestRound: 0 };
}

export function recordGame(placement: number, rounds: number) {
	const s = loadStats();
	s.games++;
	if (placement === 1) s.top1++;
	if (placement <= 4) s.top4++;
	if (rounds > s.bestRound) s.bestRound = rounds;
	localStorage.setItem(KEY, JSON.stringify(s));
}
