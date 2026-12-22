use std::sync::Arc;
pub mod commands;
pub mod services;

pub fn run() {
    let process_manager = Arc::new(services::process_manager::ProcessManager::new());
    let playit_manager = Arc::new(commands::network::PlayitManager::new());

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(process_manager)
        .manage(playit_manager)
        .invoke_handler(tauri::generate_handler![
            commands::system::get_system_ram_info,
            commands::system::open_appdata_directory,
            commands::system::get_installed_runtimes,
            commands::system::install_specific_runtime,
            commands::system::get_storage_usage,
            commands::system::clean_temporary_cache,
            commands::system::uninstall_application,
            commands::versions::fetch_mojang_manifest,
            commands::versions::fetch_papermc_versions,
            commands::versions::fetch_fabric_versions,
            commands::versions::fetch_forge_versions,
            commands::versions::fetch_mohist_versions,
            commands::process::start_server,
            commands::process::send_server_command,
            commands::process::stop_server,
            commands::process::stop_server_and_wait,
            commands::process::kill_server,
            commands::process::ensure_java_runtime,
            commands::process::install_server,
            commands::process::reinstall_server,
            commands::persistence::load_server_profiles,
            commands::persistence::save_server_profile,
            commands::persistence::rename_server_profile,
            commands::persistence::delete_server_profile,
            commands::files::read_server_directory,
            commands::files::read_file_content,
            commands::files::write_file_content,
            commands::files::read_server_properties,
            commands::files::write_server_properties,
            commands::metrics::query_server_metrics,
            commands::network::get_local_ip_address,
            commands::network::get_playit_status,
            commands::network::start_playit_tunnel,
            commands::network::control_installed_playit,
            commands::network::create_playit_minecraft_tunnel,
            commands::network::stop_playit_tunnel,
            commands::network::reset_playit_tunnel,
            commands::network::open_external_url,
            commands::plugins::search_modrinth,
            commands::plugins::search_curseforge,
            commands::plugins::install_curseforge_addon,
            commands::plugins::import_addon_file,
            commands::plugins::install_modrinth_addon,
            commands::plugins::list_installed_addons,
            commands::plugins::toggle_addon,
            commands::plugins::delete_addon,
            commands::players::get_player_lists,
            commands::players::get_all_players,
            commands::players::get_player_detailed_profile,
            commands::players::execute_player_action,
            commands::worlds::list_worlds,
            commands::worlds::set_active_world,
            commands::worlds::set_world_flags,
            commands::worlds::create_new_world,
            commands::worlds::delete_world,
            commands::worlds::reset_dimension,
            commands::worlds::export_dimension_zip,
            commands::worlds::delete_dimension,
            commands::worlds::export_world_zip,
            commands::worlds::validate_world_archive,
            commands::worlds::import_world_archive,
            commands::worlds::validate_world_folder,
            commands::worlds::import_world_from_folder,
            commands::worlds::restore_previous_world,
            commands::worlds::open_world_in_explorer,
            commands::worlds::pick_file_dialog,
            commands::worlds::pick_folder_dialog,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

