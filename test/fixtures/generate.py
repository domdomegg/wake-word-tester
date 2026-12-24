"""Remakes the fixtures: made-up features (no recordings), and TensorFlow Lite's own answers for them.

Needs numpy and tensorflow. Run from the root of the repo.
"""
import glob
import json
import os

import numpy as np
import tensorflow as tf

random = np.random.default_rng(1)
sections = []
for _ in range(40):
    rows = 30
    if random.random() < 0.3:
        section = random.integers(-128, 128, (rows, 40))
    else:
        # Smooth hills that drift, a bit like speech
        times, bands = np.arange(rows)[:, None], np.arange(40)[None, :]
        section = np.full((rows, 40), random.uniform(-128, 0))
        for _ in range(random.integers(1, 6)):
            centre = random.uniform(0, 40) + times * random.uniform(-0.6, 0.6)
            section += random.uniform(40, 220) * np.exp(-(((bands - centre) / random.uniform(1, 6)) ** 2))
        section += random.normal(0, 8, section.shape)
    sections.append(np.clip(section, -128, 127))
features = np.concatenate(sections).round().astype(np.int8)
features.tofile('test/fixtures/features.bin')

answers = {}
for path in sorted(glob.glob('public/models/*.tflite')):
    interpreter = tf.lite.Interpreter(path, experimental_op_resolver_type=tf.lite.experimental.OpResolverType.BUILTIN_REF)
    interpreter.allocate_tensors()
    input_, output = interpreter.get_input_details()[0], interpreter.get_output_details()[0]
    stride = input_['shape'][1]
    answers[os.path.basename(path)] = []
    for start in range(0, len(features) - stride + 1, stride):
        interpreter.set_tensor(input_['index'], features[start:start + stride][None])
        interpreter.invoke()
        answers[os.path.basename(path)].append(int(interpreter.get_tensor(output['index']).flat[0]))
    print(path, len(answers[os.path.basename(path)]), 'different answers', len(set(answers[os.path.basename(path)])), 'biggest', max(answers[os.path.basename(path)]))
with open('test/fixtures/answers.json', 'w') as file:
    json.dump(answers, file)
    file.write('\n')
