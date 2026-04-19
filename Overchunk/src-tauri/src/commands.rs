use rand::Rng;
use serde::Serialize;
use tauri::ipc::Channel;

use crate::cubiomes;

const SPAWN_OFFSETS: [(i32, i32); 9] = [
    (0, 0),
    (112, 0), (-112, 0),
    (0, 112), (0, -112),
    (80, 80), (-80, 80),
    (80, -80), (-80, -80),
];

fn check_seed_radius(seed: i64, biome_id: i32, mc_version: i32) -> bool {
    let y = cubiomes::spawn_y(mc_version);
    for (dx, dz) in SPAWN_OFFSETS {
        if cubiomes::get_biome_at(seed, dx, y, dz, mc_version) == biome_id {
            return true;
        }
    }
    false
}

#[derive(Serialize, Clone)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum ScanEvent {
    Found    { seed: String },
    Progress { checked: u32, total: u32 },
    Done     { checked: u32, found: u32, time_ms: u64 },
}

#[tauri::command]
pub fn scan_seeds(
    biome_id: i32,
    mc_version: i32,
    count: u32,
    on_event: Channel<ScanEvent>,
) -> Result<(), String> {
    let limit = count.clamp(100, 100_000);
    let mut rng = rand::thread_rng();
    let started = std::time::Instant::now();
    let mut found = 0u32;
    const PROGRESS_EVERY: u32 = 500;

    for i in 0..limit {
        let seed = rng.gen_range(i32::MIN..=i32::MAX) as i64;

        if check_seed_radius(seed, biome_id, mc_version) {
            found += 1;
            on_event.send(ScanEvent::Found {
                seed: seed.to_string(),
            }).map_err(|e| e.to_string())?;
        }

        if (i + 1) % PROGRESS_EVERY == 0 {
            on_event.send(ScanEvent::Progress {
                checked: i + 1,
                total: limit,
            }).map_err(|e| e.to_string())?;
        }
    }

    on_event.send(ScanEvent::Done {
        checked: limit,
        found,
        time_ms: started.elapsed().as_millis() as u64,
    }).map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub fn get_biome_at(seed: String, x: i32, y: i32, z: i32, mc_version: i32) -> i32 {
    let s: i64 = seed.parse().unwrap_or(0);
    cubiomes::get_biome_at(s, x, y, z, mc_version)
}