use std::sync::Mutex;
use std::time::Duration;

use enigo::{Direction, Enigo, Key, Keyboard, Settings};
use serde::Serialize;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, State, WindowEvent,
};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

#[derive(Default)]
struct HudSessionState {
    previous_clipboard: Mutex<Option<String>>,
    previous_hwnd: Mutex<Option<isize>>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct HudCapturePayload {
    text: String,
    has_selection: bool,
}

#[cfg(windows)]
fn capture_foreground_hwnd() -> Option<isize> {
    use windows_sys::Win32::UI::WindowsAndMessaging::GetForegroundWindow;
    let hwnd = unsafe { GetForegroundWindow() };
    if hwnd.is_null() {
        None
    } else {
        Some(hwnd as isize)
    }
}

#[cfg(not(windows))]
fn capture_foreground_hwnd() -> Option<isize> {
    None
}

#[cfg(windows)]
fn restore_foreground_hwnd(hwnd_val: Option<isize>) {
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::UI::WindowsAndMessaging::SetForegroundWindow;
    if let Some(val) = hwnd_val {
        if val != 0 {
            unsafe {
                let _ = SetForegroundWindow(val as HWND);
            }
        }
    }
}

#[cfg(not(windows))]
fn restore_foreground_hwnd(_hwnd_val: Option<isize>) {}

fn simulate_chord(key_char: char) {
    if let Ok(mut enigo) = Enigo::new(&Settings::default()) {
        #[cfg(target_os = "macos")]
        let modifier = Key::Meta;
        #[cfg(not(target_os = "macos"))]
        let modifier = Key::Control;

        let _ = enigo.key(modifier, Direction::Press);
        let _ = enigo.key(Key::Unicode(key_char), Direction::Click);
        let _ = enigo.key(modifier, Direction::Release);
    }
}

fn show_main_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
}

fn trigger_hud_capture(app: AppHandle) {
    std::thread::spawn(move || {
        let state = app.state::<HudSessionState>();
        let hwnd = capture_foreground_hwnd();
        *state.previous_hwnd.lock().unwrap() = hwnd;

        let previous = app.clipboard().read_text().ok();
        *state.previous_clipboard.lock().unwrap() = previous.clone();

        // Write a sentinel so we can detect whether Ctrl+C actually copied new text
        let sentinel = "__STET_CLIPBOARD_SENTINEL__";
        let _ = app.clipboard().write_text(sentinel);

        std::thread::sleep(Duration::from_millis(30));
        simulate_chord('c');
        std::thread::sleep(Duration::from_millis(85));

        let captured = app.clipboard().read_text().unwrap_or_default();
        let has_selection = captured != sentinel && !captured.trim().is_empty();
        let text = if has_selection {
            captured
        } else {
            String::new()
        };

        // Restore previous clipboard immediately so user's clipboard isn't left with sentinel
        if let Some(prev) = previous {
            let _ = app.clipboard().write_text(prev);
        } else {
            let _ = app.clipboard().write_text("");
        }

        if let Some(hud) = app.get_webview_window("hud") {
            let _ = hud.center();
            let _ = hud.show();
            let _ = hud.set_focus();
        }

        let _ = app.emit("stet://hud-capture", HudCapturePayload { text, has_selection });
    });
}

#[tauri::command]
fn replace_in_active_app(app: AppHandle, state: State<'_, HudSessionState>, text: String) {
    let previous = state.previous_clipboard.lock().unwrap().take();
    let hwnd = state.previous_hwnd.lock().unwrap().take();

    let _ = app.clipboard().write_text(text);
    if let Some(hud) = app.get_webview_window("hud") {
        let _ = hud.hide();
    }

    std::thread::spawn(move || {
        restore_foreground_hwnd(hwnd);
        std::thread::sleep(Duration::from_millis(65));
        simulate_chord('v');
        std::thread::sleep(Duration::from_millis(95));

        if let Some(prev) = previous {
            let _ = app.clipboard().write_text(prev);
        }
    });
}

#[tauri::command]
fn dismiss_hud(app: AppHandle, state: State<'_, HudSessionState>) {
    let hwnd = state.previous_hwnd.lock().unwrap().take();
    if let Some(hud) = app.get_webview_window("hud") {
        let _ = hud.hide();
    }
    restore_foreground_hwnd(hwnd);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(HudSessionState::default())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state == ShortcutState::Pressed {
                        let alt_shift_g = Shortcut::new(Some(Modifiers::ALT | Modifiers::SHIFT), Code::KeyG);
                        let ctrl_shift_g = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyG);
                        if shortcut == &alt_shift_g || shortcut == &ctrl_shift_g {
                            trigger_hud_capture(app.clone());
                        }
                    }
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![replace_in_active_app, dismiss_hud])
        .setup(|app| {
            // Register global shortcuts (Alt+Shift+G primary, Ctrl+Shift+G secondary)
            let alt_shift_g = Shortcut::new(Some(Modifiers::ALT | Modifiers::SHIFT), Code::KeyG);
            let _ = app.global_shortcut().register(alt_shift_g);

            // Build System Tray
            let open_item = MenuItem::with_id(app, "open", "Open Writing Studio", true, None::<&str>)?;
            let check_item = MenuItem::with_id(app, "hud", "Check Selection (Alt+Shift+G)", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit Stet", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_item, &check_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("Stet — Local Writing Assistant")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => show_main_window(app),
                    "hud" => trigger_hud_capture(app.clone()),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main_window(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon().cloned() {
                tray_builder = tray_builder.icon(icon);
            }
            tray_builder.build(app)?;

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                // Keep Stet alive in the system tray when closing the main studio or HUD
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Stet");
}
