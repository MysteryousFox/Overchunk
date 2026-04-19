/*
 * addon.cpp — Overchunk Native Addon
 *
 * checkSeed(seed, biomeId, mcVersion) → boolean
 * getBiomeAt(seed, x, y, z, mcVersion) → number
 *
 * mcVersion — числовой ID из enum MCVersion в cubiomes/biomes.h
 */

#include <napi.h>
#include <cstdlib>
#include <cerrno>

extern "C" {
  #include "biomes.h"
  #include "generator.h"
  #include "util.h"
}

static int64_t parseSeed(const std::string& s) {
  errno = 0;
  return (int64_t)strtoll(s.c_str(), nullptr, 10);
}

// 1.18+ (MC_1_18_2 = 19) использует новый генератор — биом берём на y=64
// Для более старых — y=63
static int spawnY(int version) {
  return (version >= MC_1_18) ? 64 : 63;
}

/*
 * checkSeed(seed: string, biomeId: number, mcVersion: number) → boolean
 */
Napi::Value CheckSeed(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();

  if (info.Length() < 3 || !info[0].IsString() || !info[1].IsNumber() || !info[2].IsNumber()) {
    Napi::TypeError::New(env, "checkSeed(seed: string, biomeId: number, mcVersion: number)")
      .ThrowAsJavaScriptException();
    return env.Null();
  }

  int64_t seed     = parseSeed(info[0].As<Napi::String>().Utf8Value());
  int     targetId = info[1].As<Napi::Number>().Int32Value();
  int     version  = info[2].As<Napi::Number>().Int32Value();

  Generator g;
  setupGenerator(&g, version, 0);
  applySeed(&g, DIM_OVERWORLD, (uint64_t)seed);

  int biome = getBiomeAt(&g, 1, 0, spawnY(version), 0);
  return Napi::Boolean::New(env, biome == targetId);
}

/*
 * getBiomeAt(seed: string, x, y, z: number, mcVersion: number) → number
 */
Napi::Value GetBiomeAt(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();

  if (info.Length() < 5) {
    Napi::TypeError::New(env, "getBiomeAt(seed, x, y, z, mcVersion)")
      .ThrowAsJavaScriptException();
    return env.Null();
  }

  int64_t seed = parseSeed(info[0].As<Napi::String>().Utf8Value());
  int x        = info[1].As<Napi::Number>().Int32Value();
  int y        = info[2].As<Napi::Number>().Int32Value();
  int z        = info[3].As<Napi::Number>().Int32Value();
  int version  = info[4].As<Napi::Number>().Int32Value();

  Generator g;
  setupGenerator(&g, version, 0);
  applySeed(&g, DIM_OVERWORLD, (uint64_t)seed);

  return Napi::Number::New(env, getBiomeAt(&g, 1, x, y, z));
}

Napi::Object Init(Napi::Env env, Napi::Object exports) {
  exports.Set("checkSeed",  Napi::Function::New(env, CheckSeed));
  exports.Set("getBiomeAt", Napi::Function::New(env, GetBiomeAt));
  return exports;
}

NODE_API_MODULE(cubiomes_addon, Init)