import {expect, test, vi} from 'vitest';
import {Detector} from '../src/lib/detector';

// Answers with whatever's in the first feature, so a test can choose how sure it is
vi.mock('../src/lib/wakeModel', () => ({
	WakeModel: class {
		stride = 3;
		predict = (rows: number[]) => rows[0] / 100;
		reset = () => undefined;
	},
}));

const hear = (detector: Detector, percent: number, rows: number) => {
	let wakes = 0;
	for (let i = 0; i < rows; i++) {
		if (detector.hear(new Int8Array(40).fill(percent)) && detector.wakes()) {
			wakes += 1;
		}
	}

	return wakes;
};

test('wakes once when the average goes over the cut-off', () => {
	const detector = new Detector(new Uint8Array(), 0.8, 5);
	expect(hear(detector, 0, 120)).toBe(0);
	expect(hear(detector, 100, 12)).toBe(0);
	expect(hear(detector, 100, 60)).toBe(1);
});

test('needs a second of quiet before it can wake again', () => {
	const detector = new Detector(new Uint8Array(), 0.8, 5);
	hear(detector, 0, 120);
	expect(hear(detector, 100, 30)).toBe(1);
	hear(detector, 0, 50);
	expect(hear(detector, 100, 30)).toBe(0);
	hear(detector, 0, 120);
	expect(hear(detector, 100, 30)).toBe(1);
});

test('doesn\'t wake below the cut-off, or straight after a reset', () => {
	const detector = new Detector(new Uint8Array(), 0.8, 5);
	expect(hear(detector, 70, 300)).toBe(0);
	expect(detector.level).toBeCloseTo(0.7, 1);
	detector.reset();
	expect(detector.level).toBe(0);
	expect(hear(detector, 100, 60)).toBe(0);
});
