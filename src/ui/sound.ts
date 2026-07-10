// 极简 WebAudio 合成音效（无外部资源）
let ctx: AudioContext | null = null;
let muted = false;
let lastHit = 0;

function ac(): AudioContext | null {
	if (muted) return null;
	if (!ctx) {
		try {
			ctx = new AudioContext();
		} catch {
			return null;
		}
	}
	if (ctx.state === "suspended") void ctx.resume();
	return ctx;
}

export function setMuted(m: boolean) {
	muted = m;
}
export function isMuted() {
	return muted;
}

function tone(
	freq: number,
	durMs: number,
	type: OscillatorType = "sine",
	gain = 0.08,
	delayMs = 0,
	slideTo?: number,
) {
	const c = ac();
	if (!c) return;
	const t0 = c.currentTime + delayMs / 1000;
	const osc = c.createOscillator();
	const g = c.createGain();
	osc.type = type;
	osc.frequency.setValueAtTime(freq, t0);
	if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + durMs / 1000);
	g.gain.setValueAtTime(gain, t0);
	g.gain.exponentialRampToValueAtTime(0.0001, t0 + durMs / 1000);
	osc.connect(g).connect(c.destination);
	osc.start(t0);
	osc.stop(t0 + durMs / 1000 + 0.02);
}

/** 购买 / 落子：竹板轻响 */
export function sfxBuy() {
	tone(660, 80, "triangle", 0.07);
	tone(880, 60, "triangle", 0.05, 40);
}

/** 三合一升星：编钟上行 */
export function sfxMerge() {
	tone(523, 140, "sine", 0.09);
	tone(659, 140, "sine", 0.09, 90);
	tone(784, 220, "sine", 0.1, 180);
}

/** 战斗普攻命中（节流，避免密集刺耳） */
export function sfxHit() {
	const now = performance.now();
	if (now - lastHit < 90) return;
	lastHit = now;
	tone(180, 60, "square", 0.03, 0, 90);
}

/** 技能释放：琴弦滑音 */
export function sfxSkill() {
	tone(440, 180, "sawtooth", 0.05, 0, 880);
}

/** 战斗胜利 */
export function sfxWin() {
	tone(523, 160, "sine", 0.09);
	tone(659, 160, "sine", 0.09, 120);
	tone(784, 160, "sine", 0.09, 240);
	tone(1046, 320, "sine", 0.1, 360);
}

/** 战斗失利 */
export function sfxLose() {
	tone(392, 220, "sine", 0.08);
	tone(311, 220, "sine", 0.08, 160);
	tone(233, 380, "sine", 0.09, 320);
}

/** 天命抉择出现：钟磬 */
export function sfxAugment() {
	tone(1318, 500, "sine", 0.06);
	tone(659, 700, "sine", 0.05, 60);
}
