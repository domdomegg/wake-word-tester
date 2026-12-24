import {WakeModel} from './wakeModel';

/** How long the Voice PE ignores a wake word after hearing it, in rows of features (10 ms each). */
const QUIET_ROWS = 100;

/** Decides when a model has heard its wake word, the same way as the Voice PE. */
export class Detector {
	/** The cut-off, from 0 to 255. */
	readonly cutoff: number;
	private readonly model: WakeModel;
	private readonly windowSize: number;
	private rows: number[] = [];
	private recent: number[] = [];
	private quietRows = QUIET_ROWS;

	constructor(file: Uint8Array, cutoff: number, windowSize: number) {
		this.model = new WakeModel(file);
		this.cutoff = Math.round(cutoff * 255);
		this.windowSize = windowSize;
	}

	/** How sure it is on average over the last few answers, from 0 to 1. */
	get level() {
		return this.total / this.windowSize / 255;
	}

	get overCutoff() {
		return this.total > this.cutoff * this.windowSize;
	}

	private get total() {
		return this.recent.reduce((a, b) => a + b, 0);
	}

	/** Takes one row of features. Returns whether that gave a new answer. */
	hear(row: Int8Array) {
		this.rows.push(...row);
		const answered = this.rows.length >= this.model.stride * row.length;
		if (answered) {
			this.recent.push(Math.min(255, Math.round(this.model.predict(this.rows) * 256)));
			this.recent = this.recent.slice(-this.windowSize);
			this.rows = [];
		}

		if ((this.recent.at(-1) ?? 0) < this.cutoff) {
			this.quietRows = Math.max(0, this.quietRows - 1);
		}

		return answered;
	}

	/** Whether it wakes now. If it does, it won't again for about a second. */
	wakes() {
		if (this.quietRows > 0 || !this.overCutoff) {
			return false;
		}

		this.recent = [];
		this.quietRows = QUIET_ROWS;
		return true;
	}

	reset() {
		this.model.reset();
		this.rows = [];
		this.recent = [];
		this.quietRows = QUIET_ROWS;
	}
}
