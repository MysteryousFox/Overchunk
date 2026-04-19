// Предотвращаем открытие консоли на Windows в release сборке
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod cubiomes;

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            commands::scan_seeds,
            commands::get_biome_at,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
