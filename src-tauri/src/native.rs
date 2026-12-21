// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Ce que la page ne peut pas faire seule : suivre la souris hors de la fenetre pendant un glisser,
//! et savoir si le jeu est au premier plan. Rien n'est lu dans le jeu : seulement le nom du programme actif.

/// Le compagnon doit-il etre visible ? `foreground` : nom du programme au premier plan (sans dossier).
/// `in_game` : un personnage est en jeu. A l'ecran de connexion ou de creation, le compagnon n'affiche rien.
pub fn should_show(game_only: bool, foreground: Option<&str>, is_self: bool, in_game: bool) -> bool {
    if !in_game && (game_only || foreground.is_some_and(is_game)) {
        return false;
    }
    if !game_only || is_self {
        return true;
    }
    foreground.is_some_and(is_game)
}

/// Une fenetre de ce programme au premier plan compte-t-elle comme « le joueur regarde le compagnon » ?
/// Non pour une fenetre cachee ni pour un menu contextuel (classe Windows « #32768 ») : ceux de l'icone de la barre des taches.
pub fn own_window_counts(visible: bool, class: &str) -> bool {
    visible && class != "#32768"
}

/// Le jeu est-il lance ? (liste des programmes ouverts, par leur nom seulement)
#[cfg(windows)]
pub fn game_running() -> bool {
    #[repr(C)]
    struct Entry {
        size: u32,
        usage: u32,
        pid: u32,
        heap: usize,
        module: u32,
        threads: u32,
        parent: u32,
        priority: i32,
        flags: u32,
        exe: [u16; 260],
    }
    #[link(name = "kernel32")]
    extern "system" {
        fn CreateToolhelp32Snapshot(flags: u32, pid: u32) -> isize;
        fn Process32FirstW(snapshot: isize, entry: *mut Entry) -> i32;
        fn Process32NextW(snapshot: isize, entry: *mut Entry) -> i32;
    }
    // SAFETY: `entry` est une variable locale dont `size` annonce la taille exacte ; le handle est referme.
    unsafe {
        let list = CreateToolhelp32Snapshot(0x2, 0);
        if list == -1 {
            return false;
        }
        let mut entry: Entry = std::mem::zeroed();
        entry.size = std::mem::size_of::<Entry>() as u32;
        let mut more = Process32FirstW(list, &mut entry) != 0;
        let mut found = false;
        while more && !found {
            let end = entry.exe.iter().position(|c| *c == 0).unwrap_or(entry.exe.len());
            found = is_game(&String::from_utf16_lossy(&entry.exe[..end]));
            more = Process32NextW(list, &mut entry) != 0;
        }
        sys::CloseHandle(list as *mut std::ffi::c_void);
        found
    }
}
#[cfg(not(windows))]
pub fn game_running() -> bool {
    false
}

/// `PathOfExileSteam.exe`, `PathOfExile.exe`, `PathOfExile_x64.exe`…
pub fn is_game(exe: &str) -> bool {
    let name = exe.rsplit(['\\', '/']).next().unwrap_or(exe).to_ascii_lowercase();
    name.starts_with("pathofexile") && name.ends_with(".exe")
}

#[cfg(windows)]
mod sys {
    use std::ffi::c_void;

    #[repr(C)]
    pub struct Point {
        pub x: i32,
        pub y: i32,
    }

    #[link(name = "user32")]
    extern "system" {
        pub fn GetCursorPos(point: *mut Point) -> i32;
        pub fn GetAsyncKeyState(key: i32) -> i16;
        pub fn GetForegroundWindow() -> *mut c_void;
        pub fn SetForegroundWindow(window: *mut c_void) -> i32;
        pub fn IsWindow(window: *mut c_void) -> i32;
        pub fn IsIconic(window: *mut c_void) -> i32;
        pub fn GetWindowThreadProcessId(window: *mut c_void, pid: *mut u32) -> u32;
        pub fn GetWindowLongPtrW(window: *mut c_void, index: i32) -> isize;
        pub fn SetWindowLongPtrW(window: *mut c_void, index: i32, value: isize) -> isize;
        pub fn GetWindowRect(window: *mut c_void, rect: *mut [i32; 4]) -> i32;
        pub fn IsWindowVisible(window: *mut c_void) -> i32;
        pub fn GetClassNameW(window: *mut c_void, name: *mut u16, size: i32) -> i32;
    }

