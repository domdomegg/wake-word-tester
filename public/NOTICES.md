# Other people's work in this app

This app isn't made or endorsed by Home Assistant or Nabu Casa.

Apache-2.0 (full text in [LICENSE-APACHE-2.0.txt](LICENSE-APACHE-2.0.txt)):

- `models/okay_nabu_20241226.3.tflite` by Kevin Ahrendt, from https://github.com/kahrendt/microWakeWord
- `models/domdomegg_nabu.tflite`, fine-tuned from the model above, from https://github.com/domdomegg/domdomegg-nabu
- The other models in `models/`, by Kevin Ahrendt and ESPHome, from https://github.com/esphome/micro-wake-word-models
- The TensorFlow Lite Micro audio frontend in `features.wasm`, as packaged in pymicro-features 2.0.2, from https://github.com/rhasspy/pymicro-features (compiled unchanged)
- Roboto by Google (`roboto-400.woff2` and `roboto-500.woff2`), cut down to Latin characters, from https://github.com/googlefonts/roboto
- Icons from Material Design Icons (`src/components/Icon.tsx`), from https://github.com/Templarian/MaterialDesign-JS

BSD-3-Clause:

- Kiss FFT, also in `features.wasm`, from https://github.com/mborgerding/kissfft

Copyright (c) 2003-2010 Mark Borgerding. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived from
   this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
