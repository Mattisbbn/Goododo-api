#pragma once
#include <stdint.h>
#include <stddef.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef struct SleepSignal SleepSignal;

SleepSignal *sleep_signal_open(const char *folder);
SleepSignal *sleep_signal_open_model(const char *folder, const uint8_t *model, size_t size);
SleepSignal *sleep_signal_open_model_file(const char *folder, const char *path);
int sleep_signal_add(SleepSignal *signal, const int16_t *samples, int count);
char *sleep_signal_live(SleepSignal *signal);
int sleep_signal_finish(SleepSignal *signal, const char *reason);
void sleep_signal_close(SleepSignal *signal);

char *sleep_signal_summary(const char *folder);
char *sleep_signal_timeline(const char *folder);
char *sleep_signal_view(const char *folder, double start, double end, int columns);
char *sleep_signal_inspect(const char *folder, double position);
int sleep_signal_export(const char *folder, const char *destination);
char *sleep_signal_prepare_export(const char *folder);
void sleep_signal_free(char *result);

#ifdef __cplusplus
}
#endif