    #[link(name = "kernel32")]
    extern "system" {
        pub fn OpenProcess(access: u32, inherit: i32, pid: u32) -> *mut c_void;
        pub fn QueryFullProcessImageNameW(process: *mut c_void, flags: u32, name: *mut u16, size: *mut u32) -> i32;
        pub fn CloseHandle(handle: *mut c_void) -> i32;
    }

    #[link(name = "shell32")]
    extern "system" {
        pub fn SHQueryUserNotificationState(state: *mut i32) -> i32;
    }
}

/// Retire une fenetre de la liste Alt+Tab (fenetre « outil ») : le compagnon n'est pas une application a laquelle on bascule.
#[cfg(windows)]
pub fn hide_from_switcher(hwnd: *mut std::ffi::c_void) {
    const GWL_EXSTYLE: i32 = -20;
    const WS_EX_TOOLWINDOW: isize = 0x80;
    const WS_EX_APPWINDOW: isize = 0x40000;
    // SAFETY: `hwnd` vient d'une fenetre vivante de ce programme ; les deux appels ne font que lire puis ecrire son style.
    unsafe {
        let style = sys::GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        sys::SetWindowLongPtrW(hwnd, GWL_EXSTYLE, (style | WS_EX_TOOLWINDOW) & !WS_EX_APPWINDOW);
    }
}
#[cfg(not(windows))]
pub fn hide_from_switcher(_hwnd: *mut std::ffi::c_void) {}

/// La souris traverse-t-elle cette fenetre ? Le style est relu a chaque fois : montrer la fenetre peut le remettre a zero.
#[cfg(windows)]
pub fn click_through(window: usize, on: bool) {
    const GWL_EXSTYLE: i32 = -20;
    const WS_EX_TRANSPARENT: isize = 0x20;
    const WS_EX_LAYERED: isize = 0x80000;
    let hwnd = window as *mut std::ffi::c_void;
    // SAFETY: la fenetre est verifiee d'abord ; les appels ne font que lire puis ecrire son style.
    unsafe {
        if sys::IsWindow(hwnd) == 0 {
            return;
        }
        let style = sys::GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        let wanted = if on { style | WS_EX_TRANSPARENT | WS_EX_LAYERED } else { style & !(WS_EX_TRANSPARENT | WS_EX_LAYERED) };
        if wanted != style {
            sys::SetWindowLongPtrW(hwnd, GWL_EXSTYLE, wanted);
        }
    }
}
#[cfg(not(windows))]
pub fn click_through(_window: usize, _on: bool) {}

/// Ce qu'une fenetre occupe a l'ecran, en pixels reels.
#[cfg(windows)]
pub fn window_rect(window: usize) -> Option<crate::geometry::Rect> {
    let mut r = [0i32; 4];
    // SAFETY: `r` a la forme d'un RECT (gauche, haut, droite, bas) ; une fenetre disparue fait seulement echouer l'appel.
    let ok = unsafe { sys::GetWindowRect(window as *mut std::ffi::c_void, &mut r) } != 0;
    ok.then(|| crate::geometry::Rect { x: r[0], y: r[1], w: (r[2] - r[0]).max(0) as u32, h: (r[3] - r[1]).max(0) as u32 })
}
#[cfg(not(windows))]
pub fn window_rect(_window: usize) -> Option<crate::geometry::Rect> {
    None
}

/// Position de la souris a l'ecran, en pixels reels.
#[cfg(windows)]
pub fn cursor() -> Option<(i32, i32)> {
    let mut p = sys::Point { x: 0, y: 0 };
    // SAFETY: `p` est une structure valide que la fonction remplit.
    (unsafe { sys::GetCursorPos(&mut p) } != 0).then_some((p.x, p.y))
}

/// Cette touche est-elle enfoncee en ce moment ? L'etat seul : aucune saisie n'est lue ni gardee.
#[cfg(windows)]
pub fn key_down(vk: i32) -> bool {
    // SAFETY: appel sans pointeur.
    (unsafe { sys::GetAsyncKeyState(vk) } as u16 & 0x8000) != 0
}
#[cfg(not(windows))]
pub fn key_down(_vk: i32) -> bool {
    false
}

