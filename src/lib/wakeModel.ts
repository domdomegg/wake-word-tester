import {
	createData, type Graph, type Operation, parseTflite, type Tensor, type TensorData, TYPE_INT8, TYPE_UINT8,
} from './tflite';

type ReadyTensor = Tensor & {data: TensorData};
type Step = () => void;

export const FEATURES_PER_ROW = 40;

const product = (values: number[]) => values.reduce((a, b) => a * b, 1);
const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
const roundAwayFromZero = (value: number) => value < 0 ? -Math.round(-value) : Math.round(value);

/**
 * Multiplies the way TensorFlow Lite does: by a 31-bit fraction and then a power of two, rounding after each.
 * Rounding only once gives slightly different answers from the device.
 */
const createScaler = (multiplier: number) => {
	if (!multiplier) {
		return () => 0;
	}

	let exponent = Math.floor(Math.log2(multiplier)) + 1;
	let fraction = Math.round((multiplier / (2 ** exponent)) * (2 ** 31));
	if (fraction === 2 ** 31) {
		fraction /= 2;
		exponent += 1;
	}

	const up = 2 ** Math.max(0, exponent);
	const down = 2 ** Math.max(0, -exponent);
	const scale = up * (fraction / (2 ** 31));
	return (value: number) => roundAwayFromZero(Math.floor((value * scale) + 0.5) / down);
};

const activationLimits = (activation: number, output: Tensor): [number, number] => [
	activation === 1 || activation === 3 ? Math.max(-128, output.zeroPoint) : -128,
	activation === 3 ? Math.min(127, output.zeroPoint + Math.round(6 / output.scales[0])) : 127,
];

/**
 * Runs a microWakeWord model: a small 8-bit .tflite that takes a few rows of audio features at a time and remembers what came before.
 * Gives exactly the same answers as TensorFlow Lite. It only knows the operations these models use, and throws for any other.
 */
export class WakeModel {
	/** How many rows of features it takes at once. */
	readonly stride: number;
	private readonly steps: Step[][];
	private readonly input: TensorData;
	private readonly output: ReadyTensor;
	private readonly variables = new Map<string, TensorData>();
	private readonly called = new Set<number>();

	constructor(file: Uint8Array) {
		const graphs = parseTflite(file);
		for (const graph of graphs) {
			for (const tensor of graph.tensors) {
				tensor.data ??= createData(tensor.type, product(tensor.shape));
			}
		}

		this.steps = graphs.map((graph) => graph.operations.map((operation) => this.plan(graph, operation)));

		const input = graphs[0]?.tensors[graphs[0].inputs[0]];
		const output = graphs[0]?.tensors[graphs[0].outputs[0]];
		if (graphs[0]?.inputs.length !== 1 || input?.type !== TYPE_INT8 || input.shape.length !== 3 || input.shape[2] !== FEATURES_PER_ROW
			|| !output || product(output.shape) !== 1 || ![TYPE_UINT8, TYPE_INT8].includes(output.type)) {
			throw new Error('Not a wake word model');
		}

		this.stride = input.shape[1]!;
		this.input = input.data!;
		this.output = output as ReadyTensor;

		// Finds any problem now rather than while listening
		this.run(0);
		this.reset();
	}

	/** Forgets everything it has heard. */
	reset() {
		this.variables.clear();
		this.called.clear();
	}

	/** Takes `stride` rows of features, and gives how sure it is, from 0 to 1. */
	predict(features: ArrayLike<number>) {
		this.input.set(features);
		this.run(0);
		return (this.output.data[0] - this.output.zeroPoint) * this.output.scales[0];
	}

	private run(graph: number) {
		for (const step of this.steps[graph]) {
			step();
		}
	}

