fn main() {
    tauri_build::build();

    // Компилируем cubiomes напрямую в бинарник
    cc::Build::new()
        .files([
            "../cubiomes/biomes.c",
            "../cubiomes/layers.c",
            "../cubiomes/generator.c",
            "../cubiomes/noise.c",
            "../cubiomes/biomenoise.c",
            "../cubiomes/util.c",
            "../cubiomes/quadbase.c",
        ])
        .include("../cubiomes")
        .opt_level(2)
        .compile("cubiomes");

    println!("cargo:rerun-if-changed=../cubiomes");
}