/// Le bouton gauche est-il enfonce en ce moment ?
#[cfg(windows)]
pub fn left_button_down() -> bool {
    const VK_LBUTTON: i32 = 1;
    // SAFETY: appel sans pointeur.
    (unsafe { sys::GetAsyncKeyState(VK_LBUTTON) } as u16 & 0x8000) != 0
}

/// Programme au premier plan : (nom du fichier, est-ce le compagnon lui-meme).
#[cfg(windows)]
pub fn foreground() -> Option<(String, bool)> {
    const PROCESS_QUERY_LIMITED_INFORMATION: u32 = 0x1000;
    // SAFETY: les pointeurs passes designent des variables locales valides ; le handle est referme.
    unsafe {
        let window = sys::GetForegroundWindow();
        if window.is_null() {
            return None;
        }
        let mut pid = 0u32;
        sys::GetWindowThreadProcessId(window, &mut pid);
        if pid == 0 {
            return None;
        }
        if pid == std::process::id() {
            let mut class = [0u16; 64];
            let len = sys::GetClassNameW(window, class.as_mut_ptr(), class.len() as i32).max(0) as usize;
            let class = String::from_utf16_lossy(&class[..len]);
            // Le menu de l'icone (et sa fenetre cachee) ne compte pas : l'ouvrir ne doit pas faire apparaitre les panneaux.
            return own_window_counts(sys::IsWindowVisible(window) != 0, &class).then(|| (String::new(), true));
        }
        let process = sys::OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if process.is_null() {
            return None;
        }
        let mut buf = [0u16; 520];
        let mut len = buf.len() as u32;
        let ok = sys::QueryFullProcessImageNameW(process, 0, buf.as_mut_ptr(), &mut len);
        sys::CloseHandle(process);
        (ok != 0).then(|| {
            let path = String::from_utf16_lossy(&buf[..len as usize]);
            let exe = path.rsplit(['\\', '/']).next().unwrap_or("").to_string();
            if is_game(&exe) {
                GAME_WINDOW.store(window as usize, std::sync::atomic::Ordering::Relaxed);
            }
            (exe, false)
        })
    }
}

#[cfg(not(windows))]
pub fn cursor() -> Option<(i32, i32)> {
    None
}
#[cfg(not(windows))]
pub fn left_button_down() -> bool {
    false
}
#[cfg(not(windows))]
pub fn foreground() -> Option<(String, bool)> {
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_tray_menu_is_not_looking_at_the_companion() {
        assert!(own_window_counts(true, "Chrome_WidgetWin_1"), "un panneau ou les reglages");
        assert!(!own_window_counts(true, "#32768"), "menu de l'icone");
        assert!(!own_window_counts(false, "tray_icon_app"), "fenetre cachee de l'icone");
    }

    #[test]
    fn game_names_are_recognised() {
        for exe in ["PathOfExileSteam.exe", r"J:\Jeux\PathOfExile.exe", "pathofexile_x64.exe", "PathOfExile_x64Steam.exe"] {
            assert!(is_game(exe), "{exe}");
        }
        for exe in ["explorer.exe", "chrome.exe", "PathOfExile.txt", "MonPathOfExile.exe", ""] {
            assert!(!is_game(exe), "{exe}");
        }
    }

    #[test]
    fn visibility_rule() {
        assert!(should_show(false, Some("explorer.exe"), false, true), "option coupee : toujours visible");
        assert!(should_show(true, Some("PathOfExileSteam.exe"), false, true));
        assert!(should_show(true, Some("compagnon-poe2.exe"), true, true), "notre propre menu");
        assert!(!should_show(true, Some("chrome.exe"), false, true));
        assert!(!should_show(true, None, false, true));
        // Ecran de connexion, creation du personnage : rien, meme l'option coupee et meme si nous avons le clavier.
        assert!(!should_show(true, Some("PathOfExileSteam.exe"), false, false));
        assert!(!should_show(false, Some("PathOfExileSteam.exe"), false, false));
        assert!(!should_show(true, Some("compagnon-poe2.exe"), true, false));
        assert!(should_show(false, Some("explorer.exe"), false, false), "option coupee, jeu pas devant");
    }
}

