#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;

#[tauri::command]
async fn save_export(format: String, contents: String) -> Result<bool, String> {
    let extension = match format.as_str() {
        "csv" => "csv",
        "json" => "json",
        _ => return Err("Geçersiz dosya türü.".into()),
    };
    let path = rfd::AsyncFileDialog::new()
        .add_filter(extension.to_uppercase(), &[extension])
        .set_file_name(format!("mixora-balance.{extension}"))
        .save_file()
        .await;
    match path {
        Some(file) => file
            .write(contents.as_bytes())
            .await
            .map(|_| true)
            .map_err(|e| e.to_string()),
        None => Ok(false),
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .invoke_handler(tauri::generate_handler![save_export])
        .run(tauri::generate_context!())
        .expect("mixora-balance başlatılamadı");
}
