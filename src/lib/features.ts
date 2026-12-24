import {FEATURES_PER_ROW} from './wakeModel';

type Exports = {
	memory: WebAssembly.Memory;
	_initialize?: () => void;
	open: () => number;
	close: (state: number) => void;
	buffer: (bytes: number) => number;
	drop: (pointer: number) => void;
	run: (state: number, samples: number, count: number, output: number) => number;
};

const SAMPLES_PER_ROW = 160;

/** Turns 16 kHz sound into the features the models take, with the same code as the Voice PE (see /wasm). */
export class FeatureStream {
	static async create(wasm: BufferSource) {
		const module = await WebAssembly.compile(wasm);
		const imports: Record<string, Record<string, () => number>> = {};
		for (const {module: from, name} of WebAssembly.Module.imports(module)) {
			(imports[from] ??= {})[name] = () => 0;
		}

		const instance = await WebAssembly.instantiate(module, imports);
		const exports = instance.exports as unknown as Exports;
		exports._initialize?.();
		return new FeatureStream(exports);
	}

	private state: number;
	private leftover = new Int16Array(0);

	private constructor(private readonly wasm: Exports) {
		this.state = wasm.open();
	}

	reset() {
		this.wasm.close(this.state);
		this.state = this.wasm.open();
		this.leftover = new Int16Array(0);
	}

	/** Takes samples from -1 to 1, and gives a row of features for every 10 ms. */
	push(samples: Float32Array): Int8Array[] {
		const all = new Int16Array(this.leftover.length + samples.length);
		all.set(this.leftover);
		for (const [i, sample] of samples.entries()) {
			all[this.leftover.length + i] = Math.min(Math.max(sample * 32768, -32768), 32767);
		}

		const count = all.length - (all.length % SAMPLES_PER_ROW);
		this.leftover = all.slice(count);
		if (!count) {
			return [];
		}

		const input = this.wasm.buffer(count * 2);
		const output = this.wasm.buffer(((count / SAMPLES_PER_ROW) + 1) * FEATURES_PER_ROW * 2);
		new Int16Array(this.wasm.memory.buffer, input, count).set(all.subarray(0, count));
		const rowCount = this.wasm.run(this.state, input, count, output);
		const values = new Uint16Array(this.wasm.memory.buffer, output, rowCount * FEATURES_PER_ROW);

		// The same whole-number sum as ESPHome's micro_wake_word
		const rows = Array.from({length: rowCount}, (_, row) => Int8Array.from(
			values.subarray(row * FEATURES_PER_ROW, (row + 1) * FEATURES_PER_ROW),
			(value) => Math.min(127, Math.floor(((value * 256) + 333) / 666) - 128),
		));
		this.wasm.drop(input);
		this.wasm.drop(output);
		return rows;
	}
}