/// Lance par Windows a l'ouverture de session : le choix du personnage attend alors que le jeu soit la.
pub const AT_STARTUP: &str = "--demarrage";

/// Nom de l'entree de lancement automatique dans le registre de l'utilisateur.
#[cfg(windows)]
const RUN_KEY: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";
/// Version dev, installee a cote de la vraie pour les essais : construite avec `COMPAGNON_EDITION=dev`.
pub fn dev() -> bool {
    option_env!("COMPAGNON_EDITION") == Some("dev")
}

/// Le nom montre par Windows : les deux versions ne se melangent ni dans la barre des taches ni au demarrage.
pub fn app_name() -> &'static str {
    if dev() {
        "Compagnon POE2 Dev"
    } else {
        "Compagnon POE2"
    }
}

/// La commande lancee a l'ouverture de Windows, si le lancement automatique est actif.
#[cfg(windows)]
pub fn autostart() -> Option<String> {
    use winreg::enums::HKEY_CURRENT_USER;
    winreg::RegKey::predef(HKEY_CURRENT_USER).open_subkey(RUN_KEY).ok()?.get_value::<String, _>(app_name()).ok()
}

/// Inscrit (ou retire) ce programme dans les lancements automatiques de l'utilisateur. Aucun droit d'administrateur requis.
#[cfg(windows)]
pub fn set_autostart(on: bool) -> std::io::Result<()> {
    use winreg::enums::HKEY_CURRENT_USER;
    let (key, _) = winreg::RegKey::predef(HKEY_CURRENT_USER).create_subkey(RUN_KEY)?;
    if on {
        let exe = std::env::current_exe()?;
        key.set_value(app_name(), &format!("\"{}\" {AT_STARTUP}", exe.display()))
    } else {
        match key.delete_value(app_name()) {
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e),
            _ => Ok(()),
        }
    }
}

#[cfg(not(windows))]
pub fn autostart() -> Option<String> {
    None
}
#[cfg(not(windows))]
pub fn set_autostart(_on: bool) -> std::io::Result<()> {
    Ok(())
}

/// Derniere fenetre du jeu vue au premier plan (pour lui rendre la main).
pub static GAME_WINDOW: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);

/// Un programme occupe-t-il l'ecran en plein ecran exclusif ? (reponse de Windows ; rien n'est demande au jeu)
#[cfg(windows)]
pub fn exclusive_fullscreen() -> bool {
    const RUNNING_D3D_FULL_SCREEN: i32 = 3;
    let mut state = 0;
    // SAFETY: le pointeur designe une variable locale valide.
    unsafe { sys::SHQueryUserNotificationState(&mut state) == 0 && state == RUNNING_D3D_FULL_SCREEN }
}
#[cfg(not(windows))]
pub fn exclusive_fullscreen() -> bool {
    false
}

/// La fenetre du jeu est-elle reduite dans la barre des taches ?
#[cfg(windows)]
pub fn game_minimized() -> bool {
    let w = GAME_WINDOW.load(std::sync::atomic::Ordering::Relaxed) as *mut std::ffi::c_void;
    // SAFETY: on verifie que la fenetre existe encore avant de l'interroger.
    unsafe { !w.is_null() && sys::IsWindow(w) != 0 && sys::IsIconic(w) != 0 }
}
#[cfg(not(windows))]
pub fn game_minimized() -> bool {
    false
}

/// Remet le jeu au premier plan. Aucune touche n'est envoyee au jeu.
#[cfg(windows)]
pub fn focus_game() {
    let w = GAME_WINDOW.load(std::sync::atomic::Ordering::Relaxed) as *mut std::ffi::c_void;
    // SAFETY: on verifie que la fenetre existe encore avant de la designer.
    unsafe {
        if !w.is_null() && sys::IsWindow(w) != 0 {
            sys::SetForegroundWindow(w);
        }
    }
}
#[cfg(not(windows))]
pub fn focus_game() {}