	private plan(graph: Graph, operation: Operation): Step {
		const tensor = (index: number) => graph.tensors[index] as ReadyTensor;
		const {inputs, outputs, kind} = operation;
		const input = tensor(inputs[0]);
		const output = tensor(outputs[0]);
		const variableName = () => {
			const variable = graph.operations.find((other) => other.kind === 'variable' && other.outputs[0] === inputs[0]);
			return `${variable?.text(0)}/${variable?.text(1)}`;
		};

		switch (kind) {
			case 'variable':
				return () => undefined;

			case 'callOnce': {
				const target = operation.int(0);
				return () => {
					if (!this.called.has(target)) {
						this.called.add(target);
						this.run(target);
					}
				};
			}

			case 'read': {
				const name = variableName();
				return () => {
					const value = this.variables.get(name);
					if (value) {
						output.data.set(value);
					} else {
						output.data.fill(output.zeroPoint);
					}
				};
			}

			case 'assign': {
				const name = variableName();
				const value = tensor(inputs[1]);
				return () => {
					this.variables.set(name, value.data.slice());
				};
			}

			case 'reshape':
				return () => {
					output.data.set(input.data);
				};

			case 'quantize': {
				const scale = createScaler(input.scales[0] / output.scales[0]);
				const [low, high] = output.type === TYPE_UINT8 ? [0, 255] : [-128, 127];
				return () => {
					for (let i = 0; i < output.data.length; i++) {
						output.data[i] = clamp(scale(input.data[i] - input.zeroPoint) + output.zeroPoint, low, high);
					}
				};
			}

			case 'logistic':
				return () => {
					for (let i = 0; i < output.data.length; i++) {
						const probability = 1 / (1 + Math.exp(-(input.data[i] - input.zeroPoint) * input.scales[0]));
						output.data[i] = clamp(roundAwayFromZero(probability / output.scales[0]) + output.zeroPoint, -128, 127);
					}
				};

			case 'concat': {
				const axis = operation.int(0);
				return planBlocks(output, inputs.map((index) => tensor(index)), axis, 'join');
			}

			case 'split':
				return planBlocks(input, outputs.map((index) => tensor(index)), tensor(inputs[2]).data[0], 'split');
			case 'slice':
				return planSlice(operation, input, output, inputs.slice(1).map((index) => tensor(index).data));
			case 'dense':
				return planDense(operation, input, output, tensor(inputs[1]), tensor(inputs[2])?.data);
			case 'conv':
			case 'depthwise':
				return planConvolution(operation, input, output, tensor(inputs[1]), tensor(inputs[2])?.data);
		}
	}
}

/** Joins parts into a whole along an axis, or splits it back into them. */
const planBlocks = (whole: ReadyTensor, parts: ReadyTensor[], givenAxis: number, direction: 'join' | 'split'): Step => {
	const axis = givenAxis < 0 ? givenAxis + whole.shape.length : givenAxis;
	const repeats = product(whole.shape.slice(0, axis));
	const blocks = parts.map((part) => ({part, size: product(part.shape.slice(axis))}));
	return () => {
		let at = 0;
		for (let i = 0; i < repeats; i++) {
			for (const {part, size} of blocks) {
				if (direction === 'join') {
					whole.data.set(part.data.subarray(i * size, (i + 1) * size), at);
				} else {
					part.data.set(whole.data.subarray(at, at + size), i * size);
				}

				at += size;
			}
		}
	};
};

const planSlice = (operation: Operation, input: ReadyTensor, output: ReadyTensor, [begin, end, strides]: TensorData[]): Step => {
	if (operation.int(2) || operation.int(3)) {
		throw new Error('Unsupported slice');
	}

	const masked = (field: number, axis: number) => Math.floor(operation.int(field) / (2 ** axis)) % 2 === 1;

	// Works out where every value comes from once, so each run is a plain copy
	let sources = [0];
	for (const [axis, size] of input.shape.entries()) {
		let from = 0;
		let to = size;
		let stride = 1;
		if (axis < begin.length) {
			const place = (value: number) => clamp(value < 0 ? value + size : value, 0, size);
			stride = strides[axis]!;
			from = masked(0, axis) ? 0 : place(begin[axis]);
			to = masked(1, axis) ? size : place(end[axis]);
			if (masked(4, axis)) {
				to = from + 1;
			}
		}

		if (stride < 1) {
			throw new Error('Unsupported slice');
		}

		const kept: number[] = [];
		for (let i = from; i < to; i += stride) {
			kept.push(i);
		}

		sources = sources.flatMap((source) => kept.map((i) => (source * size) + i));
	}

	if (sources.length !== output.data.length) {
		throw new Error('Unsupported slice');
	}

	return () => {
		for (let i = 0; i < sources.length; i++) {
			output.data[i] = input.data[sources[i]]!;
		}
	};
};

