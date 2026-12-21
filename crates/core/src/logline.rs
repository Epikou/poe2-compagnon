// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Une ligne du journal du jeu (`Client.txt`) -> un evenement utile, ou rien.

/// Ce que le journal nous apprend. Rien d'autre n'est lu.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum LogEvent {
    /// Le jeu vient d'etre lance.
    GameStart,
    /// Entree dans une zone : niveau et identifiant interne (minuscules), independants de la langue.
    Zone { level: u32, id: String },
    /// Nom de la zone dans la langue du jeu : le joueur voit le monde (ou la carte de l'acte).
    SceneName(String),
    /// Un ecran plein est ouvert par-dessus le monde (l'arbre des passifs, par exemple).
    Panel,
    /// Un point de l'arbre pris (ou rendu), par son nom interne au jeu (`dexterity19`).
    Passive { id: String, taken: bool },
    LevelUp { name: String, class: String, level: u32 },
    Death { name: String },
    Whois { name: String, class: String, level: u32 },
    /// Ligne systeme en forme de montee de niveau, dans une langue du jeu non geree.
    UnknownCharacterLine,
    /// Connexion au serveur de comptes : le joueur va choisir (ou creer) un personnage.
    Login,
    /// Fin d'un ecran de chargement.
    Loaded,
    /// Coupure : retour a l'ecran titre.
    Disconnected,
    /// La boutique du jeu s'ouvre (`[EShop Request]`, `[EShopResource] Attempting…`) : on y tape, on n'y joue pas.
    Shop,
    /// Le jeu ouvre son clavier a l'ecran (une recherche a la manette) : seule sa presence compte, jamais le texte.
    VirtualKeyboard,
}

const GAME_START: &str = "***** LOG FILE OPENING *****";
const ZONE_PREFIX: &str = "Generating level ";
const SCENE_PREFIX: &str = "[SCENE] Set Source [";
const PASSIVE_ON: &str = "Successfully allocated passive skill id: ";
const PASSIVE_OFF: &str = "Successfully unallocated passive skill id: ";

/// Formes des lignes de personnage, une entree par langue du jeu.
struct Lang {
    /// `: Nom (Classe)<level_up>N`
    level_up: &'static str,
    /// `: Nom<death>` (plusieurs formes possibles)
    deaths: &'static [&'static str],
    /// `: Nom<a>…N…<b>…` : decoupage de la reponse a /whois
    whois: fn(&str) -> Option<(String, String, u32)>,
}

const LANGS: &[Lang] = &[
    Lang { level_up: " a atteint le niveau ", deaths: &[" vient de mourir."], whois: whois_fr },
    Lang { level_up: " is now level ", deaths: &[" has been slain.", " has committed suicide."], whois: whois_en },
];

/// Un nom de personnage : un seul mot, sans ponctuation de discussion.
fn is_name(s: &str) -> bool {
    !s.is_empty() && s.len() <= 40 && !s.contains(|c: char| c.is_whitespace() || matches!(c, ':' | ',' | '(' | ')' | '<' | '>'))
}

fn number(s: &str) -> Option<u32> {
    let digits: &str = s.trim_end_matches('.').trim();
    if digits.is_empty() || digits.len() > 4 || !digits.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    digits.parse().ok()
}

/// `Testeur, Moine de niveau 3 appartenant à la ligue …`
fn whois_fr(s: &str) -> Option<(String, String, u32)> {
    let (name, rest) = s.split_once(", ")?;
    let (class, rest) = rest.split_once(" de niveau ")?;
    let (level, _) = rest.split_once(" appartenant ")?;
    Some((name.to_string(), class.to_string(), number(level)?))
}

/// `Testeur is a level 12 Blood Mage in the Standard league …`
fn whois_en(s: &str) -> Option<(String, String, u32)> {
    let (name, rest) = s.split_once(" is a level ")?;
    let (level, rest) = rest.split_once(' ')?;
    let (class, _) = rest.split_once(" in the ")?;
    Some((name.to_string(), class.to_string(), number(level)?))
}

/// Retire les balises `<<set:…>>` que le jeu place devant certaines reponses.
fn strip_tags(mut s: &str) -> &str {
    while let Some(rest) = s.strip_prefix("<<") {
        match rest.split_once(">>") {
            Some((_, after)) => s = after,
            None => break,
        }
    }
    s
}

