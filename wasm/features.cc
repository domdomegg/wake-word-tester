// The Voice PE's audio front end (TFLite Micro microfrontend, as packaged in pymicro_features 2.0.2), exposed to JavaScript.
// Settings copied from pymicro_features/src/micro_features.cpp.
#include <stdlib.h>
extern "C" {
#include "tensorflow/lite/experimental/microfrontend/lib/frontend.h"
#include "tensorflow/lite/experimental/microfrontend/lib/frontend_util.h"
#define EXPORT(n) __attribute__((export_name(#n)))
static FrontendConfig cfg;
EXPORT(open) FrontendState *open_() {
  cfg.window.size_ms = 30; cfg.window.step_size_ms = 10; cfg.filterbank.num_channels = 40; cfg.filterbank.lower_band_limit = 125; cfg.filterbank.upper_band_limit = 7500;
  cfg.noise_reduction.smoothing_bits = 10; cfg.noise_reduction.even_smoothing = 0.025f; cfg.noise_reduction.odd_smoothing = 0.06f; cfg.noise_reduction.min_signal_remaining = 0.05f;
  cfg.pcan_gain_control.enable_pcan = 1; cfg.pcan_gain_control.strength = 0.95f; cfg.pcan_gain_control.offset = 80; cfg.pcan_gain_control.gain_bits = 21; cfg.log_scale.enable_log = 1; cfg.log_scale.scale_shift = 6;
  FrontendState *s = (FrontendState *)malloc(sizeof(FrontendState)); FrontendPopulateState(&cfg, s, 16000); return s; }
EXPORT(close) void close_(FrontendState *s) { FrontendFreeStateContents(s); free(s); }
EXPORT(buffer) void *buffer(int n) { return malloc(n); } EXPORT(drop) void drop(void *p) { free(p); }
// 16-bit samples in, rows of 40 uint16 out (x 0.0390625 = the values the model is trained on). Feed multiples of 160. Returns the row count.
EXPORT(run) int run(FrontendState *s, const int16_t *x, int n, uint16_t *out) { int rows = 0; for (int i = 0; i + 160 <= n; i += 160) { size_t r; FrontendOutput o = FrontendProcessSamples(s, x + i, 160, &r); if (o.size) { for (size_t j = 0; j < 40; j++) out[rows * 40 + j] = o.values[j]; rows++; } } return rows; }
}