const channelScalers = (input: Tensor, weights: Tensor, output: Tensor, channels: number) => Array.from(
	{length: channels},
	(_, channel) => createScaler((input.scales[0] * weights.scales[weights.scales.length > 1 ? channel : 0]) / output.scales[0]),
);

const planDense = (operation: Operation, input: ReadyTensor, output: ReadyTensor, weights: ReadyTensor, bias?: TensorData): Step => {
	const [units, size] = weights.shape as [number, number];
	const scalers = channelScalers(input, weights, output, units);
	const [low, high] = activationLimits(operation.byte(0), output);
	return () => {
		for (let at = 0; at < output.data.length; at++) {
			const unit = at % units;
			const from = Math.floor(at / units) * size;
			let sum = bias ? bias[unit] : 0;
			for (let i = 0; i < size; i++) {
				sum += (input.data[from + i] - input.zeroPoint) * (weights.data[(unit * size) + i] - weights.zeroPoint);
			}

			output.data[at] = clamp(scalers[unit](sum) + output.zeroPoint, low, high);
		}
	};
};

const planConvolution = (operation: Operation, input: ReadyTensor, output: ReadyTensor, weights: ReadyTensor, bias?: TensorData): Step => {
	const depthwise = operation.kind === 'depthwise';
	const [, height, width, channels] = input.shape as [number, number, number, number];
	const [, outHeight, outWidth, outChannels] = output.shape as [number, number, number, number];
	const [, kernelHeight, kernelWidth, kernelDepth] = weights.shape as [number, number, number, number];
	if (!depthwise && kernelDepth !== channels) {
		throw new Error('Unsupported grouped convolution');
	}

	// Depthwise options have an extra field in the middle
	const shift = depthwise ? 1 : 0;
	const samePadding = operation.byte(0) === 0;
	const strideX = operation.int(1, 1);
	const strideY = operation.int(2, 1);
	const [low, high] = activationLimits(operation.byte(3 + shift), output);
	const dilationX = operation.int(4 + shift, 1);
	const dilationY = operation.int(5 + shift, 1);
	const padding = (size: number, kernel: number, stride: number, dilation: number, out: number) => samePadding
		? Math.floor(Math.max(0, ((out - 1) * stride) + ((kernel - 1) * dilation) + 1 - size) / 2)
		: 0;
	const paddingY = padding(height, kernelHeight, strideY, dilationY, outHeight);
	const paddingX = padding(width, kernelWidth, strideX, dilationX, outWidth);
	const scalers = channelScalers(input, weights, output, outChannels);
	const outputsPerInput = outChannels / channels;
	const {zeroPoint} = input;

	return () => {
		const values = input.data;
		const kernel = weights.data;
		let at = 0;
		/* eslint-disable max-depth */
		for (let outY = 0; outY < outHeight; outY++) {
			for (let outX = 0; outX < outWidth; outX++) {
				for (let channel = 0; channel < outChannels; channel++) {
					let sum = bias ? bias[channel] : 0;
					for (let kernelY = 0; kernelY < kernelHeight; kernelY++) {
						const y = (outY * strideY) + (kernelY * dilationY) - paddingY;
						if (y < 0 || y >= height) {
							continue;
						}

						for (let kernelX = 0; kernelX < kernelWidth; kernelX++) {
							const x = (outX * strideX) + (kernelX * dilationX) - paddingX;
							if (x < 0 || x >= width) {
								continue;
							}

							const from = ((y * width) + x) * channels;
							if (depthwise) {
								sum += (values[from + Math.floor(channel / outputsPerInput)] - zeroPoint) * kernel[(((kernelY * kernelWidth) + kernelX) * outChannels) + channel];
							} else {
								const weightsFrom = ((((channel * kernelHeight) + kernelY) * kernelWidth) + kernelX) * channels;
								for (let i = 0; i < channels; i++) {
									sum += (values[from + i] - zeroPoint) * kernel[weightsFrom + i];
								}
							}
						}
					}

					output.data[at] = clamp(scalers[channel](sum) + output.zeroPoint, low, high);
					at += 1;
				}
			}
		}
		/* eslint-enable max-depth */
	};
};
