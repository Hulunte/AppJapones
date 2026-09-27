#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;

const DESKTOP_CACHE_CLEANUP: &str = r#"
  const cleanupKey = 'app-japones:desktop-cache-cleanup:v1';

  try {
    if (window.localStorage.getItem(cleanupKey) !== 'done') {
      const cleanupTasks = [];

      if ('serviceWorker' in navigator) {
        cleanupTasks.push(
          navigator.serviceWorker.getRegistrations()
            .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
        );
      }

      if ('caches' in window) {
        cleanupTasks.push(
          window.caches.keys()
            .then((cacheNames) => Promise.all(cacheNames.map((cacheName) => window.caches.delete(cacheName))))
        );
      }

      Promise.allSettled(cleanupTasks).then(() => {
        window.localStorage.setItem(cleanupKey, 'done');
        window.location.reload();
      });
    }
  } catch (error) {
    console.error('[desktop-cache-cleanup]', error);
  }
"#;

fn main() {
    tauri::Builder::default()
        .plugin(
            tauri::plugin::Builder::<tauri::Wry>::new("desktop-cache-cleanup")
                .js_init_script(DESKTOP_CACHE_CLEANUP)
                .build(),
        )
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .run(tauri::generate_context!())
        .expect("error al ejecutar la aplicación Tauri");
}