/// Le texte qui suit le prefixe `date heure n hash [NIVEAU Client pid] `.
fn body(line: &str) -> Option<&str> {
    let open = line.find('[')?;
    let close = line[open..].find("] ")? + open;
    if !line[open..close].contains(" Client ") {
        return None;
    }
    Some(&line[close + 2..])
}

fn zone(b: &str) -> Option<LogEvent> {
    let rest = b.strip_prefix(ZONE_PREFIX)?;
    let (level, rest) = rest.split_once(" area \"")?;
    let (id, _) = rest.split_once('"')?;
    if id.is_empty() {
        return None;
    }
    Some(LogEvent::Zone { level: number(level)?, id: id.to_lowercase() })
}

fn scene(b: &str) -> Option<LogEvent> {
    let name = b.strip_prefix(SCENE_PREFIX)?.strip_suffix(']')?;
    if name == "(unknown)" {
        return Some(LogEvent::Panel);
    }
    if name.is_empty() || name.starts_with('(') {
        return None;
    }
    Some(LogEvent::SceneName(name.to_string()))
}

/// `Successfully allocated passive skill id: dexterity19, name: Attribut`
fn passive(b: &str) -> Option<LogEvent> {
    let (rest, taken) = match b.strip_prefix(PASSIVE_ON) {
        Some(r) => (r, true),
        None => (b.strip_prefix(PASSIVE_OFF)?, false),
    };
    let id = rest.split_once(", name: ").map_or(rest, |(id, _)| id).trim();
    (!id.is_empty() && !id.contains(char::is_whitespace)).then(|| LogEvent::Passive { id: id.to_string(), taken })
}

/// Ligne systeme a propos d'un personnage. `s` est ce qui suit le `: ` initial.
fn character(s: &str) -> Option<LogEvent> {
    let s = strip_tags(s);
    for lang in LANGS {
        if let Some((who, level)) = s.split_once(lang.level_up) {
            if let Some((name, class)) = who.strip_suffix(')').and_then(|w| w.split_once(" (")) {
                if is_name(name) && !class.is_empty() {
                    if let Some(level) = number(level) {
                        return Some(LogEvent::LevelUp { name: name.to_string(), class: class.to_string(), level });
                    }
                }
            }
            return None;
        }
        for death in lang.deaths {
            if let Some(name) = s.strip_suffix(death) {
                if is_name(name) {
                    return Some(LogEvent::Death { name: name.to_string() });
                }
            }
        }
        if let Some((name, class, level)) = (lang.whois)(s) {
            if is_name(&name) && !class.is_empty() {
                return Some(LogEvent::Whois { name, class, level });
            }
        }
    }
    looks_like_level_up(s).then_some(LogEvent::UnknownCharacterLine)
}

/// `Nom (Classe) … N` : la forme d'une montee de niveau, quelle que soit la langue.
fn looks_like_level_up(s: &str) -> bool {
    let Some((name, rest)) = s.split_once(" (") else { return false };
    let Some((class, tail)) = rest.split_once(") ") else { return false };
    let last = tail.rsplit(' ').next().unwrap_or("");
    is_name(name) && !class.is_empty() && !class.contains(['(', ')']) && tail.contains(' ') && number(last).is_some()
}

/// Lit une ligne du journal. Une ligne de discussion n'est jamais un evenement :
/// seule une ligne systeme, dont le texte commence exactement par `: `, peut parler d'un personnage.
pub fn parse_line(line: &str) -> Option<LogEvent> {
    let line = line.trim_end_matches(['\r', '\n']);
    // Le marqueur de lancement n'a pas de prefixe `[… Client …]` : une ligne de discussion ne peut pas l'imiter.
    let Some(b) = body(line) else {
        return line.ends_with(GAME_START).then_some(LogEvent::GameStart);
    };
    if let Some(rest) = b.strip_prefix(": ") {
        return character(rest);
    }
    zone(b).or_else(|| scene(b)).or_else(|| passive(b)).or_else(|| login(b)).or_else(|| loading(b)).or_else(|| shop(b))
}

/// La boutique et le clavier a l'ecran. `[EShop CallForAction]` revient tout le temps, meme en jeu : il ne dit rien.
fn shop(b: &str) -> Option<LogEvent> {
    if b.starts_with("[EShop Request]") || b.starts_with("[EShopResource] Attempting") {
        return Some(LogEvent::Shop);
    }
    b.starts_with("Core::OpenVirtualKeyboard called").then_some(LogEvent::VirtualKeyboard)
}

