/// `.perf` recebido por duplo clique: primeiro argumento do processo, se terminar em `.perf`.
#[tauri::command]
fn arquivo_inicial() -> Option<String> {
    std::env::args()
        .nth(1)
        .filter(|a| a.to_lowercase().ends_with(".perf"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![arquivo_inicial])
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}
