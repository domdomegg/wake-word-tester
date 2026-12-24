/** Reads the parts of a .tflite file (a FlatBuffer) that wake word models use. */

export type TensorData = Float32Array | Int32Array | Uint8Array | Int8Array;

export type Tensor = {
	shape: number[];
	type: number;
	scales: number[];
	zeroPoint: number;
	data: TensorData | null;
};

export type Operation = {
	kind: OperationKind;
	/** Raw numbers from the operation's options table, by field. */
	int: (field: number, fallback?: number) => number;
	byte: (field: number) => number;
	text: (field: number) => string;
	inputs: number[];
	outputs: number[];
};

export type Graph = {
	tensors: Tensor[];
	operations: Operation[];
	inputs: number[];
	outputs: number[];
};

const operationKinds = {
	2: 'concat',
	3: 'conv',
	4: 'depthwise',
	9: 'dense',
	14: 'logistic',
	22: 'reshape',
	45: 'slice',
	102: 'split',
	114: 'quantize',
	129: 'callOnce',
	142: 'variable',
	143: 'read',
	144: 'assign',
} as const;

export type OperationKind = typeof operationKinds[keyof typeof operationKinds];

export const TYPE_UINT8 = 3;
export const TYPE_INT8 = 9;

export const createData = (type: number, source: number | ArrayBuffer): TensorData | null => {
	// The two overloads of each constructor need telling apart
	const create = <T>(Type: {new (length: number): T; new (buffer: ArrayBuffer): T}) => typeof source === 'number' ? new Type(source) : new Type(source);
	switch (type) {
		case 0: return create(Float32Array);
		case 2: return create(Int32Array);
		case TYPE_UINT8: return create(Uint8Array);
		case TYPE_INT8: return create(Int8Array);
		default: return null;
	}
};

export const parseTflite = (file: Uint8Array): Graph[] => {
	const bytes = Uint8Array.from(file);
	if (bytes.length < 8 || String.fromCharCode(...bytes.subarray(4, 8)) !== 'TFL3') {
		throw new Error('Not a .tflite file');
	}

	const view = new DataView(bytes.buffer);
	const uint = (at: number) => view.getUint32(at, true);

	// Where a table's field is, or 0 if it's left out
	const field = (table: number, index: number) => {
		const vtable = table - view.getInt32(table, true);
		const entry = 4 + (2 * index);
		const offset = entry < view.getUint16(vtable, true) ? view.getUint16(vtable + entry, true) : 0;
		return offset && table + offset;
	};

	const follow = (table: number, index: number) => {
		const at = field(table, index);
		return at && at + uint(at);
	};

	const list = <T>(vector: number, read: (at: number) => T): T[] => vector ? Array.from({length: uint(vector)}, (_, i) => read(vector + 4 + (4 * i))) : [];
	const tables = (vector: number) => list(vector, (at) => at + uint(at));
	const ints = (vector: number) => list(vector, (at) => view.getInt32(at, true));
	const int = (table: number, index: number, fallback = 0) => {
		const at = table && field(table, index);
		return at ? view.getInt32(at, true) : fallback;
	};

	const byte = (table: number, index: number) => {
		const at = table && field(table, index);
		return at ? view.getInt8(at) : 0;
	};

	const text = (table: number, index: number) => {
		const at = table && follow(table, index);
		return at ? new TextDecoder().decode(bytes.subarray(at + 4, at + 4 + uint(at))) : '';
	};

	const model = uint(0);
	const codes = tables(follow(model, 1)).map((table) => Math.max(byte(table, 0), int(table, 3)));
	const buffers = tables(follow(model, 4)).map((table) => {
		const at = follow(table, 0);
		return at ? bytes.slice(at + 4, at + 4 + uint(at)) : null;
	});

	return tables(follow(model, 2)).map((graph) => ({
		tensors: tables(follow(graph, 0)).map((table) => {
			const quantization = follow(table, 4);
			const zeroPoints = quantization && follow(quantization, 3);
			const type = byte(table, 1);
			const raw = buffers[int(table, 2)];
			return {
				shape: ints(follow(table, 0)),
				type,
				scales: list(quantization && follow(quantization, 2), (at) => view.getFloat32(at, true)),
				zeroPoint: zeroPoints && uint(zeroPoints) ? Number(view.getBigInt64(zeroPoints + 4, true)) : 0,
				data: raw?.length ? createData(type, raw.buffer) : null,
			};
		}),
		operations: tables(follow(graph, 3)).map((table) => {
			const code = codes[int(table, 0)];
			if (!(code in operationKinds)) {
				throw new Error(`Unsupported operation ${code}`);
			}

			const options = follow(table, 4);
			return {
				kind: operationKinds[code as keyof typeof operationKinds],
				int: (index: number, fallback?: number) => int(options, index, fallback),
				byte: (index: number) => byte(options, index),
				text: (index: number) => text(options, index),
				inputs: ints(follow(table, 1)),
				outputs: ints(follow(table, 2)),
			};
		}),
		inputs: ints(follow(graph, 1)),
		outputs: ints(follow(graph, 2)),
	}));
};