/// Lecture des manettes (XInput). Rend les boutons enfonces de la premiere manette branchee, gachettes comprises.
#[cfg(windows)]
pub mod pad {
    #[repr(C)]
    #[derive(Default)]
    struct Gamepad {
        buttons: u16,
        lt: u8,
        rt: u8,
        lx: i16,
        ly: i16,
        rx: i16,
        ry: i16,
    }
    #[repr(C)]
    #[derive(Default)]
    struct State {
        packet: u32,
        pad: Gamepad,
    }
    #[link(name = "xinput")]
    extern "system" {
        fn XInputGetState(index: u32, state: *mut State) -> u32;
    }
    pub const UP: u32 = 0x1;
    pub const DOWN: u32 = 0x2;
    pub const LEFT: u32 = 0x4;
    pub const RIGHT: u32 = 0x8;
    pub const START: u32 = 0x10;
    pub const BACK: u32 = 0x20;
    pub const LB: u32 = 0x100;
    pub const RB: u32 = 0x200;
    pub const A: u32 = 0x1000;
    pub const B: u32 = 0x2000;
    pub const X: u32 = 0x4000;
    pub const Y: u32 = 0x8000;
    pub const L3: u32 = 0x40;
    pub const R3: u32 = 0x80;
    pub const LT: u32 = 0x1_0000;
    pub const RT: u32 = 0x2_0000;

    /// Boutons d'une manette PlayStation (DualSense, DualShock 4) d'apres son rapport brut, au meme format que XInput.
    pub fn sony(product: u16, r: &[u8]) -> Option<u32> {
        let ds4 = matches!(product, 0x05C4 | 0x09CC | 0x0BA0);
        // Position des octets : sticks, puis les deux octets de boutons, puis les gachettes.
        let (o, b0, b1, l2, r2) = match (ds4, r.first()?) {
            (true, 0x01) => (1, 5, 6, 8, 9),
            (true, 0x11) => (3, 7, 8, 10, 11),
            (false, 0x01) if r.len() >= 60 => (1, 8, 9, 5, 6),
            (false, 0x01) => (1, 5, 6, 8, 9),
            (false, 0x31) => (2, 9, 10, 6, 7),
            _ => return None,
        };
        if r.len() <= l2.max(r2).max(b1) {
            return None;
        }
        let (x, y, k0, k1) = (r[o], r[o + 1], r[b0], r[b1]);
        let mut b = 0;
        b |= match k0 & 0x0F { 0 => UP, 1 => UP | RIGHT, 2 => RIGHT, 3 => RIGHT | DOWN, 4 => DOWN, 5 => DOWN | LEFT, 6 => LEFT, 7 => LEFT | UP, _ => 0 };
        if k0 & 0x20 != 0 { b |= A; }
        if k0 & 0x40 != 0 { b |= B; }
        if k0 & 0x10 != 0 { b |= X; }
        if k0 & 0x80 != 0 { b |= Y; }
        if k1 & 0x01 != 0 { b |= LB; }
        if k1 & 0x02 != 0 { b |= RB; }
        if k1 & 0x10 != 0 { b |= BACK; }
        if k1 & 0x20 != 0 { b |= START; }
        if k1 & 0x40 != 0 { b |= L3; }
        if k1 & 0x80 != 0 { b |= R3; }
        if r[l2] > 100 { b |= LT; }
        if r[r2] > 100 { b |= RT; }
        if y < 60 { b |= UP; }
        if y > 196 { b |= DOWN; }
        if x < 60 { b |= LEFT; }
        if x > 196 { b |= RIGHT; }
        Some(b)
    }

    /// Le bouton d'un nom de `settings::PAD_BUTTONS`.
    pub fn bit(name: &str) -> u32 {
        match name {
            "START" => START, "BACK" => BACK, "L3" => L3, "R3" => R3, "LB" => LB, "RB" => RB, "LT" => LT, "RT" => RT,
            "A" => A, "B" => B, "X" => X, "Y" => Y, "UP" => UP, "DOWN" => DOWN, "LEFT" => LEFT, "RIGHT" => RIGHT,
            _ => 0,
        }
    }

