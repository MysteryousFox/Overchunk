// cubiomes.rs — FFI биндинги к cubiomes
// Объявляем только те функции которые реально используем.
#![allow(non_upper_case_globals, non_camel_case_types, dead_code)]

// Версии Minecraft (числовые значения из biomes.h)
pub const MC_1_12_2: i32 = 12;
pub const MC_1_13_2: i32 = 13;
pub const MC_1_14_4: i32 = 14;
pub const MC_1_15_2: i32 = 15;
pub const MC_1_16_1: i32 = 16;
pub const MC_1_16_5: i32 = 17;
pub const MC_1_17_1: i32 = 18;
pub const MC_1_18_2: i32 = 19;
pub const MC_1_19_2: i32 = 20;
pub const MC_1_19_4: i32 = 21;
pub const MC_1_20_6: i32 = 22;
pub const MC_1_21_1: i32 = 23;
pub const MC_1_21_3: i32 = 24;
pub const MC_1_21_WD: i32 = 25; // 1.21.4+

pub const DIM_OVERWORLD: i32 = 0;

// Непрозрачные структуры — нам достаточно знать их размер
// Generator в cubiomes занимает значительный объём памяти,
// поэтому используем выровненный массив байт нужного размера.
// Размер взят из sizeof(Generator) в cubiomes (≈ 2 МБ).
// Используем Box чтобы не класть на стек.
#[repr(C)]
pub struct Generator {
    _data: [u8; 2_097_152], // 2 МБ — с запасом
}

extern "C" {
    pub fn setupGenerator(g: *mut Generator, mc_version: i32, flags: u32);
    pub fn applySeed(g: *mut Generator, dim: i32, seed: u64);
    pub fn getBiomeAt(g: *const Generator, scale: i32, x: i32, y: i32, z: i32) -> i32;
}

/// Безопасная обёртка: создаём генератор на куче, применяем сид, возвращаем биом
pub fn get_biome_at(seed: i64, x: i32, y: i32, z: i32, mc_version: i32) -> i32 {
    unsafe {
        // Аллоцируем генератор на куче (слишком большой для стека)
        let mut g: Box<Generator> = Box::new_zeroed().assume_init();
        setupGenerator(g.as_mut(), mc_version, 0);
        applySeed(g.as_mut(), DIM_OVERWORLD, seed as u64);
        getBiomeAt(g.as_ref(), 1, x, y, z)
    }
}

/// Выбор Y в зависимости от версии:
/// 1.18+ (mc_version >= 19) — новый генератор, y=64
/// Старые — y=63
pub fn spawn_y(mc_version: i32) -> i32 {
    if mc_version >= MC_1_18_2 { 64 } else { 63 }
}
