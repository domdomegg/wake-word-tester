const TARGET_RATE = 16_000;

/** Turns sound at any sample rate into 16 kHz, carrying on smoothly from one block to the next. */
export const createResampler = (rate: number) => {
	if (rate === TARGET_RATE) {
		return (block: Float32Array) => block;
	}

	const ratio = rate / TARGET_RATE;
	const cutoff = Math.min(1, 1 / ratio) * 0.94;
	const reach = Math.ceil(24 * Math.max(1, ratio));
	let buffer = new Float32Array(reach * 2);
	let bufferStart = -buffer.length;
	let next = 0;

	return (block: Float32Array) => {
		const joined = new Float32Array(buffer.length + block.length);
		joined.set(buffer);
		joined.set(block, buffer.length);
		buffer = joined;

		const output: number[] = [];
		for (; ; next++) {
			const centre = next * ratio;
			const last = Math.floor(centre + reach);
			if (last >= bufferStart + buffer.length) {
				break;
			}

			let sum = 0;
			let weights = 0;
			for (let i = Math.ceil(centre - reach); i <= last; i++) {
				const x = (i - centre) * cutoff;
				const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
				const weight = sinc * (0.5 + (0.5 * Math.cos((Math.PI * (i - centre)) / reach)));
				sum += (buffer[i - bufferStart] ?? 0) * weight;
				weights += weight;
			}

			output.push(sum / weights);
		}

		const keepFrom = Math.floor(next * ratio) - reach - 2;
		if (keepFrom > bufferStart) {
			buffer = buffer.slice(keepFrom - bufferStart);
			bufferStart = keepFrom;
		}

		return Float32Array.from(output);
	};
};
