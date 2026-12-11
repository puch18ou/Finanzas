// Punto de entrada del binario nativo.
// La logica vive en TypeScript; aqui solo registramos plugins.

mod external_backup;
mod sync_client;
mod sync_server;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        // Plugin SQL: expone SQLite a JavaScript.
        // En el frontend hacemos `import Database from '@tauri-apps/plugin-sql'`.
        // PRUEBA cifrado: sin tauri-plugin-sql (choca al enlazar con libsql).
        // .plugin(tauri_plugin_sql::Builder::default().build())
        // Plugin HTTP: permite hacer fetch a APIs externas (cotizaciones) y,
        // en el movil, llamar al mini-servidor de sync del PC.
        .plugin(tauri_plugin_http::init())
        // Plugin opener: abrir URLs en el navegador (descarga del APK en el
        // auto-update asistido de movil).
        .plugin(tauri_plugin_opener::init())
        // Plugin FS: copias de seguridad automaticas en la carpeta de datos.
        .plugin(tauri_plugin_fs::init())
        // Plugin dialog: selector de carpeta para la copia de seguridad externa.
        .plugin(tauri_plugin_dialog::init());

    // Auto-update SOLO en escritorio (el updater de Tauri no soporta movil).
    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init());

    builder
        // PRUEBA cifrado: el plugin libsql guarda las bases relativas a
        // base_path; sin el, usa el directorio actual (en Android "/", no
        // escribible). Lo registramos en setup con la carpeta de config de la
        // app, la misma que usa tauri-plugin-sql.
        .setup(|app| {
            use tauri::Manager;
            let dir = app.path().app_config_dir()?;
            std::fs::create_dir_all(&dir)?;
            app.handle().plugin(tauri_plugin_libsql::init_with_config(
                tauri_plugin_libsql::Config {
                    base_path: Some(dir),
                    encryption: None,
                },
            ))?;
            Ok(())
        })
        // Estado del mini-servidor de sincronizacion (Fase 2, Lote I). El PC
        // hace de host; ver sync_server.rs.
        .manage(sync_server::SyncServerState::default())
        .invoke_handler(tauri::generate_handler![
            sync_server::sync_server_start,
            sync_server::sync_server_stop,
            sync_server::sync_server_status,
            sync_server::sync_respond,
            sync_client::lan_http_post,
            external_backup::external_backup_write,
            external_backup::external_backup_latest,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
