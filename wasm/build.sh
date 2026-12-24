#!/bin/sh
# Rebuild ../public/features.wasm. Needs uv (downloads the Zig C compiler) and curl.
set -e; cd "$(dirname "$0")"; ZIG="uvx --from ziglang==0.15.2 python -m ziglang"
S=$(mktemp -d); curl -sL https://files.pythonhosted.org/packages/39/46/328092b4df890385594cf3d3e6015da72d77f63c58d3057276ac2353e891/pymicro_features-2.0.2.tar.gz | tar xz -C "$S" --strip-components=1
L=$S/tensorflow/lite/experimental/microfrontend/lib
$ZIG c++ -target wasm32-wasi -mexec-model=reactor -O2 -DFIXED_POINT=16 -fno-exceptions -fno-rtti -s -I"$S" -I"$S/kissfft" -o ../public/features.wasm features.cc $L/kiss_fft_int16.cc $L/fft.cc $L/fft_util.cc $L/filterbank.cc $L/filterbank_util.cc $L/frontend.cc $L/frontend_util.cc $L/log_lut.cc $L/log_scale.cc $L/log_scale_util.cc $L/noise_reduction.cc $L/noise_reduction_util.cc $L/pcan_gain_control.cc $L/pcan_gain_control_util.cc $L/window.cc $L/window_util.cc "$S/kissfft/kiss_fft.cc" "$S/kissfft/tools/kiss_fftr.cc"
rm -rf "$S"; ls -l ../public/features.wasm
