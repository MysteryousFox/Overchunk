{
  "targets": [{
    "target_name": "cubiomes_addon",
    "sources": [
  "addon.cpp",
  "cubiomes/biomes.c",
  "cubiomes/layers.c",
  "cubiomes/generator.c",
  "cubiomes/noise.c",
  "cubiomes/biomenoise.c",
  "cubiomes/util.c",
  "cubiomes/quadbase.c"
],
    "include_dirs": [
      "cubiomes",
      "<!@(node -p \"require('node-addon-api').include\")"
    ],
    "defines": [
      "NAPI_DISABLE_CPP_EXCEPTIONS"
    ],
    "cflags":    ["-O2", "-std=c99"],
    "cflags_cc": ["-O2"],
    "xcode_settings": {
      "GCC_OPTIMIZATION_LEVEL": "2",
      "OTHER_CFLAGS": ["-std=c99"]
    },
    "msvs_settings": {
  "VCCLCompilerTool": {
    "Optimization": 2
  }
}
  }]
}