/// `[LOADING SCREEN] (Campement) Duration = 1.28 seconds`, ou `Abnormal disconnect: …`
fn loading(b: &str) -> Option<LogEvent> {
    if b.starts_with("Abnormal disconnect") {
        return Some(LogEvent::Disconnected);
    }
    (b.starts_with("[LOADING SCREEN] ") && b.contains(" Duration = ")).then_some(LogEvent::Loaded)
}

/// `Connected to xxx.login.pathofexile2.com in 0ms.`
fn login(b: &str) -> Option<LogEvent> {
    let host = b.strip_prefix("Connected to ")?.split(' ').next()?;
    host.contains(".login.").then_some(LogEvent::Login)
}

#[cfg(test)]
mod tests {
    use super::*;

    const P: &str = "2026/12/18 05:00:00 123456 abc [INFO Client 1234] ";
    fn l(body: &str) -> String {
        format!("{P}{body}")
    }

    #[test]
    fn zone_line_gives_level_and_lowercase_id() {
        let line = "2026/12/18 05:00:00 1 a [DEBUG Client 1] Generating level 2 area \"G1_2\" with seed 322187184";
        assert_eq!(parse_line(line), Some(LogEvent::Zone { level: 2, id: "g1_2".into() }));
    }

    #[test]
    fn passive_lines_give_the_internal_id_taken_or_refunded() {
        assert_eq!(
            parse_line(&l("Successfully allocated passive skill id: dexterity19, name: Attribut")),
            Some(LogEvent::Passive { id: "dexterity19".into(), taken: true })
        );
        assert_eq!(
            parse_line(&l("Successfully unallocated passive skill id: ranger_huntress_notable2, name: Instincts affûtés")),
            Some(LogEvent::Passive { id: "ranger_huntress_notable2".into(), taken: false })
        );
        // Une ligne de discussion qui l'imite n'est pas un evenement.
        assert_eq!(parse_line(&l("#Joueur: Successfully allocated passive skill id: x, name: y")), None);
        assert_eq!(parse_line(&l("Successfully allocated passive skill id: , name: Rien")), None);
    }

    #[test]
    fn scene_line_gives_name_but_not_unknown() {
        assert_eq!(parse_line(&l("[SCENE] Set Source [La Clairière]")), Some(LogEvent::SceneName("La Clairière".into())));
        assert_eq!(parse_line(&l("[SCENE] Set Source [(unknown)]")), Some(LogEvent::Panel));
        assert_eq!(parse_line(&l("[SCENE] Set Source [(null)]")), None);
    }

    #[test]
    fn french_level_up_and_death() {
        assert_eq!(
            parse_line(&l(": Testeur (Moine) a atteint le niveau 3.")),
            Some(LogEvent::LevelUp { name: "Testeur".into(), class: "Moine".into(), level: 3 })
        );
        assert_eq!(parse_line(&l(": Testeur vient de mourir.")), Some(LogEvent::Death { name: "Testeur".into() }));
    }

    #[test]
    fn english_level_up_and_death() {
        assert_eq!(
            parse_line(&l(": Testeur (Monk) is now level 3")),
            Some(LogEvent::LevelUp { name: "Testeur".into(), class: "Monk".into(), level: 3 })
        );
        assert_eq!(parse_line(&l(": Testeur has been slain.")), Some(LogEvent::Death { name: "Testeur".into() }));
        assert_eq!(parse_line(&l(": Testeur has committed suicide.")), Some(LogEvent::Death { name: "Testeur".into() }));
    }

    #[test]
    fn whois_lines_give_character_class_and_level() {
        assert_eq!(
            parse_line(&l(": <<set:F>><<set:S>><<set:FS>>Testeur, Moine de niveau 3 appartenant à la ligue Early Access, se trouve actuellement dans : La Clairière.")),
            Some(LogEvent::Whois { name: "Testeur".into(), class: "Moine".into(), level: 3 })
        );
        assert_eq!(
            parse_line(&l(": Testeur is a level 12 Blood Mage in the Standard league and is currently playing in Clearfell.")),
            Some(LogEvent::Whois { name: "Testeur".into(), class: "Blood Mage".into(), level: 12 })
        );
    }

    #[test]
    fn game_start_marker() {
        assert_eq!(parse_line("2026/12/18 04:00:38 ***** LOG FILE OPENING *****"), Some(LogEvent::GameStart));
    }