    /// Lit en continu une manette PlayStation branchee (USB ou Bluetooth) et range ses boutons dans `SONY`.
    /// Lecture seule : rien n'est envoye a la manette ni au jeu.
    pub static SONY: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(u32::MAX);
    pub fn watch_sony() {
        use std::sync::atomic::Ordering::Relaxed;
        std::thread::spawn(|| loop {
            SONY.store(u32::MAX, Relaxed);
            if let Ok(api) = hidapi::HidApi::new() {
                let found = api.device_list().find(|d| d.vendor_id() == 0x054C && matches!(d.product_id(), 0x0CE6 | 0x0DF2 | 0x05C4 | 0x09CC | 0x0BA0));
                if let Some((dev, product)) = found.and_then(|d| Some((d.open_device(&api).ok()?, d.product_id()))) {
                    let mut buf = [0u8; 128];
                    let mut idle = 0;
                    while idle < 40 {
                        match dev.read_timeout(&mut buf, 250) {
                            Ok(0) => idle += 1,
                            Ok(n) => {
                                idle = 0;
                                if let Some(b) = sony(product, &buf[..n]) {
                                    SONY.store(b, Relaxed);
                                }
                            }
                            Err(_) => break,
                        }
                    }
                }
            }
            std::thread::sleep(std::time::Duration::from_secs(3));
        });
    }

    /// Premiere manette branchee : 1 PlayStation ou 2 Xbox, et ses boutons enfonces.
    pub fn read() -> Option<(u8, u32)> {
        let sony = SONY.load(std::sync::atomic::Ordering::Relaxed);
        if sony != u32::MAX {
            return Some((1, sony));
        }
        for i in 0..4 {
            let mut s = State::default();
            // SAFETY: `s` est une structure locale a la forme attendue par XInput.
            if unsafe { XInputGetState(i, &mut s) } == 0 {
                let p = &s.pad;
                let mut b = u32::from(p.buttons);
                if p.lt > 100 { b |= LT; }
                if p.rt > 100 { b |= RT; }
                if p.ly > 16000 { b |= UP; }
                if p.ly < -16000 { b |= DOWN; }
                if p.lx < -16000 { b |= LEFT; }
                if p.lx > 16000 { b |= RIGHT; }
                return Some((2, b));
            }
        }
        None
    }
}

#[cfg(all(test, windows))]
mod pad_tests {
    use super::pad::*;

    #[test]
    fn a_dualsense_usb_report_gives_its_buttons() {
        let mut r = [0u8; 64];
        r[0] = 0x01;
        (r[1], r[2]) = (128, 128);
        r[8] = 0x08; // croix directionnelle au repos
        r[9] = 0x10 | 0x20; // Create + Options
        assert_eq!(sony(0x0CE6, &r), Some(START | BACK));
        r[9] = 0x40 | 0x80;
        r[8] = 0x20 | 0x04; // croix (X) + bas
        r[5] = 255;
        assert_eq!(sony(0x0CE6, &r), Some(L3 | R3 | A | DOWN | LT));
    }

    #[test]
    fn a_dualshock4_and_a_bluetooth_dualsense_are_read_too() {
        let mut r = [0u8; 64];
        r[0] = 0x01;
        (r[1], r[2], r[5], r[6]) = (128, 128, 0x08, 0x30);
        assert_eq!(sony(0x09CC, &r), Some(START | BACK));
        let mut bt = [0u8; 78];
        bt[0] = 0x31;
        (bt[2], bt[3], bt[9], bt[10]) = (128, 128, 0x08, 0xC0);
        assert_eq!(sony(0x0CE6, &bt), Some(L3 | R3));
        assert_eq!(sony(0x0CE6, &[0x05, 0, 0]), None);
    }
}

#[cfg(all(test, windows))]
mod running_tests {
    #[test]
    #[ignore = "a lancer a la main, jeu ouvert"]
    fn the_running_game_is_seen() {
        assert!(super::game_running());
    }
}

#[cfg(test)]
mod edition_tests {
    #[test]
    fn the_normal_build_keeps_its_own_name() {
        // Construite sans COMPAGNON_EDITION : c'est la vraie version.
        assert!(!super::dev());
        assert_eq!(super::app_name(), "Compagnon POE2");
    }
}