    #[test]
    fn chat_lines_are_never_events() {
        assert_eq!(parse_line(&l("#Autre: Testeur vient de mourir.")), None);
        assert_eq!(parse_line(&l("@From Autre: : Testeur vient de mourir.")), None);
        assert_eq!(parse_line(&l("Autre: : Testeur (Moine) a atteint le niveau 99.")), None);
        assert_eq!(parse_line(&l("$Autre: Testeur (Monk) is now level 99")), None);
    }

    #[test]
    fn end_of_loading_and_disconnection_are_recognised() {
        assert_eq!(parse_line(&l("[LOADING SCREEN] (Campement de la Clairière) Duration = 1.28194 seconds")), Some(LogEvent::Loaded));
        assert_eq!(parse_line(&l("Abnormal disconnect: Vous avez été déconnecté.")), Some(LogEvent::Disconnected));
        assert_eq!(parse_line(&l("#Autre: [LOADING SCREEN] (x) Duration = 1 seconds")), None);
    }

    #[test]
    fn login_line_is_recognised_and_chat_cannot_fake_it() {
        assert_eq!(parse_line(&l("Connected to par.login.pathofexile2.com in 0ms.")), Some(LogEvent::Login));
        assert_eq!(parse_line(&l("#Autre: Connected to par.login.pathofexile2.com in 0ms.")), None);
        assert_eq!(parse_line(&l("Connecting to instance server at 1.2.3.4:21360")), None);
    }

    #[test]
    fn chat_cannot_fake_a_game_start() {
        assert_eq!(parse_line(&l("#Autre: ***** LOG FILE OPENING *****")), None);
        assert_eq!(parse_line(&l(": ***** LOG FILE OPENING *****")), None);
    }

    #[test]
    fn level_up_shaped_line_in_another_language_is_reported() {
        assert_eq!(parse_line(&l(": Testeur (Mönch) ist jetzt Stufe 3")), Some(LogEvent::UnknownCharacterLine));
        assert_eq!(parse_line(&l(": Testeur (Monje) ahora es nivel 12.")), Some(LogEvent::UnknownCharacterLine));
        // Une ligne systeme ordinaire avec des parentheses n'en est pas une.
        assert_eq!(parse_line(&l(": Le mode Absent (AFK) est désormais activé.")), None);
        assert_eq!(parse_line(&l("#Autre: Testeur (Mönch) ist jetzt Stufe 3")), None);
    }

    #[test]
    fn other_lines_are_ignored() {
        assert_eq!(parse_line(&l(": Cet objet ne peut pas être utilisé en ville.")), None);
        assert_eq!(parse_line(&l(": Le mode Absent (AFK) est désormais activé. Réponse automatique : « Ce joueur est absent. »")), None);
        assert_eq!(parse_line(""), None);
        assert_eq!(parse_line("ligne sans préfixe"), None);
        assert_eq!(parse_line(&l("[ENGINE] Build Revision: 334594")), None);
    }

    #[test]
    fn malformed_numbers_do_not_panic() {
        assert_eq!(parse_line(&l(": Testeur (Moine) a atteint le niveau .")), None);
        assert_eq!(parse_line(&l(": Testeur (Moine) a atteint le niveau 99999999999999999999.")), None);
        assert_eq!(parse_line("2026/12/18 05:00:00 1 a [DEBUG Client 1] Generating level x area \"G1_2\" with seed 1"), None);
        assert_eq!(parse_line("2026/12/18 05:00:00 1 a [DEBUG Client 1] Generating level 2 area \"G1_2"), None);
    }

    #[test]
    fn the_shop_and_the_on_screen_keyboard_are_seen_but_never_what_is_typed() {
        assert_eq!(parse_line(&l("[EShop Request] Attempting to request site settings")), Some(LogEvent::Shop));
        assert_eq!(parse_line(&l("[EShopResource] Attempting to request shop data")), Some(LogEvent::Shop));
        assert_eq!(parse_line(&l("[EShop CallForAction] Load starts at 40695402")), None, "revient meme en jeu");
        assert_eq!(parse_line(&l("[EShopResource] Loaded cached shop data from disk")), None);
        assert_eq!(parse_line(&l("Core::OpenVirtualKeyboard called with mode '0', default text '', title 'Rechercher'")), Some(LogEvent::VirtualKeyboard));
        assert_eq!(parse_line(&l(": Core::OpenVirtualKeyboard called")), None, "une ligne de discussion n'est jamais un evenement");
    }
}
